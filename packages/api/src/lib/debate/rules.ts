import type { TRPC_ERROR_CODE_KEY } from "@trpc/server";
import { TRPCError } from "@trpc/server";

import type { PostKind, ResponseVerb } from "@acme/validators";
import {
  ASK_PROOF_DAILY_CAP,
  GATED_KINDS,
  OBLIGATING_KINDS,
} from "@acme/validators";

/**
 * Every rule the server enforces on a write, with the tRPC code a client
 * branches on. The message is the stable rule name, never prose.
 */
const DEBATE_ERRORS = {
  CHECK_REQUIRED: "FORBIDDEN",
  ASK_PROOF_CAP: "TOO_MANY_REQUESTS",
  OWN_POST: "FORBIDDEN",
  NOT_YOURS: "FORBIDDEN",
  PROOF_NOT_YOURS: "FORBIDDEN",
  TARGET_REMOVED: "BAD_REQUEST",
  CONCEDED: "BAD_REQUEST",
  QUOTE_MISMATCH: "BAD_REQUEST",
  PRIVATE_INFO: "BAD_REQUEST",
  FLAGGED: "BAD_REQUEST",
  CHECK_CAP: "TOO_MANY_REQUESTS",
  WRONG_ANSWER: "BAD_REQUEST",
  NOT_A_REQUEST: "BAD_REQUEST",
  STEP_MISMATCH: "BAD_REQUEST",
  PART_MISSING: "BAD_REQUEST",
  NOT_FOUND: "NOT_FOUND",
  SCREENSHOT_NOT_FOUND: "NOT_FOUND",
  SCREENSHOT_INVALID: "BAD_REQUEST",
  SCREENSHOT_TOO_LARGE: "PAYLOAD_TOO_LARGE",
  SCREENSHOT_CAP: "TOO_MANY_REQUESTS",
} as const satisfies Record<string, TRPC_ERROR_CODE_KEY>;
export type DebateErrorCode = keyof typeof DEBATE_ERRORS;

export function debateError(code: DebateErrorCode): TRPCError {
  return new TRPCError({ code: DEBATE_ERRORS[code], message: code });
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
// Ten digits in the usual groupings, not inside a longer number.
const PHONE =
  /(?<![\d,.$])(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?![\d,])/;
// A house number, a capitalized street name and an unambiguous street word.
// "Court", "Way" and "Place" are left out: "40 Supreme Court" is not an address.
const STREET =
  /(?<!(?:Prop\.?|Proposition|Section|Sec\.|§|No\.)\s?)\b\d{1,6}\s+(?:[NSEW]\.?\s+)?(?:[A-Z][\w'-]*\s+){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive)\b/;

/** True when the text holds a phone number, email address or street address. */
export function hasPrivateInfo(text: string): boolean {
  return EMAIL.test(text) || PHONE.test(text) || STREET.test(text);
}

/** What the server knows about a response before it is written. */
export interface ResponseAttempt {
  verb: ResponseVerb | "proof";
  responderId: string;
  checkPassed: boolean;
  /** Asks for proof this person posted in the last 24 hours. */
  recentAsks: number;
  target: {
    kind: PostKind;
    authorId: string | null;
    removed: boolean;
    /** The post or one of its ancestors was conceded. */
    closed: boolean;
    /** Author of the post the target responds to; null for arguments and official posts. */
    parentAuthorId: string | null;
  };
}

/** The first rule a response breaks, or null when it may be posted. */
export function responseProblem(a: ResponseAttempt): DebateErrorCode | null {
  if (a.target.removed) return "TARGET_REMOVED";
  if (a.target.closed) return "CONCEDED";
  if (GATED_KINDS.has(a.verb) && !a.checkPassed) return "CHECK_REQUIRED";
  if (a.verb === "proof")
    return a.target.kind === "ask_proof" &&
      a.target.parentAuthorId === a.responderId
      ? null
      : "PROOF_NOT_YOURS";
  if (a.target.authorId === a.responderId) return "OWN_POST";
  if (a.verb === "ask_proof" && askProofLeft(a.checkPassed, a.recentAsks) === 0)
    return "ASK_PROOF_CAP";
  return null;
}

/** Asks for proof left today; null once the check is passed. */
export function askProofLeft(
  checkPassed: boolean,
  recentAsks: number,
): number | null {
  return checkPassed ? null : Math.max(0, ASK_PROOF_DAILY_CAP - recentAsks);
}

/** A response its target's author still has to answer. */
export function isOwed(
  request: {
    kind: PostKind;
    resolution: string | null;
    removed: boolean;
    authorId: string | null;
  },
  target: { authorId: string | null; removed: boolean } | undefined,
): target is { authorId: string; removed: false } {
  return (
    OBLIGATING_KINDS.has(request.kind) &&
    request.resolution === null &&
    !request.removed &&
    !!target?.authorId &&
    !target.removed &&
    target.authorId !== request.authorId
  );
}
