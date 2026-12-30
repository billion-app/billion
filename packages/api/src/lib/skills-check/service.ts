/**
 * The skills check over stored attempts. Every rule is enforced here, on the
 * server: the client never sees a right answer before finishing, and only
 * `finishSitting` can record a passed skill or a passed check.
 */
import { TRPCError } from "@trpc/server";

import type { db } from "@acme/db/client";
import type { Framework, Skill } from "@acme/validators";
import { and, count, desc, eq, gt, gte, isNull, ne, sql } from "@acme/db";
import {
  DebateAiUsage,
  DebateProfile,
  SkillsCheckAttempt,
  SkillsCheckLesson,
  SkillsCheckSkill,
} from "@acme/db/schema";
import { HIDDEN_PROFILE_STATS, SKILLS } from "@acme/validators";

import type { CheckLanguage } from "./bank";
import type { WrittenAnswerGrader } from "./grader";
import type { SittingMode, StoredAnswer, WrittenNotes } from "./sitting";
import { BANK_VERSION, FRAMEWORK_TEXT, LESSONS, questionById } from "./bank";
import { DAILY_GRADE_LIMIT, RUBRIC_VERSION } from "./grader";
import {
  MAX_SKIPS,
  missedQuestion,
  nextSkill,
  optionToken,
  parseAnswers,
  pickQuestions,
  planSitting,
  publicQuestion,
  scoreSitting,
  skillPasses,
} from "./sitting";

type Database = typeof db;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Attempt = typeof SkillsCheckAttempt.$inferSelect;

export interface SkillsCheckDeps {
  db: Database;
  grader: WrittenAnswerGrader | null;
  random?: () => number;
}

/** Error messages are codes the app translates. */
export const SKILLS_CHECK_ERRORS = {
  gradingUnavailable: "grading_unavailable",
  gradingLimit: "grading_limit",
  allPassed: "all_skills_passed",
  noSkips: "no_skips",
  finished: "attempt_finished",
  unanswered: "questions_unanswered",
} as const;

