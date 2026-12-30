/**
 * The skills check as one state machine: intro, lessons, the sitting, notes
 * on written answers, and the verdict. Requests are a function of the state
 * (`starting` asks the server for a sitting, `finishing` asks for the
 * verdict once no choice is waiting to save, and each pending choice is
 * saved in the background), so retrying is re-entering a step or bumping a
 * save's try count. Right answers never live here
 * before the server's verdict: a choice is only "picked", never "right".
 */
import type { RouterOutputs } from "@acme/api";
import type { Framework, Skill } from "@acme/validators";

import type { Problem, ShownProblem } from "./problem";
import { isShown } from "./problem";

export type Lesson = RouterOutputs["skillsCheck"]["lessons"][number];
export type Sitting = RouterOutputs["skillsCheck"]["start"];
export type Question = Sitting["questions"][number];
export type Notes = NonNullable<
  RouterOutputs["skillsCheck"]["answer"]["notes"]
>;
export type Verdict = RouterOutputs["skillsCheck"]["finish"];
export type Missed = NonNullable<NonNullable<Verdict["practise"]>["missed"]>;
export type SittingMode = "full" | "retry";

export interface Draft {
  choiceId?: string;
  text?: string;
  framework?: Framework;
}

export type Step =
  | { kind: "intro" }
  | {
      kind: "lesson";
      lessonIds: readonly string[];
      then: SittingMode;
      index: number;
      /**
       * A lesson that teaches a list (frameworks for right and wrong) shows
       * it on its own screen first, then the practice question on the next.
       */
      practising: boolean;
      pick: string | null;
      checked: boolean;
    }
  | { kind: "starting"; mode: SittingMode }
  | { kind: "question"; index: number }
  | { kind: "notes"; index: number; notes: Notes }
  | { kind: "refresher"; index: number }
  | {
      kind: "finishing";
      /** The screen Finish was pressed on, kept in place while it scores. */
      from?: AnswerStep;
    }
  | { kind: "passed" }
  | {
      kind: "notYet";
      skill: Skill;
      skillsPassed: readonly Skill[];
      missed?: Missed;
    }
  | {
      kind: "failed";
      problem: ShownProblem;
      retry: Extract<Step, { kind: "starting" | "finishing" }>;
    };

export type AnswerStep = Extract<Step, { kind: "question" | "notes" }>;

/** Which way the screen moves: forward slides in from the right. */
export type Direction = 1 | -1;

/** A picked choice the person has moved past, waiting for the server. */
export interface PendingSave {
  choiceId: string;
  /** Failed tries so far; each one waits a little longer before the next. */
  tries: number;
}

/** Tries before a choice that keeps failing sends the person back to it. */
export const MAX_SAVE_TRIES = 4;

export interface FlowState {
  step: Step;
  direction: Direction;
  sitting: Sitting | null;
  /** What the person has picked or written, per question. */
  drafts: Readonly<Record<string, Draft>>;
  /** The draft the server last saved, per question. */
  saved: Readonly<Record<string, Draft>>;
  /**
   * Choices saving in the background. Multiple-choice answers need no
   * grading, so the person moves on at once; only finishing waits for them.
   */
  pending: Readonly<Record<string, PendingSave>>;
  /** The private notes on each written answer saved so far. */
  notes: Readonly<Record<string, Notes>>;
  sending: boolean;
  /** Why the last answer didn't save, shown on the question. */
  problem: ShownProblem | null;
}

export type FlowEvent =
  | {
      type: "learn";
      lessonIds: readonly string[];
      then: SittingMode;
      /** Where to pick up, when earlier lessons are already done. */
      from?: number;
    }
  | { type: "start"; mode: SittingMode }
  | { type: "pickPractice"; optionId: string }
  | { type: "checkPractice" }
  | { type: "practise" }
  | { type: "reread" }
  | { type: "nextLesson" }
  | { type: "sittingLoaded"; sitting: Sitting }
  | { type: "pick"; questionId: string; choiceId: string }
  | { type: "write"; questionId: string; text: string }
  | { type: "frame"; questionId: string; framework: Framework | undefined }
  | { type: "queue"; questionId: string }
  | { type: "choiceSaved"; questionId: string; choiceId: string }
  | {
      type: "choiceFailed";
      questionId: string;
      choiceId: string;
      tries: number;
      problem: Problem;
    }
  | { type: "sending" }
  | { type: "saved"; questionId: string; notes?: Notes }
  | { type: "answerFailed"; problem: Problem }
  | { type: "next" }
  | { type: "back" }
  | { type: "rewrite" }
  | { type: "showNotes" }
  | { type: "openRefresher" }
  | { type: "closeRefresher" }
  | { type: "finished"; verdict: Verdict }
  | { type: "requestFailed"; problem: Problem }
  | { type: "retry" };

