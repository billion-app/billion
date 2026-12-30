/**
 * The composer as one state machine.
 *
 * A quoted source lives in the evidence store under `draftKey` (the "Quote a
 * source" sheet is its own route), so it is passed in where an input is built
 * rather than copied into this state.
 */
import type {
  ArgumentInput,
  FlagAnswer,
  FlagProblem,
  Framework,
  RespondInput,
  ResponseVerb,
  Side,
  SourceQuoteInput,
} from "@acme/validators";
import {
  flagAnswerSchema,
  isCheckedKind,
  MAX_POST_CHARS,
  MAX_STEPS,
} from "@acme/validators";

import type { DebateProblem } from "./problems";
import type { QuoteRange } from "./quote-words";
import { quotedWords } from "./quote-words";

export type StepDraft =
  | { type: "text"; text: string }
  | { type: "debate"; debateId: string; question: string; reason: string };

export type ComposerTarget =
  | { mode: "argument"; debateId: string }
  | {
      mode: "response";
      debateId: string;
      postId: string;
      /** Set when the response answers one step of an argument. */
      stepId: string | null;
    }
  /** Answering a request for proof of your own post: the ask is the target. */
  | { mode: "proof"; debateId: string; postId: string };

export interface Checked {
  forDraft: string;
  problems: FlagProblem[];
  /** The server's seal on these problems, sent back with the post. */
  seal: string | null;
}

export type ProblemKey = string;
export const problemKey = (p: Pick<FlagProblem, "fallacy" | "words">) =>
  `${p.fallacy}:${p.words}`;

export interface AnswerCard {
  key: ProblemKey;
  answerAtOpen: string;
}

/** A better step for the draft: advice the writer may close. */
export interface Suggestion {
  moveToStepId: string;
}

export interface Verdict {
  forDraft: string;
  problems: FlagProblem[];
  moveToStepId: string | null;
  seal: string | null;
}

export type SendState =
  | { status: "editing" }
  | { status: "sending" }
  | { status: "failed"; problem: DebateProblem }
  /** Posted: the composer is closing and holds nothing to lose. */
  | { status: "sent" };

export interface ComposerState {
  target: ComposerTarget;
  verb: ResponseVerb | "proof" | "argument";
  body: string;
  /** Null until the target's text has loaded. */
  quote: QuoteRange | null;
  side: Side | null;
  framework: Framework | null;
  steps: StepDraft[];
  checked: Checked | null;
  answers: Record<ProblemKey, string>;
  card: AnswerCard | null;
  suggestion: Suggestion | null;
  /** Steps the writer was offered and closed; they don't come back for this draft. */
  dismissed: string[];
  send: SendState;
}

export type ComposerAction =
  | { type: "typed"; body: string }
  /** A new post started without a question, now given one. */
  | { type: "debatePicked"; debateId: string }
  | { type: "quoted"; quote: QuoteRange }
  | { type: "verbChosen"; verb: ResponseVerb }
  | { type: "sideChosen"; side: Side | null }
  | { type: "frameworkChosen"; framework: Framework | null }
  | { type: "stepAdded"; step: StepDraft }
  | { type: "stepRemoved"; index: number }
  /** Billion's verdict; dropped if the writer has typed since. */
  | { type: "checked"; verdict: Verdict }
  | { type: "suggestionClosed" }
  | { type: "answerOpened"; key: ProblemKey }
  | { type: "answerTyped"; answer: string }
  | { type: "answerNext" }
  | { type: "answerCancelled" }
  | { type: "answerKeptForEdit" }
  | { type: "movedToStep"; stepId: string; quote: QuoteRange }
  | { type: "sendStarted" }
  | { type: "sendFailed"; problem: DebateProblem }
  | { type: "sent" };

export function initialComposer(
  target: ComposerTarget,
  verb?: ResponseVerb,
): ComposerState {
  return {
    target,
    verb:
      target.mode === "response"
        ? (verb ?? "challenge")
        : target.mode === "proof"
          ? "proof"
          : "argument",
    body: "",
    quote: null,
    side: null,
    framework: null,
    steps: [],
    checked: null,
    answers: {},
    card: null,
    suggestion: null,
    dismissed: [],
    send: { status: "editing" },
  };
}

const editing = { status: "editing" } as const;

