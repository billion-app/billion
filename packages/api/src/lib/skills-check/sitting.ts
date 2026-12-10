/**
 * Pure rules of one sitting: which questions it asks, what a client may see,
 * and how answers become passed skills. The service applies them to stored
 * attempts; keeping them pure keeps the pass and retry rules testable.
 */
import { createHash, createHmac } from "node:crypto";
import { z } from "zod/v4";

import type { Framework, Skill } from "@acme/validators";
import { FRAMEWORKS, SKILLS } from "@acme/validators";

import type {
  BankQuestion,
  CheckLanguage,
  ChoiceQuestion,
  WrittenKind,
  WrittenQuestion,
} from "./bank";
import { FRAMEWORK_TEXT, QUESTIONS } from "./bank";

export type SittingMode = "full" | "retry";

/**
 * A full sitting: 12 questions, 9 multiple choice and 3 written, every skill
 * asked at least twice so one slip doesn't decide a skill.
 */
export const FULL_SITTING: Record<
  Skill,
  { choice: number; written: readonly WrittenKind[] }
> = {
  answer_the_point: { choice: 2, written: [] },
  check_the_source: { choice: 1, written: ["before_deciding"] },
  find_the_missing_step: { choice: 2, written: ["missing_step"] },
  facts_or_values: { choice: 2, written: ["moral"] },
  describe_fairly: { choice: 2, written: [] },
};

/** A retry asks this many new questions on its one skill. */
export const RETRY_SIZE = 3;

/**
 * Skips a person holds. A start that skips the lessons it covers uses one;
 * answering a lesson on a skill not yet passed refills them. Taking the check
 * after the lessons is never limited. Skips never reset with the clock, so a
 * wrong guess can't be brute-forced.
 */
export const MAX_SKIPS = 2;

type Slot =
  | { skill: Skill; type: "choice" }
  | { skill: Skill; type: "written"; kind: WrittenKind };

/** Multiple choice in teaching order, then the written answers. */
export function planSitting(mode: SittingMode, retrySkill?: Skill): Slot[] {
  const skills = mode === "full" ? SKILLS : retrySkill ? [retrySkill] : [];
  const choice: Slot[] = [];
  const written: Slot[] = [];
  for (const skill of skills) {
    const plan = FULL_SITTING[skill];
    for (const kind of plan.written)
      written.push({ skill, type: "written", kind });
    const choices =
      mode === "full" ? plan.choice : RETRY_SIZE - plan.written.length;
    for (let i = 0; i < choices; i++) choice.push({ skill, type: "choice" });
  }
  return [...choice, ...written];
}

/**
 * Fills each slot with a question this person hasn't seen, falling back to
 * seen ones only when the bank runs out, so a retake shows new questions.
 */
export function pickQuestions(
  slots: readonly Slot[],
  seen: ReadonlySet<string>,
  random: () => number,
  bank: readonly BankQuestion[] = QUESTIONS,
): string[] {
  const taken = new Set<string>();
  return slots.map((slot) => {
    const fits = bank.filter(
      (q) =>
        q.skill === slot.skill &&
        q.type === slot.type &&
        (slot.type === "choice" ||
          (q.type === "written" && q.kind === slot.kind)) &&
        !taken.has(q.id),
    );
    const fresh = fits.filter((q) => !seen.has(q.id));
    const pool = fresh.length > 0 ? fresh : fits;
    const pick = pool[Math.floor(random() * pool.length)];
    if (!pick) throw new Error(`Bank has no question for ${slot.skill}`);
    taken.add(pick.id);
    return pick.id;
  });
}

/** What the client sees of a question: no right answer, no explanation. */
export interface PublicQuestion {
  id: string;
  skill: Skill;
  type: "choice" | "written";
  prompt: string;
  context?: string;
  options?: { id: string; text: string }[];
  frameworks?: { id: Framework; name: string }[];
  answered: boolean;
  /** What the person saved, for going back. Never whether it was right. */
  saved?: SavedAnswer;
}

export type SavedAnswer =
  | { type: "choice"; choiceId: string }
  | {
      type: "written";
      text: string;
      framework: Framework | null;
      notes: WrittenNotes;
    };

/**
 * The id a client sees for one option in one attempt. Bank ids are words
 * that can hint at the answer ("attacks_person"); this is opaque, differs
 * per attempt, and only the server can map it back.
 */
export function optionToken(attemptId: string, optionId: string): string {
  return createHmac("sha256", `skills-check-option:${optionTokenSecret()}`)
    .update(`${attemptId}\0${optionId}`)
    .digest("base64url")
    .slice(0, 22);
}

/** Without the secret anyone could compute tokens from the public bank ids. */
function optionTokenSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production")
    throw new Error(
      "BETTER_AUTH_SECRET is required to sign skills-check options",
    );
  return "development-only";
}

function savedAnswer(answer: StoredAnswer, attemptId: string): SavedAnswer {
  return answer.type === "choice"
    ? { type: "choice", choiceId: optionToken(attemptId, answer.choiceId) }
    : {
        type: "written",
        text: answer.text,
        framework: answer.framework,
        notes: answer.notes,
      };
}

