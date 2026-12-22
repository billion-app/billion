/**
 * The composer as one state machine.
 *
 * A quoted source lives in the evidence store under `draftKey` (the "Quote a
 * source" sheet is its own route), so it is passed in where an input is built
 * rather than copied into this state.
 */
import type {
  ArgumentInput,
  Fallacy,
  FlagReason,
  Framework,
  RespondInput,
  ResponseVerb,
  Side,
  SourceQuoteInput,
} from "@acme/validators";
import {
  flagReasonSchema,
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

/** Billion's flag on one exact draft. */
export interface Flag {
  /** `draftOf` the draft it was given for. */
  forDraft: string;
  fallacy: Fallacy;
  line: string;
}

/** A better step for the draft: advice the writer may close. */
export interface Suggestion {
  moveToStepId: string;
}

export interface Verdict {
  forDraft: string;
  flag: { fallacy: Fallacy; line: string } | null;
  moveToStepId: string | null;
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
  flag: Flag | null;
  /** The writer's answer to the flag; null until they choose to give one. */
  reason: string | null;
  suggestion: Suggestion | null;
  /** Steps the writer was offered and closed; they don't come back for this draft. */
  dismissed: string[];
  send: SendState;
}

export type ComposerAction =
  | { type: "typed"; body: string }
  | { type: "quoted"; quote: QuoteRange }
  | { type: "verbChosen"; verb: ResponseVerb }
  | { type: "sideChosen"; side: Side | null }
  | { type: "frameworkChosen"; framework: Framework | null }
  | { type: "stepAdded"; step: StepDraft }
  | { type: "stepRemoved"; index: number }
  /** Billion's verdict; dropped if the writer has typed since. */
  | { type: "checked"; verdict: Verdict }
  | { type: "suggestionClosed" }
  | { type: "reasonOpened" }
  | { type: "reasonTyped"; reason: string }
  | { type: "reasonClosed" }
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
    flag: null,
    reason: null,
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
    case "quoted":
      return { ...state, quote: action.quote };
    case "verbChosen":
      return state.target.mode === "response" && state.verb !== action.verb
        ? { ...state, verb: action.verb, flag: null, suggestion: null }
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
        flag: verdict.flag
          ? { forDraft: verdict.forDraft, ...verdict.flag }
          : null,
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
    case "reasonOpened":
      return { ...state, reason: state.reason ?? "" };
    case "reasonTyped":
      return { ...state, reason: action.reason, send: editing };
    case "reasonClosed":
      return { ...state, reason: null };
    case "movedToStep":
      return state.target.mode === "response"
        ? {
            ...state,
            target: { ...state.target, stepId: action.stepId },
            quote: action.quote,
            flag: null,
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

/** The flag on the draft as it stands now; an edit leaves it waiting on a re-check. */
export function currentFlag(state: ComposerState): Flag | null {
  return state.flag?.forDraft === draftOf(state) ? state.flag : null;
}

export function flagReason(state: ComposerState): FlagReason | null {
  const flag = currentFlag(state);
  if (!flag || state.reason === null) return null;
  const parsed = flagReasonSchema.safeParse({
    fallacy: flag.fallacy,
    reason: state.reason,
  });
  return parsed.success ? parsed.data : null;
}

/** Shorter drafts aren't sent for a check. */
export const MIN_CHECKED_CHARS = 12;

export function wantsCheck(state: ComposerState): boolean {
  return (
    isCheckedKind(state.verb) && state.body.trim().length >= MIN_CHECKED_CHARS
  );
}

/**
 * The flag to show: the current one, or an edited draft's old flag, dimmed
 * until the re-check answers. Words too short to check have nothing to wait for.
 */
export function shownFlag(state: ComposerState): Flag | null {
  if (currentFlag(state)) return state.flag;
  return state.flag && wantsCheck(state) ? state.flag : null;
}

/** A refused flagged draft shows its flag card instead of a second message. */
export function shownFailure(state: ComposerState): DebateProblem | null {
  if (state.send.status !== "failed") return null;
  const { problem } = state.send;
  const flagged = problem.kind === "rule" && problem.code === "FLAGGED";
  return flagged && state.flag ? null : problem;
}

export function canPost(state: ComposerState): boolean {
  if (
    state.send.status === "sending" ||
    state.send.status === "sent" ||
    !fits(state.body)
  )
    return false;
  if (currentFlag(state) && !flagReason(state)) return false;
  if (state.target.mode === "argument") return state.steps.every(stepReady);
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
    ...withReason(state),
  };
}

const withReason = (state: ComposerState) => {
  const reason = flagReason(state);
  return reason ? { flagReason: reason } : {};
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
    ...withReason(state),
  };
}