export const initialFlow: FlowState = {
  step: { kind: "intro" },
  direction: 1,
  sitting: null,
  drafts: {},
  saved: {},
  pending: {},
  notes: {},
  sending: false,
  problem: null,
};

/** What the server kept of a question, as the draft that would save it again. */
function draftOf(saved: NonNullable<Question["saved"]>): Draft {
  return saved.type === "choice"
    ? { choiceId: saved.choiceId }
    : {
        text: saved.text,
        ...(saved.framework ? { framework: saved.framework } : {}),
      };
}

export function isAnswered(state: FlowState, question: Question): boolean {
  return (
    question.answered ||
    question.id in state.saved ||
    question.id in state.pending
  );
}

/** The answer on screen differs from what the server has. */
export function needsSending(state: FlowState, question: Question): boolean {
  const draft = state.drafts[question.id];
  if (!draft) return false;
  const saved = state.saved[question.id];
  if (question.type === "choice") {
    const sent = state.pending[question.id]?.choiceId ?? saved?.choiceId;
    return draft.choiceId !== undefined && draft.choiceId !== sent;
  }
  const text = draft.text?.trim() ?? "";
  if (!text) return false;
  if (!saved) return true;
  return text !== saved.text?.trim() || draft.framework !== saved.framework;
}

/** The next choice to save, in question order, or `null` when none waits. */
export function nextSave(
  state: FlowState,
): ({ questionId: string } & PendingSave) | null {
  for (const question of state.sitting?.questions ?? []) {
    const pending = state.pending[question.id];
    if (pending) return { questionId: question.id, ...pending };
  }
  return null;
}

export function isSaving(state: FlowState): boolean {
  return Object.keys(state.pending).length > 0;
}

/** How long to wait before a save's next try: at once, then backing off. */
export function retryDelay(tries: number): number {
  return tries === 0 ? 0 : Math.min(600 * 2 ** (tries - 1), 5000);
}

function withoutPending(state: FlowState, questionId: string): FlowState {
  const { [questionId]: _, ...rest } = state.pending;
  return { ...state, pending: rest };
}

export function canContinue(state: FlowState, question: Question): boolean {
  return needsSending(state, question) || isAnswered(state, question);
}

export function answeredCount(state: FlowState): number {
  return (state.sitting?.questions ?? []).filter((q) => isAnswered(state, q))
    .length;
}

/** The next question to show after `index`, or `null` when every one is answered. */
export function nextIndex(state: FlowState, index: number): number | null {
  const questions = state.sitting?.questions ?? [];
  if (index + 1 < questions.length) return index + 1;
  const open = questions.findIndex((q) => !isAnswered(state, q));
  return open === -1 ? null : open;
}

function firstOpen(state: FlowState): number {
  const questions = state.sitting?.questions ?? [];
  const open = questions.findIndex((q) => !isAnswered(state, q));
  return open === -1 ? Math.max(questions.length - 1, 0) : open;
}

function advance(state: FlowState, index: number): FlowState {
  const next = nextIndex(state, index);
  const { step } = state;
  const from =
    step.kind === "question" || step.kind === "notes" ? step : undefined;
  return {
    ...state,
    direction: 1,
    problem: null,
    step:
      next === null
        ? { kind: "finishing", ...(from ? { from } : {}) }
        : { kind: "question", index: next },
  };
}

function setDraft(
  state: FlowState,
  questionId: string,
  change: Draft,
): FlowState {
  return {
    ...state,
    problem: null,
    drafts: {
      ...state.drafts,
      [questionId]: { ...state.drafts[questionId], ...change },
    },
  };
}

/** Lessons for a run: every lesson, or only those that teach one skill. */
export function lessonIdsFor(
  lessons: readonly Lesson[],
  skill?: Skill,
): string[] {
  return lessons.filter((l) => !skill || l.skill === skill).map((l) => l.id);
}