/** One sitting at a time per person: start, grading budget and finish serialize. */
async function lockPerson(tx: Tx, userId: string) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${`skills-check:${userId}`}))`,
  );
}

async function passedSkills(
  executor: Database | Tx,
  userId: string,
): Promise<Set<Skill>> {
  const rows = await executor
    .select({ skill: SkillsCheckSkill.skill })
    .from(SkillsCheckSkill)
    .where(eq(SkillsCheckSkill.userId, userId));
  return new Set(rows.map((r) => r.skill));
}

async function openAttempt(
  executor: Database | Tx,
  userId: string,
): Promise<Attempt | undefined> {
  const [attempt] = await executor
    .select()
    .from(SkillsCheckAttempt)
    .where(
      and(
        eq(SkillsCheckAttempt.userId, userId),
        isNull(SkillsCheckAttempt.finishedAt),
        eq(SkillsCheckAttempt.bankVersion, BANK_VERSION),
      ),
    )
    .orderBy(desc(SkillsCheckAttempt.startedAt))
    .limit(1);
  return attempt;
}

export function publicLessons(language: CheckLanguage) {
  return LESSONS.map((lesson) => ({
    id: lesson.id,
    skill: lesson.skill,
    title: lesson.title[language],
    gloss: lesson.gloss[language],
    teaching: lesson.teaching.map((line) => line[language]),
    ...(lesson.frameworks
      ? {
          frameworks: lesson.frameworks.map((id) => ({
            id,
            name: FRAMEWORK_TEXT[id].name[language],
            gloss: FRAMEWORK_TEXT[id].gloss[language],
            note: FRAMEWORK_TEXT[id].note[language],
          })),
        }
      : {}),
    ...(lesson.kinds
      ? {
          kinds: {
            cards: lesson.kinds.cards.map((card) => ({
              name: card.name[language],
              test: card.test[language],
              example: card.example[language],
            })),
            foot: lesson.kinds.foot[language],
          },
        }
      : {}),
    practice: {
      post: {
        author: lesson.practice.post.author,
        text: lesson.practice.post.text[language],
      },
      prompt: lesson.practice.prompt[language],
      options: lesson.practice.options.map((o) => ({
        id: o.id,
        text: o.text[language],
        why: o.why[language],
      })),
      answerId: lesson.practice.answerId,
    },
  }));
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Skips left: the most a person holds, less the starts that skipped the
 * lessons since the latest lesson that refilled them.
 */
async function skipsLeft(executor: Database | Tx, userId: string) {
  const [refill] = await executor
    .select({ at: SkillsCheckLesson.createdAt })
    .from(SkillsCheckLesson)
    .where(
      and(
        eq(SkillsCheckLesson.userId, userId),
        eq(SkillsCheckLesson.refilled, true),
      ),
    )
    .orderBy(desc(SkillsCheckLesson.createdAt))
    .limit(1);
  const [used] = await executor
    .select({ n: count() })
    .from(SkillsCheckAttempt)
    .where(
      and(
        eq(SkillsCheckAttempt.userId, userId),
        eq(SkillsCheckAttempt.skippedLessons, true),
        refill ? gt(SkillsCheckAttempt.startedAt, refill.at) : undefined,
      ),
    );
  return Math.max(0, MAX_SKIPS - (used?.n ?? 0));
}

/** The lessons to take before the check: those on skills not yet passed. */
function lessonsToDo(passed: ReadonlySet<Skill>) {
  return LESSONS.filter((lesson) => !passed.has(lesson.skill)).map(
    (lesson) => lesson.id,
  );
}

/**
 * Whether the person answered the practice question of every skill a sitting
 * covers since their previous start. The server decides this, so no client
 * flag can claim lessons that weren't taken.
 */
async function tookLessons(
  executor: Database | Tx,
  userId: string,
  covered: readonly Skill[],
) {
  if (covered.length === 0) return true;
  const [previous] = await executor
    .select({ at: SkillsCheckAttempt.startedAt })
    .from(SkillsCheckAttempt)
    .where(eq(SkillsCheckAttempt.userId, userId))
    .orderBy(desc(SkillsCheckAttempt.startedAt))
    .limit(1);
  const rows = await executor
    .selectDistinct({ skill: SkillsCheckLesson.skill })
    .from(SkillsCheckLesson)
    .where(
      and(
        eq(SkillsCheckLesson.userId, userId),
        previous ? gt(SkillsCheckLesson.createdAt, previous.at) : undefined,
      ),
    );
  const taken = new Set(rows.map((r) => r.skill));
  return covered.every((skill) => taken.has(skill));
}

/**
 * Records a lesson's practice question as answered. Any option counts, since
 * the lesson shows its feedback right away; only answering counts, so
 * tapping through earns nothing.
 */
export async function answerLesson(
  deps: SkillsCheckDeps,
  userId: string,
  input: { lessonId: string; optionId: string },
) {
  const lesson = LESSONS.find((l) => l.id === input.lessonId);
  if (!lesson?.practice.options.some((o) => o.id === input.optionId)) {
    throw new TRPCError({ code: "NOT_FOUND" });
  }
  return deps.db.transaction(async (tx) => {
    await lockPerson(tx, userId);
    const refilled = !(await passedSkills(tx, userId)).has(lesson.skill);
    await tx.insert(SkillsCheckLesson).values({
      userId,
      lessonId: lesson.id,
      skill: lesson.skill,
      optionId: input.optionId,
      refilled,
    });
    return { refilled, skipsLeft: await skipsLeft(tx, userId) };
  });
}

/** Written gradings spent in the rolling day behind the daily limit. */
async function gradesUsed(executor: Database | Tx, userId: string) {
  const since = new Date(Date.now() - DAY_MS);
  const [used] = await executor
    .select({ n: count() })
    .from(DebateAiUsage)
    .where(
      and(
        eq(DebateAiUsage.userId, userId),
        eq(DebateAiUsage.purpose, "grade"),
        gte(DebateAiUsage.createdAt, since),
      ),
    );
  return used?.n ?? 0;
}

export async function getStatus(deps: SkillsCheckDeps, userId: string) {
  const [profile] = await deps.db
    .select({ checkPassedAt: DebateProfile.checkPassedAt })
    .from(DebateProfile)
    .where(eq(DebateProfile.userId, userId));
  const passed = await passedSkills(deps.db, userId);
  const open = await openAttempt(deps.db, userId);
  const answered = open ? parseAnswers(open.answers) : {};
  const lessonRows = await deps.db
    .selectDistinct({ lessonId: SkillsCheckLesson.lessonId })
    .from(SkillsCheckLesson)
    .where(eq(SkillsCheckLesson.userId, userId));
  return {
    passedAt: profile?.checkPassedAt ?? null,
    skillsPassed: SKILLS.filter((s) => passed.has(s)),
    /** Lessons whose practice question they answered, so the lessons resume after them. */
    lessonsDone: lessonRows.map((r) => r.lessonId),
    attemptInProgress: open
      ? {
          id: open.id,
          remaining: open.questionIds.filter((id) => !answered[id]).length,
        }
      : null,
    skips: {
      left: await skipsLeft(deps.db, userId),
      max: MAX_SKIPS,
      /** Answering one of these lessons' practice questions refills the skips. */
      lessonsToDo: lessonsToDo(passed),
    },
    gradingAvailable: deps.grader !== null,
    gradingLeft: Math.max(
      0,
      DAILY_GRADE_LIMIT - (await gradesUsed(deps.db, userId)),
    ),
  };
}

function sittingView(attempt: Attempt, language: CheckLanguage) {
  const answers = parseAnswers(attempt.answers);
  return {
    attemptId: attempt.id,
    mode: attempt.mode,
    ...(attempt.skill ? { skill: attempt.skill } : {}),
    questions: attempt.questionIds.flatMap((id) => {
      const question = questionById(id);
      return question
        ? [publicQuestion(question, language, attempt.id, answers[id])]
        : [];
    }),
  };
}

/** Returns the unfinished sitting if there is one; otherwise starts a new one. */
export async function startSitting(
  deps: SkillsCheckDeps,
  userId: string,
  input: { mode: SittingMode; language: CheckLanguage },
) {
  const random = deps.random ?? Math.random;
  return deps.db.transaction(async (tx) => {
    await lockPerson(tx, userId);
    const open = await openAttempt(tx, userId);
    if (open) return sittingView(open, input.language);

    // A sitting from an older bank can't be graded against this one.
    await tx
      .update(SkillsCheckAttempt)
      .set({ finishedAt: new Date() })
      .where(
        and(
          eq(SkillsCheckAttempt.userId, userId),
          isNull(SkillsCheckAttempt.finishedAt),
          ne(SkillsCheckAttempt.bankVersion, BANK_VERSION),
        ),
      );

    const passed = await passedSkills(tx, userId);
    const next = nextSkill(passed);
    if (input.mode === "retry" && !next) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: SKILLS_CHECK_ERRORS.allPassed,
      });
    }
    const skill = input.mode === "retry" ? next : undefined;
    const covered = skill ? [skill] : SKILLS.filter((s) => !passed.has(s));
    const skippedLessons = !(await tookLessons(tx, userId, covered));
    if (skippedLessons && (await skipsLeft(tx, userId)) === 0) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: SKILLS_CHECK_ERRORS.noSkips,
      });
    }
    const earlier = await tx
      .select({ questionIds: SkillsCheckAttempt.questionIds })
      .from(SkillsCheckAttempt)
      .where(eq(SkillsCheckAttempt.userId, userId));
    const seen = new Set(earlier.flatMap((a) => a.questionIds));
    const questionIds = pickQuestions(
      planSitting(input.mode, skill),
      seen,
      random,
    );
    const [attempt] = await tx
      .insert(SkillsCheckAttempt)
      .values({
        userId,
        bankVersion: BANK_VERSION,
        rubricVersion: RUBRIC_VERSION,
        mode: input.mode,
        skill: skill ?? null,
        skippedLessons,
        questionIds,
      })
      .returning();
    if (!attempt) throw new Error("Attempt insert returned no row");
    return sittingView(attempt, input.language);
  });
}

async function ownAttempt(
  executor: Database | Tx,
  userId: string,
  attemptId: string,
): Promise<Attempt> {
  const [attempt] = await executor
    .select()
    .from(SkillsCheckAttempt)
    .where(
      and(
        eq(SkillsCheckAttempt.id, attemptId),
        eq(SkillsCheckAttempt.userId, userId),
      ),
    );
  if (!attempt) throw new TRPCError({ code: "NOT_FOUND" });
  return attempt;
}

async function saveAnswer(
  executor: Database,
  attemptId: string,
  questionId: string,
  answer: StoredAnswer,
) {
  const saved = await executor
    .update(SkillsCheckAttempt)
    .set({
      answers: sql`${SkillsCheckAttempt.answers} || ${JSON.stringify({ [questionId]: answer })}::jsonb`,
    })
    .where(
      and(
        eq(SkillsCheckAttempt.id, attemptId),
        isNull(SkillsCheckAttempt.finishedAt),
      ),
    )
    .returning({ id: SkillsCheckAttempt.id });
  if (saved.length === 0) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: SKILLS_CHECK_ERRORS.finished,
    });
  }
}

/** Counts a paid grading call against the person's rolling daily budget. */
async function reserveGrade(database: Database, userId: string) {
  await database.transaction(async (tx) => {
    await lockPerson(tx, userId);
    if ((await gradesUsed(tx, userId)) >= DAILY_GRADE_LIMIT) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: SKILLS_CHECK_ERRORS.gradingLimit,
      });
    }
    await tx.insert(DebateAiUsage).values({ userId, purpose: "grade" });
  });
}

export interface AnswerInput {
  attemptId: string;
  questionId: string;
  choiceId?: string;
  text?: string;
  framework?: Framework;
  language: CheckLanguage;
}

/**
 * Saves one answer. A choice is only saved; whether it was right stays on
 * the server until the sitting finishes. A written answer comes back with
 * its private notes, and can be rewritten before finishing.
 */
export async function answerQuestion(
  deps: SkillsCheckDeps,
  userId: string,
  input: AnswerInput,
): Promise<{ saved: true; notes?: WrittenNotes }> {
  const attempt = await ownAttempt(deps.db, userId, input.attemptId);
  if (attempt.finishedAt) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: SKILLS_CHECK_ERRORS.finished,
    });
  }
  const question = attempt.questionIds.includes(input.questionId)
    ? questionById(input.questionId)
    : undefined;
  if (!question) throw new TRPCError({ code: "NOT_FOUND" });
  const answeredAt = new Date().toISOString();

  if (question.type === "choice") {
    const option = question.options.find(
      (o) => optionToken(attempt.id, o.id) === input.choiceId,
    );
    if (!option) throw new TRPCError({ code: "BAD_REQUEST" });
    await saveAnswer(deps.db, attempt.id, question.id, {
      type: "choice",
      choiceId: option.id,
      right: option.id === question.answerId,
      answeredAt,
    });
    return { saved: true };
  }

  const text = input.text?.trim();
  if (!text) throw new TRPCError({ code: "BAD_REQUEST" });
  const grader = deps.grader;
  if (!grader) {
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: SKILLS_CHECK_ERRORS.gradingUnavailable,
    });
  }
  await reserveGrade(deps.db, userId);
  const context = question.context?.[input.language];
  let graded: { notes: WrittenNotes; model: string };
  try {
    graded = await grader.grade({
      task: question.kind,
      prompt: question.prompt[input.language],
      ...(context ? { context } : {}),
      answer: text,
      ...(input.framework ? { framework: input.framework } : {}),
      language: input.language,
    });
  } catch (cause) {
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: SKILLS_CHECK_ERRORS.gradingUnavailable,
      cause,
    });
  }
  await saveAnswer(deps.db, attempt.id, question.id, {
    type: "written",
    text,
    framework: input.framework ?? null,
    notes: graded.notes,
    right: graded.notes.holdsTogether.ok,
    model: graded.model,
    answeredAt,
  });
  return { saved: true, notes: graded.notes };
}

/**
 * Scores the sitting and keeps every skill it passes alongside those passed
 * before. Passing all five records the check as passed. Calling it again on
 * a finished sitting returns the same verdict without writing.
 */
export async function finishSitting(
  deps: SkillsCheckDeps,
  userId: string,
  input: { attemptId: string; language: CheckLanguage },
) {
  return deps.db.transaction(async (tx) => {
    await lockPerson(tx, userId);
    const attempt = await ownAttempt(tx, userId, input.attemptId);
    const answers = parseAnswers(attempt.answers);
    if (!attempt.finishedAt) {
      if (attempt.questionIds.some((id) => !answers[id])) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: SKILLS_CHECK_ERRORS.unanswered,
        });
      }
      const scores = scoreSitting(attempt.questionIds, answers, questionById);
      const passedNow = [...scores]
        .filter(([, score]) => skillPasses(score))
        .map(([skill]) => skill);
      if (passedNow.length > 0) {
        await tx
          .insert(SkillsCheckSkill)
          .values(
            passedNow.map((skill) => ({
              userId,
              skill,
              attemptId: attempt.id,
            })),
          )
          .onConflictDoNothing();
      }
    }

    const passed = await passedSkills(tx, userId);
    const allPassed = SKILLS.every((s) => passed.has(s));
    if (!attempt.finishedAt) {
      const now = new Date();
      await tx
        .update(SkillsCheckAttempt)
        .set({ finishedAt: now, passed: allPassed })
        .where(eq(SkillsCheckAttempt.id, attempt.id));
      if (allPassed) {
        await tx
          .insert(DebateProfile)
          .values({ userId, stats: HIDDEN_PROFILE_STATS, checkPassedAt: now })
          .onConflictDoUpdate({
            target: DebateProfile.userId,
            set: {
              checkPassedAt: sql`coalesce(${DebateProfile.checkPassedAt}, excluded.check_passed_at)`,
              updatedAt: now,
            },
          });
      }
    }

    const practiseSkill = allPassed ? undefined : nextSkill(passed);
    const missed =
      practiseSkill &&
      missedQuestion(
        practiseSkill,
        attempt.questionIds,
        answers,
        questionById,
        input.language,
      );
    return {
      passed: allPassed,
      skillsPassed: SKILLS.filter((s) => passed.has(s)),
      ...(practiseSkill
        ? { practise: { skill: practiseSkill, ...(missed ? { missed } : {}) } }
        : {}),
    };
  });
}