/** A stable shuffle, so the right option's place in the bank tells nothing. */
export function shuffled<T>(items: readonly T[], seed: string): T[] {
  const keyed = items.map((item, i) => ({
    item,
    key: createHash("sha256").update(`${seed}:${i}`).digest("hex"),
  }));
  return keyed.sort((a, b) => a.key.localeCompare(b.key)).map((k) => k.item);
}

export function publicQuestion(
  question: BankQuestion,
  language: CheckLanguage,
  attemptId: string,
  answer?: StoredAnswer,
): PublicQuestion {
  const base = {
    id: question.id,
    skill: question.skill,
    type: question.type,
    prompt: question.prompt[language],
    ...(question.context ? { context: question.context[language] } : {}),
    answered: answer !== undefined,
    ...(answer ? { saved: savedAnswer(answer, attemptId) } : {}),
  };
  if (question.type === "written") {
    return question.kind === "moral"
      ? {
          ...base,
          frameworks: FRAMEWORKS.map((id) => ({
            id,
            name: FRAMEWORK_TEXT[id].name[language],
          })),
        }
      : base;
  }
  return {
    ...base,
    options: shuffled(question.options, `${attemptId}:${question.id}`).map(
      (o) => ({ id: optionToken(attemptId, o.id), text: o.text[language] }),
    ),
  };
}

/** Private notes on a written answer. Only "holds together" counts toward passing. */
export const writtenNotesSchema = z.object({
  holdsTogether: z.object({ ok: z.boolean(), note: z.string() }),
  clear: z.object({ ok: z.boolean(), note: z.string() }),
  short: z.object({ ok: z.boolean(), note: z.string() }),
  reasonedFrom: z
    .object({ framework: z.enum(FRAMEWORKS), note: z.string() })
    .optional(),
  extraCredit: z.string().optional(),
});
export type WrittenNotes = z.infer<typeof writtenNotesSchema>;

/** One stored answer, keyed by question id in `SkillsCheckAttempt.answers`. */
export const storedAnswerSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("choice"),
    choiceId: z.string(),
    right: z.boolean(),
    answeredAt: z.string(),
  }),
  z.object({
    type: z.literal("written"),
    text: z.string(),
    framework: z.enum(FRAMEWORKS).nullable(),
    notes: writtenNotesSchema,
    right: z.boolean(),
    /** The model that graded it, so a disputed grade can be traced. */
    model: z.string(),
    answeredAt: z.string(),
  }),
]);
export type StoredAnswer = z.infer<typeof storedAnswerSchema>;

export function parseAnswers(raw: unknown): Record<string, StoredAnswer> {
  return z.record(z.string(), storedAnswerSchema).parse(raw);
}

/** At least two thirds right. */
export function skillPasses(score: { right: number; total: number }): boolean {
  return score.total > 0 && score.right * 3 >= score.total * 2;
}

export function scoreSitting(
  questionIds: readonly string[],
  answers: Readonly<Record<string, StoredAnswer>>,
  lookup: (id: string) => BankQuestion | undefined,
): Map<Skill, { right: number; total: number }> {
  const scores = new Map<Skill, { right: number; total: number }>();
  for (const id of questionIds) {
    const question = lookup(id);
    if (!question) continue;
    const score = scores.get(question.skill) ?? { right: 0, total: 0 };
    score.total += 1;
    if (answers[id]?.right) score.right += 1;
    scores.set(question.skill, score);
  }
  return scores;
}

/** The next skill to work on: the first, in teaching order, not yet passed. */
export function nextSkill(passed: ReadonlySet<Skill>): Skill | undefined {
  return SKILLS.find((s) => !passed.has(s));
}

export interface Missed {
  type: "choice" | "written";
  prompt: string;
  context?: string;
  yourAnswer: string;
  rightAnswer: string;
  why: string;
}

/** The first question of `skill` this sitting got wrong, explained. */
export function missedQuestion(
  skill: Skill,
  questionIds: readonly string[],
  answers: Readonly<Record<string, StoredAnswer>>,
  lookup: (id: string) => BankQuestion | undefined,
  language: CheckLanguage,
): Missed | undefined {
  for (const id of questionIds) {
    const question = lookup(id);
    const answer = answers[id];
    if (question?.skill !== skill || !answer || answer.right) continue;
    const context = question.context?.[language];
    const base = {
      prompt: question.prompt[language],
      ...(context ? { context } : {}),
    };
    if (question.type === "choice" && answer.type === "choice") {
      return {
        ...base,
        type: "choice",
        ...explainChoice(question, answer.choiceId, language),
      };
    }
    if (question.type === "written" && answer.type === "written") {
      return {
        ...base,
        type: "written",
        ...explainWritten(question, answer, language),
      };
    }
  }
  return undefined;
}

const optionText = (q: ChoiceQuestion, id: string, language: CheckLanguage) =>
  q.options.find((o) => o.id === id)?.text[language] ?? "";

function explainChoice(
  question: ChoiceQuestion,
  choiceId: string,
  language: CheckLanguage,
) {
  return {
    yourAnswer: optionText(question, choiceId, language),
    rightAnswer: optionText(question, question.answerId, language),
    why: question.why[language],
  };
}

function explainWritten(
  question: WrittenQuestion,
  answer: Extract<StoredAnswer, { type: "written" }>,
  language: CheckLanguage,
) {
  return {
    yourAnswer: answer.text,
    rightAnswer: question.example[language],
    why: answer.notes.holdsTogether.note,
  };
}
