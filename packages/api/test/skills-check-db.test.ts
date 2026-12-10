import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { TRPCError } from "@trpc/server";

import { and, count, eq, inArray } from "@acme/db";
import {
  DebateAiUsage,
  DebateProfile,
  SkillsCheckAttempt,
  user,
} from "@acme/db/schema";
import { SKILLS } from "@acme/validators";

void test(
  "the skills check grades, keeps passed skills, and records a pass",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();
    const { db } = await import("@acme/db/client");
    const { BANK_VERSION, LESSONS, questionById } =
      await import("../src/lib/skills-check/bank");
    const { DAILY_GRADE_LIMIT, RUBRIC_VERSION } =
      await import("../src/lib/skills-check/grader");
    const service = await import("../src/lib/skills-check/service");
    const { optionToken } = await import("../src/lib/skills-check/sitting");
    type Grader = NonNullable<
      Parameters<typeof service.startSitting>[0]["grader"]
    >;
    type GradeInput = Parameters<Grader["grade"]>[0];

    const userIds: string[] = [];
    const newUser = async () => {
      const id = `skills-check-test-${randomUUID()}`;
      userIds.push(id);
      const now = new Date();
      await db.insert(user).values({
        id,
        name: "Test Person",
        email: `${id}@example.test`,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      });
      return id;
    };
    t.after(async () => {
      await db.delete(user).where(inArray(user.id, userIds));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    const graded: GradeInput[] = [];
    /** Holds together unless the answer says "gap". */
    const fakeGrader: Grader = {
      model: "fake/grader",
      grade(input) {
        graded.push(input);
        const ok = !input.answer.includes("gap");
        return Promise.resolve({
          model: "fake/grader",
          notes: {
            holdsTogether: {
              ok,
              note: ok ? "Each step leads on." : "A step is missing.",
            },
            clear: { ok: true, note: "Easy to follow." },
            short: { ok: true, note: "No extra words." },
            ...(input.framework
              ? {
                  reasonedFrom: {
                    framework: input.framework,
                    note: "You reason that way.",
                  },
                }
              : {}),
          },
        });
      },
    };
    const deps = { db, grader: fakeGrader, random: Math.random };

    /** Answers every question, getting those of `missSkill` wrong. */
    const answerAll = async (
      userId: string,
      sitting: Awaited<ReturnType<typeof service.startSitting>>,
      missSkill?: string,
    ) => {
      for (const sent of sitting.questions) {
        const question = questionById(sent.id);
        assert.ok(question);
        const miss = question.skill === missSkill;
        if (question.type === "choice") {
          const choiceId = miss
            ? question.options.find((o) => o.id !== question.answerId)?.id
            : question.answerId;
          const result = await service.answerQuestion(deps, userId, {
            attemptId: sitting.attemptId,
            questionId: question.id,
            choiceId: optionToken(sitting.attemptId, choiceId ?? ""),
            language: "en",
          });
          assert.deepEqual(result, { saved: true });
        } else {
          await service.answerQuestion(deps, userId, {
            attemptId: sitting.attemptId,
            questionId: question.id,
            text: miss ? "It leaves a gap." : "Each step follows.",
            language: "en",
          });
        }
      }
    };

    const rejects =
      (code: TRPCError["code"], message?: string) => (error: unknown) =>
        error instanceof TRPCError &&
        error.code === code &&
        (message === undefined || error.message === message);

    await t.test(
      "a sitting never sends an answer to the client, and resumes instead of restarting",
      async () => {
        const userId = await newUser();
        const sitting = await service.startSitting(deps, userId, {
          mode: "full",
          language: "en",
        });
        assert.equal(sitting.questions.length, 12);
        const sent = JSON.stringify(sitting);
        assert.ok(!/answerId|"why"|example|"right"/.test(sent));
        for (const q of sitting.questions) {
          const question = questionById(q.id);
          if (question?.type === "choice")
            assert.ok(!sent.includes(question.why.en));
        }

        const resumed = await service.startSitting(deps, userId, {
          mode: "retry",
          language: "es",
        });
        assert.equal(resumed.attemptId, sitting.attemptId);
        assert.equal(resumed.mode, "full");

        const first = sitting.questions[0];
        assert.ok(first);
        const question = questionById(first.id);
        assert.ok(question?.type === "choice");
        await assert.rejects(
          service.answerQuestion(deps, userId, {
            attemptId: sitting.attemptId,
            questionId: first.id,
            choiceId: question.answerId,
            language: "en",
          }),
          rejects("BAD_REQUEST"),
          "a bank id is not an option id",
        );
        const answerToken = optionToken(sitting.attemptId, question.answerId);
        assert.ok(first.options?.some((o) => o.id === answerToken));
        await service.answerQuestion(deps, userId, {
          attemptId: sitting.attemptId,
          questionId: first.id,
          choiceId: answerToken,
          language: "en",
        });
        const status = await service.getStatus(deps, userId);
        assert.deepEqual(status.attemptInProgress, {
          id: sitting.attemptId,
          remaining: 11,
        });
        assert.equal(status.gradingAvailable, true);
        const again = await service.startSitting(deps, userId, {
          mode: "full",
          language: "en",
        });
        const resumedFirst = again.questions.find((q) => q.id === first.id);
        assert.equal(resumedFirst?.answered, true);
        assert.deepEqual(resumedFirst.saved, {
          type: "choice",
          choiceId: answerToken,
        });
        assert.ok(
          !/answerId|"why"|example|"right"/.test(JSON.stringify(again)),
        );
        assert.equal(status.gradingLeft, DAILY_GRADE_LIMIT);

        await assert.rejects(
          service.finishSitting(deps, userId, {
            attemptId: sitting.attemptId,
            language: "en",
          }),
          rejects(
            "PRECONDITION_FAILED",
            service.SKILLS_CHECK_ERRORS.unanswered,
          ),
        );
        const stranger = await newUser();
        await assert.rejects(
          service.answerQuestion(deps, stranger, {
            attemptId: sitting.attemptId,
            questionId: first.id,
            choiceId: answerToken,
            language: "en",
          }),
          rejects("NOT_FOUND"),
        );
      },
    );

    await t.test(
      "falling short on one skill keeps the others, and a retry on that skill passes the check",
      async () => {
        const userId = await newUser();
        const full = await service.startSitting(deps, userId, {
          mode: "full",
          language: "en",
        });
        await answerAll(userId, full, "facts_or_values");
        const result = await service.finishSitting(deps, userId, {
          attemptId: full.attemptId,
          language: "en",
        });
        assert.equal(result.passed, false);
        assert.deepEqual(
          result.skillsPassed,
          SKILLS.filter((s) => s !== "facts_or_values"),
        );
        assert.equal(result.practise?.skill, "facts_or_values");
        assert.ok(result.practise.missed?.rightAnswer);
        assert.ok(result.practise.missed.type);
        assert.ok(result.practise.missed.why);

        const again = await service.finishSitting(deps, userId, {
          attemptId: full.attemptId,
          language: "en",
        });
        assert.deepEqual(
          again,
          result,
          "finishing twice returns the same verdict",
        );

        const [stored] = await db
          .select()
          .from(SkillsCheckAttempt)
          .where(eq(SkillsCheckAttempt.id, full.attemptId));
        assert.ok(stored);
        assert.equal(stored.bankVersion, BANK_VERSION);
        assert.equal(stored.rubricVersion, RUBRIC_VERSION);
        assert.equal(stored.passed, false);
        const storedAnswers = Object.values(stored.answers) as {
          right: boolean;
          model?: string;
        }[];
        assert.equal(storedAnswers.length, 12);
        assert.equal(storedAnswers.filter((a) => !a.right).length, 3);
        assert.ok(storedAnswers.some((a) => a.model === "fake/grader"));

        const [before] = await db
          .select()
          .from(DebateProfile)
          .where(eq(DebateProfile.userId, userId));
        assert.equal(before, undefined);

        const retry = await service.startSitting(deps, userId, {
          mode: "retry",
          language: "en",
        });
        assert.equal(retry.skill, "facts_or_values");
        assert.equal(retry.questions.length, 3);
        const firstIds = new Set(full.questions.map((q) => q.id));
        assert.ok(retry.questions.every((q) => q.skill === "facts_or_values"));
        assert.ok(retry.questions.every((q) => !firstIds.has(q.id)));

        await answerAll(userId, retry);
        const passed = await service.finishSitting(deps, userId, {
          attemptId: retry.attemptId,
          language: "en",
        });
        assert.deepEqual(passed, { passed: true, skillsPassed: [...SKILLS] });

        const [profile] = await db
          .select()
          .from(DebateProfile)
          .where(eq(DebateProfile.userId, userId));
        assert.ok(profile?.checkPassedAt);
        assert.ok(
          Object.values(profile.stats).every((shown) => shown === false),
        );
        const status = await service.getStatus(deps, userId);
        assert.deepEqual(status.passedAt, profile.checkPassedAt);
        assert.equal(status.attemptInProgress, null);
        await assert.rejects(
          service.startSitting(deps, userId, { mode: "retry", language: "en" }),
          rejects("PRECONDITION_FAILED", service.SKILLS_CHECK_ERRORS.allPassed),
        );
      },
    );

    const noSkips = rejects(
      "TOO_MANY_REQUESTS",
      service.SKILLS_CHECK_ERRORS.noSkips,
    );
    const answerLesson = (userId: string, lessonId: string) => {
      const lesson = LESSONS.find((l) => l.id === lessonId);
      assert.ok(lesson);
      return service.answerLesson(deps, userId, {
        lessonId,
        optionId: lesson.practice.answerId,
      });
    };
    /** The lessons the way the app's Start runs them: every one, practice answered. */
    const takeLessons = async (userId: string, skill?: string) => {
      for (const lesson of LESSONS)
        if (!skill || lesson.skill === skill)
          await answerLesson(userId, lesson.id);
    };
    const skips = async (userId: string) =>
      (await service.getStatus(deps, userId)).skips.left;
    const finish = (userId: string, sitting: { attemptId: string }) =>
      service.finishSitting(deps, userId, {
        attemptId: sitting.attemptId,
        language: "en",
      });
    const start = (userId: string, mode: "full" | "retry") =>
      service.startSitting(deps, userId, { mode, language: "en" });
    /** Skips the lessons and sits the full check, missing facts; one skip spent. */
    const failFactsSkipping = async (userId: string) => {
      const full = await start(userId, "full");
      await answerAll(userId, full, "facts_or_values");
      await finish(userId, full);
    };
    /** A retry on facts that fails again, so facts stays unpassed. */
    const failFactsRetry = async (userId: string) => {
      const retry = await start(userId, "retry");
      await answerAll(userId, retry, "facts_or_values");
      await finish(userId, retry);
    };

    await t.test(
      "taking the lessons first is never limited and never uses a skip",
      async () => {
        const userId = await newUser();
        await takeLessons(userId);
        const full = await start(userId, "full");
        await answerAll(userId, full, "facts_or_values");
        await finish(userId, full);
        for (let round = 0; round < 4; round++) {
          await takeLessons(userId, "facts_or_values");
          await failFactsRetry(userId);
        }
        assert.equal(await skips(userId), 2);
        const [skipped] = await db
          .select({ n: count() })
          .from(SkillsCheckAttempt)
          .where(
            and(
              eq(SkillsCheckAttempt.userId, userId),
              eq(SkillsCheckAttempt.skippedLessons, true),
            ),
          );
        assert.equal(skipped?.n, 0);
      },
    );

    await t.test(
      "skipping the lessons uses a skip, and a third skip is refused",
      async () => {
        const userId = await newUser();
        assert.equal(await skips(userId), 2);
        await failFactsSkipping(userId);
        assert.equal(await skips(userId), 1);
        await failFactsRetry(userId);
        assert.equal(await skips(userId), 0);
        for (const mode of ["retry", "full"] as const)
          await assert.rejects(start(userId, mode), noSkips);
        const status = await service.getStatus(deps, userId);
        assert.equal(status.skips.left, 0);
        assert.ok(status.skips.lessonsToDo.includes("facts_or_values"));
        assert.ok(!status.skips.lessonsToDo.includes("answer_the_point"));
      },
    );

    await t.test("resuming an unfinished sitting costs no skip", async () => {
      const userId = await newUser();
      const first = await start(userId, "full");
      await start(userId, "full");
      assert.equal(first.mode, "full");
      assert.equal(await skips(userId), 1);
    });

    await t.test(
      "answering a lesson on a skill not yet passed refills the skips",
      async () => {
        const userId = await newUser();
        await failFactsSkipping(userId);
        await failFactsRetry(userId);
        await assert.rejects(start(userId, "retry"), noSkips);
        const refill = await answerLesson(userId, "policy_and_moral");
        assert.deepEqual(refill, { refilled: true, skipsLeft: 2 });
        assert.equal(await skips(userId), 2);
        const again = await start(userId, "retry");
        assert.equal(again.skill, "facts_or_values");
        await answerAll(userId, again, "facts_or_values");
        await finish(userId, again);
        assert.equal(await skips(userId), 2);
        await failFactsRetry(userId);
        assert.equal(await skips(userId), 1);
      },
    );

    await t.test(
      "a lesson on a skill already passed does not refill",
      async () => {
        const userId = await newUser();
        await failFactsSkipping(userId);
        await failFactsRetry(userId);
        const result = await answerLesson(userId, "answer_the_point");
        assert.deepEqual(result, { refilled: false, skipsLeft: 0 });
        await assert.rejects(start(userId, "retry"), noSkips);
      },
    );

    await t.test(
      "a retry after that skill's lesson costs nothing; without it, a skip",
      async () => {
        const userId = await newUser();
        await takeLessons(userId);
        const full = await start(userId, "full");
        await answerAll(userId, full, "facts_or_values");
        await finish(userId, full);
        // A lesson on another skill doesn't cover the retry.
        await answerLesson(userId, "answer_the_point");
        await failFactsRetry(userId);
        assert.equal(await skips(userId), 1);
        await takeLessons(userId, "facts_or_values");
        await failFactsRetry(userId);
        assert.equal(await skips(userId), 2);
        // The lesson counts once: the next retry needs its own.
        await failFactsRetry(userId);
        assert.equal(await skips(userId), 1);
      },
    );

    await t.test(
      "a full sitting is free only when every skill it asks has a lesson since the last start",
      async () => {
        const userId = await newUser();
        await answerLesson(userId, "answer_the_point");
        const partial = await start(userId, "full");
        assert.equal(await skips(userId), 1);
        assert.equal(partial.mode, "full");
      },
    );

    await t.test(
      "a lesson never answered does not refill, and only real options count",
      async () => {
        const userId = await newUser();
        await failFactsSkipping(userId);
        await failFactsRetry(userId);
        // Reading a lesson sends nothing, so the skips stay empty.
        assert.equal(await skips(userId), 0);
        await assert.rejects(
          service.answerLesson(deps, userId, {
            lessonId: "facts_or_values",
            optionId: "not-an-option",
          }),
          rejects("NOT_FOUND"),
        );
        await assert.rejects(
          service.answerLesson(deps, userId, {
            lessonId: "no-such-lesson",
            optionId: "x",
          }),
          rejects("NOT_FOUND"),
        );
        assert.equal(await skips(userId), 0);
      },
    );

    await t.test(
      "the grader sees the question and the answer, never the person",
      async () => {
        graded.length = 0;
        const userId = await newUser();
        const sitting = await service.startSitting(deps, userId, {
          mode: "full",
          language: "zh",
        });
        const moral = sitting.questions.find((q) => q.frameworks);
        assert.ok(moral);
        const result = await service.answerQuestion(deps, userId, {
          attemptId: sitting.attemptId,
          questionId: moral.id,
          text: "因为每个人都有活下去的权利，杀人夺走了这项权利。",
          framework: "rights",
          language: "zh",
        });
        assert.equal(result.notes?.reasonedFrom?.framework, "rights");
        assert.equal(graded.length, 1);
        const back = await service.startSitting(deps, userId, {
          mode: "full",
          language: "zh",
        });
        const saved = back.questions.find((q) => q.id === moral.id)?.saved;
        assert.ok(saved?.type === "written");
        assert.equal(saved.framework, "rights");
        assert.equal(
          saved.text,
          "因为每个人都有活下去的权利，杀人夺走了这项权利。",
        );
        assert.deepEqual(saved.notes, result.notes);
        assert.equal(
          (await service.getStatus(deps, userId)).gradingLeft,
          DAILY_GRADE_LIMIT - 1,
        );
        assert.deepEqual(Object.keys(graded[0] ?? {}).sort(), [
          "answer",
          "framework",
          "language",
          "prompt",
          "task",
        ]);
        assert.ok(!JSON.stringify(graded).includes(userId));
      },
    );

    await t.test(
      "without a model, a written answer is refused, never passed",
      async () => {
        const userId = await newUser();
        const offline = { db, grader: null };
        const sitting = await service.startSitting(offline, userId, {
          mode: "full",
          language: "en",
        });
        const written = sitting.questions.find((q) => q.type === "written");
        assert.ok(written);
        await assert.rejects(
          service.answerQuestion(offline, userId, {
            attemptId: sitting.attemptId,
            questionId: written.id,
            text: "Each step follows.",
            language: "en",
          }),
          rejects(
            "SERVICE_UNAVAILABLE",
            service.SKILLS_CHECK_ERRORS.gradingUnavailable,
          ),
        );
        assert.equal(
          (await service.getStatus(offline, userId)).gradingAvailable,
          false,
        );
        const [stored] = await db
          .select({ answers: SkillsCheckAttempt.answers })
          .from(SkillsCheckAttempt)
          .where(eq(SkillsCheckAttempt.id, sitting.attemptId));
        assert.deepEqual(stored?.answers, {});
      },
    );

    await t.test("grading stops at the daily budget", async () => {
      const userId = await newUser();
      await db.insert(DebateAiUsage).values(
        Array.from({ length: DAILY_GRADE_LIMIT }, () => ({
          userId,
          purpose: "grade" as const,
        })),
      );
      const sitting = await service.startSitting(deps, userId, {
        mode: "full",
        language: "en",
      });
      const written = sitting.questions.find((q) => q.type === "written");
      assert.ok(written);
      await assert.rejects(
        service.answerQuestion(deps, userId, {
          attemptId: sitting.attemptId,
          questionId: written.id,
          text: "Each step follows.",
          language: "en",
        }),
        rejects("TOO_MANY_REQUESTS", service.SKILLS_CHECK_ERRORS.gradingLimit),
      );
      assert.equal((await service.getStatus(deps, userId)).gradingLeft, 0);
    });
  },
);