export function composerReducer(
  state: ComposerState,
  action: ComposerAction,
): ComposerState {
  if (
    state.send.status === "sending" &&
    action.type !== "sendFailed" &&
    action.type !== "sent"
  )
    return state;
  switch (action.type) {
    case "typed":
      return { ...state, body: action.body, send: editing };
    case "debatePicked":
      return state.target.mode === "argument"
        ? {
            ...state,
            target: { mode: "argument", debateId: action.debateId },
            // Both belong to the question they were made for.
            steps: [],
            checked: null,
          }
        : state;
    case "quoted":
      return { ...state, quote: action.quote };
    case "verbChosen":
      return state.target.mode === "response" && state.verb !== action.verb
        ? { ...state, verb: action.verb, checked: null, suggestion: null }
        : state;
    case "sideChosen":
      return { ...state, side: action.side };
    case "frameworkChosen":
      return { ...state, framework: action.framework };
    case "stepAdded":
      return state.steps.length < MAX_STEPS
        ? { ...state, steps: [...state.steps, action.step] }
        : state;
    case "stepRemoved":
      return {
        ...state,
        steps: state.steps.filter((_, i) => i !== action.index),
      };
    case "checked": {
      const { verdict } = action;
      if (verdict.forDraft !== draftOf(state)) return state;
      const move = verdict.moveToStepId;
      return {
        ...state,
        checked: {
          forDraft: verdict.forDraft,
          problems: verdict.problems,
          seal: verdict.seal,
        },
        suggestion:
          move && !state.dismissed.includes(move)
            ? { moveToStepId: move }
            : null,
      };
    }
    case "suggestionClosed":
      return state.suggestion
        ? {
            ...state,
            suggestion: null,
            dismissed: [...state.dismissed, state.suggestion.moveToStepId],
          }
        : state;
    case "answerOpened":
      return {
        ...state,
        card: {
          key: action.key,
          answerAtOpen: state.answers[action.key] ?? "",
        },
      };
    case "answerTyped":
      return state.card
        ? {
            ...state,
            answers: { ...state.answers, [state.card.key]: action.answer },
            send: editing,
          }
        : state;
    case "answerNext": {
      const next = openCard(state)?.next;
      return {
        ...state,
        card: next
          ? { key: next.key, answerAtOpen: state.answers[next.key] ?? "" }
          : null,
      };
    }
    case "answerCancelled":
      return state.card
        ? {
            ...state,
            answers: {
              ...state.answers,
              [state.card.key]: state.card.answerAtOpen,
            },
            card: null,
          }
        : state;
    case "answerKeptForEdit":
      return { ...state, card: null };
    case "movedToStep":
      return state.target.mode === "response"
        ? {
            ...state,
            target: { ...state.target, stepId: action.stepId },
            quote: action.quote,
            checked: null,
            suggestion: null,
          }
        : state;
    case "sendStarted":
      return canPost(state) ? { ...state, send: { status: "sending" } } : state;
    case "sendFailed":
      return { ...state, send: { status: "failed", problem: action.problem } };
    case "sent":
      return { ...state, send: { status: "sent" } };
  }
}

const fits = (text: string) =>
  text.trim().length >= 2 && text.trim().length <= MAX_POST_CHARS;

const stepReady = (step: StepDraft) =>
  step.type === "text" ? fits(step.text) : fits(step.reason);

/** A new argument's steps, as the check reads them. */
export function stepTexts(steps: readonly StepDraft[]): string[] {
  return steps.map((step) => (step.type === "text" ? step.text : step.reason));
}

/**
 * Everything Billion's check reads from the draft, so a verdict for other
 * words, another quote, kind or step is never shown as this draft's.
 */
export function draftOf(state: ComposerState): string {
  const stepId = state.target.mode === "response" ? state.target.stepId : null;
  return JSON.stringify([
    state.verb,
    stepId,
    state.quote,
    state.body.trim(),
    stepTexts(state.steps).map((text) => text.trim()),
  ]);
}

/** Shorter drafts aren't sent for a check. */
export const MIN_CHECKED_CHARS = 12;

export function wantsCheck(state: ComposerState): boolean {
  return (
    isCheckedKind(state.verb) && state.body.trim().length >= MIN_CHECKED_CHARS
  );
}

export interface ShownProblem extends FlagProblem {
  key: ProblemKey;
  bodyRange: { start: number; end: number } | null;
  answered: boolean;
  stale: boolean;
}

