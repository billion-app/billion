/**
 * The composer as one state machine: what it answers, what it does to it,
 * which words it quotes, Billion's suggestion and whether it is sending.
 *
 * A quoted source lives in the evidence store under `draftKey` (the "Quote a
 * source" sheet is its own route), so it is passed in where an input is built
 * rather than copied into this state.
 */
import type {
  ArgumentInput,
  Framework,
  RespondInput,
  ResponseVerb,
  Side,
  SourceQuoteInput,
} from "@acme/validators";
import { MAX_POST_CHARS, MAX_STEPS } from "@acme/validators";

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

export interface Suggestion {
  message: string;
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
  suggestion: Suggestion | null;
  /** Messages the writer closed; they don't come back for this draft. */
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
  /** A suggestion for `forBody`; dropped if the writer has typed since. */
  | { type: "suggested"; forBody: string; suggestion: Suggestion | null }
  | { type: "suggestionClosed" }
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
        ? { ...state, verb: action.verb, suggestion: null }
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
    case "suggested":
      if (action.forBody !== state.body) return state;
      if (
        action.suggestion &&
        state.dismissed.includes(action.suggestion.message)
      )
        return state;
      return { ...state, suggestion: action.suggestion };
    case "suggestionClosed":
      return state.suggestion
        ? {
            ...state,
            suggestion: null,
            dismissed: [...state.dismissed, state.suggestion.message],
          }
        : state;
    case "movedToStep":
      return state.target.mode === "response"
        ? {
            ...state,
            target: { ...state.target, stepId: action.stepId },
            quote: action.quote,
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

export function canPost(state: ComposerState): boolean {
  if (
    state.send.status === "sending" ||
    state.send.status === "sent" ||
    !fits(state.body)
  )
    return false;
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
  };
}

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
  };
}