export function flowReducer(state: FlowState, event: FlowEvent): FlowState {
  const { step } = state;
  switch (event.type) {
    case "learn":
      if (event.lessonIds.length === 0) {
        return {
          ...state,
          direction: 1,
          step: { kind: "starting", mode: event.then },
        };
      }
      return {
        ...state,
        direction: 1,
        step: {
          kind: "lesson",
          lessonIds: event.lessonIds,
          then: event.then,
          index: Math.min(
            Math.max(event.from ?? 0, 0),
            event.lessonIds.length - 1,
          ),
          practising: false,
          pick: null,
          checked: false,
        },
      };
    case "start":
      return {
        ...state,
        direction: 1,
        step: { kind: "starting", mode: event.mode },
      };
    case "pickPractice":
      if (step.kind !== "lesson" || step.checked) return state;
      return { ...state, step: { ...step, pick: event.optionId } };
    case "checkPractice":
      if (step.kind !== "lesson" || step.pick === null) return state;
      return { ...state, step: { ...step, checked: true } };
    case "practise":
      if (step.kind !== "lesson" || step.practising) return state;
      return { ...state, direction: 1, step: { ...step, practising: true } };
    case "reread":
      if (step.kind !== "lesson" || !step.practising) return state;
      return { ...state, direction: -1, step: { ...step, practising: false } };
    case "nextLesson":
      if (step.kind !== "lesson") return state;
      if (step.index + 1 < step.lessonIds.length) {
        return {
          ...state,
          direction: 1,
          step: {
            ...step,
            index: step.index + 1,
            practising: false,
            pick: null,
            checked: false,
          },
        };
      }
      return {
        ...state,
        direction: 1,
        step: { kind: "starting", mode: step.then },
      };
    case "sittingLoaded": {
      if (step.kind !== "starting") return state;
      // A new sitting starts clean; a resumed one keeps what this screen saved.
      const same = state.sitting?.attemptId === event.sitting.attemptId;
      const kept = event.sitting.questions.flatMap((q) =>
        q.saved ? [[q.id, q.saved] as const] : [],
      );
      const fromServer = Object.fromEntries(
        kept.map(([id, saved]) => [id, draftOf(saved)]),
      );
      const keptNotes = Object.fromEntries(
        kept.flatMap(([id, saved]) =>
          saved.type === "written" ? [[id, saved.notes] as const] : [],
        ),
      );
      const loaded: FlowState = {
        ...state,
        sitting: event.sitting,
        drafts: same ? { ...fromServer, ...state.drafts } : fromServer,
        saved: same ? { ...fromServer, ...state.saved } : fromServer,
        pending: same ? state.pending : {},
        notes: same ? { ...keptNotes, ...state.notes } : keptNotes,
        problem: null,
      };
      return {
        ...loaded,
        step: { kind: "question", index: firstOpen(loaded) },
      };
    }
    case "pick":
      if (step.kind !== "question" || state.sending) return state;
      return setDraft(state, event.questionId, { choiceId: event.choiceId });
    case "write":
      if (step.kind !== "question" || state.sending) return state;
      return setDraft(state, event.questionId, { text: event.text });
    case "frame":
      if (step.kind !== "question" || state.sending) return state;
      return setDraft(state, event.questionId, {
        framework: event.framework,
      });
    case "queue": {
      if (step.kind !== "question" || state.sending) return state;
      const question = state.sitting?.questions[step.index];
      const choiceId = state.drafts[event.questionId]?.choiceId;
      if (
        question?.id !== event.questionId ||
        question.type !== "choice" ||
        choiceId === undefined
      ) {
        return state;
      }
      const queued = needsSending(state, question)
        ? {
            ...state,
            pending: {
              ...state.pending,
              [question.id]: { choiceId, tries: 0 },
            },
          }
        : state;
      return advance(queued, step.index);
    }
    case "choiceSaved": {
      const saved = {
        ...state,
        saved: {
          ...state.saved,
          [event.questionId]: { choiceId: event.choiceId },
        },
      };
      return state.pending[event.questionId]?.choiceId === event.choiceId
        ? withoutPending(saved, event.questionId)
        : saved;
    }
    case "choiceFailed": {
      const pending = state.pending[event.questionId];
      // A newer pick or a later try owns this question now.
      if (
        pending?.choiceId !== event.choiceId ||
        pending.tries !== event.tries
      ) {
        return state;
      }
      if (event.problem === "attempt_finished") {
        return {
          ...state,
          pending: {},
          direction: 1,
          step: step.kind === "finishing" ? step : { kind: "finishing" },
        };
      }
      const tries = pending.tries + 1;
      // Offline saves wait for the network however long it takes.
      if (event.problem === "offline" || tries < MAX_SAVE_TRIES) {
        return {
          ...state,
          pending: {
            ...state.pending,
            [event.questionId]: { ...pending, tries },
          },
        };
      }
      const index =
        state.sitting?.questions.findIndex((q) => q.id === event.questionId) ??
        -1;
      const dropped = withoutPending(state, event.questionId);
      if (index === -1) return dropped;
      return {
        ...dropped,
        sending: false,
        problem: isShown(event.problem) ? event.problem : "unknown",
        direction: -1,
        step: { kind: "question", index },
      };
    }
    case "sending":
      if (step.kind !== "question") return state;
      return { ...state, sending: true, problem: null };
    case "saved": {
      if (step.kind !== "question") return state;
      const saved = {
        ...state,
        sending: false,
        saved: {
          ...state.saved,
          [event.questionId]: { ...state.drafts[event.questionId] },
        },
        notes: event.notes
          ? { ...state.notes, [event.questionId]: event.notes }
          : state.notes,
      };
      if (event.notes) {
        return {
          ...saved,
          direction: 1,
          step: { kind: "notes", index: step.index, notes: event.notes },
        };
      }
      return advance(saved, step.index);
    }
    case "answerFailed": {
      const stopped = { ...state, sending: false };
      if (event.problem === "attempt_finished") {
        return {
          ...stopped,
          pending: {},
          direction: 1,
          step: { kind: "finishing" },
        };
      }
      return {
        ...stopped,
        problem: isShown(event.problem) ? event.problem : "unknown",
      };
    }
    case "next":
      if (step.kind !== "question" && step.kind !== "notes") return state;
      return advance(state, step.index);
    case "back":
      if (step.kind !== "question" || step.index === 0 || state.sending) {
        return state;
      }
      return {
        ...state,
        direction: -1,
        problem: null,
        step: { kind: "question", index: step.index - 1 },
      };
    case "rewrite":
      if (step.kind !== "notes") return state;
      return {
        ...state,
        direction: -1,
        step: { kind: "question", index: step.index },
      };
    case "showNotes": {
      const kept =
        step.kind === "question" &&
        state.notes[state.sitting?.questions[step.index]?.id ?? ""];
      if (step.kind !== "question" || !kept) return state;
      return {
        ...state,
        direction: 1,
        step: { kind: "notes", index: step.index, notes: kept },
      };
    }
    case "openRefresher":
      if (step.kind !== "question") return state;
      return {
        ...state,
        direction: 1,
        step: { kind: "refresher", index: step.index },
      };
    case "closeRefresher":
      if (step.kind !== "refresher") return state;
      return {
        ...state,
        direction: -1,
        step: { kind: "question", index: step.index },
      };
    case "finished": {
      if (step.kind !== "finishing") return state;
      const { verdict } = event;
      if (verdict.passed || !verdict.practise) {
        return { ...state, direction: 1, step: { kind: "passed" } };
      }
      return {
        ...state,
        direction: 1,
        step: {
          kind: "notYet",
          skill: verdict.practise.skill,
          skillsPassed: verdict.skillsPassed,
          ...(verdict.practise.missed
            ? { missed: verdict.practise.missed }
            : {}),
        },
      };
    }
    case "requestFailed": {
      if (step.kind !== "starting" && step.kind !== "finishing") return state;
      if (event.problem === "all_skills_passed") {
        return { ...state, direction: 1, step: { kind: "passed" } };
      }
      if (event.problem === "no_skips" && step.kind === "starting") {
        // The intro lists the lessons that give skips back.
        return { ...state, direction: -1, step: { kind: "intro" } };
      }
      if (
        step.kind === "finishing" &&
        event.problem === "questions_unanswered"
      ) {
        // The server is missing an answer this screen thought it had.
        const known = state.sitting?.questions ?? [];
        const index = known.findIndex((q) => !q.answered);
        return {
          ...state,
          saved: {},
          pending: {},
          notes: {},
          direction: -1,
          step: { kind: "question", index: Math.max(index, 0) },
        };
      }
      return {
        ...state,
        step: {
          kind: "failed",
          problem: isShown(event.problem) ? event.problem : "unknown",
          retry: step,
        },
      };
    }
    case "retry":
      if (step.kind !== "failed") return state;
      return { ...state, step: step.retry };
  }
}

/** A "find the missing step" context ("1. …\n2. ?\nSo: …") as numbered steps. */
export function stepsOf(
  context: string,
): { label: string; text: string }[] | null {
  const lines = context.split("\n").filter((line) => line.trim());
  if (lines.length < 2) return null;
  const steps = lines.map((line) =>
    /^([^\s.:：]{1,10})(?:\.\s+|[:：]\s*)(.*)$/u.exec(line.trim()),
  );
  if (steps.some((match) => !match)) return null;
  return steps.map((match) => ({
    label: match?.[1] ?? "",
    text: match?.[2] ?? "",
  }));
}

export type LengthGuide = "none" | "count" | "long";

/**
 * A gentle guide under a written answer: quiet until it gets long, then a
 * count, then a nudge to trim. The server's own limit is the only hard cap.
 */
export function lengthGuide(length: number, max: number): LengthGuide {
  if (length >= max * 0.75) return "long";
  if (length >= max / 3) return "count";
  return "none";
}