const answerOk = (answer: string | undefined) =>
  answer !== undefined &&
  flagAnswerSchema.shape.reason.safeParse(answer).success;

export function shownProblems(state: ComposerState): ShownProblem[] {
  const { checked } = state;
  if (!checked) return [];
  const stale = checked.forDraft !== draftOf(state);
  if (stale && !wantsCheck(state)) return [];
  const texts = [state.body, ...stepTexts(state.steps)];
  return checked.problems
    .filter((p) => !stale || texts.some((text) => text.includes(p.words)))
    .map((p) => {
      const key = problemKey(p);
      const start = state.body.indexOf(p.words);
      return {
        ...p,
        key,
        bodyRange: start >= 0 ? { start, end: start + p.words.length } : null,
        answered: answerOk(state.answers[key]),
        stale,
      };
    });
}

export const openProblems = (state: ComposerState) =>
  shownProblems(state).filter((p) => !p.answered);

export function openCard(state: ComposerState) {
  if (!state.card) return null;
  const shown = shownProblems(state);
  const index = shown.findIndex((p) => p.key === state.card?.key);
  const problem = shown[index];
  if (!problem) return null;
  const after = [...shown.slice(index + 1), ...shown.slice(0, index)];
  return {
    problem,
    index,
    total: shown.length,
    answer: state.answers[problem.key] ?? "",
    next: after.find((p) => !p.answered) ?? null,
  };
}

export function shownFailure(state: ComposerState): DebateProblem | null {
  if (state.send.status !== "failed") return null;
  const { problem } = state.send;
  const flagged = problem.kind === "rule" && problem.code === "FLAGGED";
  return flagged && shownProblems(state).length ? null : problem;
}

export function canPost(state: ComposerState): boolean {
  if (
    state.send.status === "sending" ||
    state.send.status === "sent" ||
    !fits(state.body)
  )
    return false;
  if (openProblems(state).length) return false;
  if (state.target.mode === "argument")
    return state.target.debateId !== "" && state.steps.every(stepReady);
  return state.quote !== null && state.quote.end > state.quote.start;
}

/** True once the writer has something they would lose by closing. */
export function hasDraft(state: ComposerState): boolean {
  if (state.send.status === "sent") return false;
  return state.body.trim().length > 0 || state.steps.length > 0;
}

export function respondInput(
  state: ComposerState,
  targetText: string,
  source: SourceQuoteInput | null,
): RespondInput | null {
  const { target, quote, verb } = state;
  if (target.mode === "argument" || verb === "argument" || !quote) return null;
  return {
    targetPostId: target.postId,
    ...(target.mode === "response" && target.stepId
      ? { targetStepId: target.stepId }
      : {}),
    verb,
    quote: quotedWords(targetText, quote),
    body: state.body.trim(),
    ...(source ? { source } : {}),
    ...withCheck(state),
  };
}

export function flagAnswers(state: ComposerState): FlagAnswer[] {
  return shownProblems(state).flatMap((p) => {
    const parsed = flagAnswerSchema.safeParse({
      fallacy: p.fallacy,
      words: p.words,
      reason: state.answers[p.key],
    });
    return parsed.success ? [parsed.data] : [];
  });
}

/** The writer's answers, and the verdict they answer when it is for these exact words. */
const withCheck = (state: ComposerState) => {
  const answers = flagAnswers(state);
  const { checked } = state;
  return {
    ...(answers.length ? { flagAnswers: answers } : {}),
    ...(checked?.seal && checked.forDraft === draftOf(state)
      ? { verdict: { problems: checked.problems, seal: checked.seal } }
      : {}),
  };
};

export function argumentInput(
  state: ComposerState,
  source: SourceQuoteInput | null,
): ArgumentInput | null {
  if (state.target.mode !== "argument") return null;
  return {
    debateId: state.target.debateId,
    side: state.side,
    body: state.body.trim(),
    steps: state.steps.map((step) =>
      step.type === "text"
        ? { type: "text", text: step.text.trim() }
        : {
            type: "debate",
            debateId: step.debateId,
            reason: step.reason.trim(),
          },
    ),
    ...(source ? { source } : {}),
    ...(state.framework ? { framework: state.framework } : {}),
    ...withCheck(state),
  };
}
