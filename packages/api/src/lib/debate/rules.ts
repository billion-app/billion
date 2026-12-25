import type { TRPC_ERROR_CODE_KEY } from "@trpc/server";
import { TRPCError } from "@trpc/server";

import type { PostKind, ResponseVerb } from "@acme/validators";
import {
  ASK_PROOF_DAILY_CAP,
  GATED_KINDS,
  OBLIGATING_KINDS,
} from "@acme/validators";

import { plainTyping } from "./typing";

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
  ABUSIVE: "BAD_REQUEST",
  TOO_MANY_LINKS: "BAD_REQUEST",
  REPEATED: "BAD_REQUEST",
  POST_LIMIT: "TOO_MANY_REQUESTS",
  REPORT_LIMIT: "TOO_MANY_REQUESTS",
  NOT_MODERATOR: "FORBIDDEN",
  NOT_REPORTABLE: "BAD_REQUEST",
  SUSPENDED: "FORBIDDEN",
} as const satisfies Record<string, TRPC_ERROR_CODE_KEY>;
export type DebateErrorCode = keyof typeof DEBATE_ERRORS;

export function debateError(code: DebateErrorCode): TRPCError {
  return new TRPCError({ code: DEBATE_ERRORS[code], message: code });
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
// Ten digits in the usual groupings, not inside a longer number. A comma ends
// a phone number unless more digits follow it, as in 1,234,567,890.
const PHONE =
  /(?<![\d,.$])(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\d|,\d)/;
// A house number, a capitalized street name and an unambiguous street word.
// "Court", "Way" and "Place" are left out: "40 Supreme Court" is not an address.
const STREET =
  /(?<!(?:Prop\.?|Proposition|Section|Sec\.|§|No\.)\s?)\b\d{1,6}\s+(?:[NSEW]\.?\s+)?(?:[A-Z][\w'-]*\s+){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive)\b/;

/** True when the text holds a phone number, email address or street address. */
export function hasPrivateInfo(typed: string): boolean {
  const text = plainTyping(typed);
  return EMAIL.test(text) || PHONE.test(text) || STREET.test(text);
}

/**
 * How much one person may write. Arguments are the scarce, considered thing;
 * replies come in quick back-and-forth, so they get more room. The hour cap
 * stops a burst; the day cap stops a slow flood. Official posts never count.
 */
export const WRITE_LIMITS = {
  argument: { hour: 5, day: 20 },
  response: { hour: 30, day: 150 },
  report: { hour: 20, day: 50 },
} as const;
export type WriteKind = keyof typeof WRITE_LIMITS;

/** True when one more write would pass a cap, given what was written. */
export function overLimit(
  kind: WriteKind,
  used: { hour: number; day: number },
): boolean {
  const cap = WRITE_LIMITS[kind];
  return used.hour >= cap.hour || used.day >= cap.day;
}

/** Distinct people whose reports hold a post out of view until a moderator looks. */
export const HOLD_AFTER_REPORTS = 3;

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
