/**
 * What went wrong with a debate request, in terms a screen can say. The
 * server's message is a stable rule name (`packages/api/src/lib/debate/rules.ts`);
 * anything else is offline, signed out, or unknown.
 */
import type { DebateErrorCode } from "@acme/api";

import type { AppStringKey } from "~/i18n/app-strings";

export type DebateProblem =
  | { kind: "rule"; code: DebateErrorCode }
  | { kind: "offline" }
  | { kind: "signedOut" }
  | { kind: "unknown" };

const NETWORK =
  /network request failed|failed to fetch|fetch failed|network error|timed? ?out|aborted/i;

/** Keyed by the server's own codes, so a new rule without copy fails typecheck. */
const RULE_COPY: Record<DebateErrorCode, AppStringKey> = {
  CHECK_REQUIRED: "debate.problem.checkRequired",
  ASK_PROOF_CAP: "debate.problem.askProofCap",
  OWN_POST: "debate.problem.ownPost",
  NOT_YOURS: "debate.problem.notYours",
  PROOF_NOT_YOURS: "debate.problem.proofNotYours",
  TARGET_REMOVED: "debate.problem.targetRemoved",
  CONCEDED: "debate.problem.conceded",
  QUOTE_MISMATCH: "debate.problem.quoteMismatch",
  PRIVATE_INFO: "debate.problem.privateInfo",
  FLAGGED: "debate.problem.flagged",
  CHECK_CAP: "debate.problem.checkCap",
  WRONG_ANSWER: "debate.problem.unknown",
  NOT_A_REQUEST: "debate.problem.unknown",
  STEP_MISMATCH: "debate.problem.stepMismatch",
  PART_MISSING: "debate.problem.partMissing",
  NOT_FOUND: "debate.problem.notFound",
  SCREENSHOT_NOT_FOUND: "quoteSource.uploadFailed",
  SCREENSHOT_INVALID: "quoteSource.uploadFailed",
  SCREENSHOT_TOO_LARGE: "quoteSource.uploadTooLarge",
  SCREENSHOT_CAP: "quoteSource.uploadCap",
  ABUSIVE: "debate.problem.abusive",
  TOO_MANY_LINKS: "debate.problem.tooManyLinks",
  REPEATED: "debate.problem.repeated",
  POST_LIMIT: "debate.problem.postLimit",
  REPORT_LIMIT: "debate.problem.reportLimit",
  NOT_MODERATOR: "debate.problem.notModerator",
  NOT_REPORTABLE: "debate.problem.notReportable",
  SUSPENDED: "debate.problem.suspended",
};

const isCode = (value: unknown): value is DebateErrorCode =>
  typeof value === "string" && Object.hasOwn(RULE_COPY, value);

export function debateProblem(error: unknown): DebateProblem {
  if (!(error instanceof Error)) return { kind: "unknown" };
  if (isCode(error.message)) return { kind: "rule", code: error.message };
  const data = (error as { data?: { code?: unknown } | null }).data;
  if (data?.code === "UNAUTHORIZED") return { kind: "signedOut" };
  if (!data && NETWORK.test(error.message)) return { kind: "offline" };
  return { kind: "unknown" };
}

/**
 * A request that never reached the server reads as "You're offline" only when
 * the phone itself has no network; otherwise Billion is what can't be reached.
 */
export function problemCopy(
  problem: DebateProblem,
  deviceOffline = false,
): AppStringKey {
  switch (problem.kind) {
    case "rule":
      return RULE_COPY[problem.code];
    case "offline":
      return deviceOffline
        ? "debate.problem.offline"
        : "debate.problem.unreachable";
    case "signedOut":
      return "debate.problem.signedOut";
    case "unknown":
      return "debate.problem.unknown";
  }
}

/** Why a screen couldn't load, which decides its words and its button. */
export type LoadFailure =
  | "notFound"
  | "offline"
  | "unreachable"
  | "signedOut"
  | "failed";

export function loadFailure(
  error: unknown,
  deviceOffline: boolean,
): LoadFailure {
  const problem = debateProblem(error);
  if (problem.kind === "rule" && problem.code === "NOT_FOUND")
    return "notFound";
  if (deviceOffline) return "offline";
  if (problem.kind === "offline") return "unreachable";
  if (problem.kind === "signedOut") return "signedOut";
  return "failed";
}

export const LOAD_FAILURE_COPY: Record<LoadFailure, AppStringKey> = {
  notFound: "debate.problem.notFound",
  offline: "debate.problem.offline",
  unreachable: "debate.problem.unreachable",
  signedOut: "debate.problem.signedOut",
  failed: "debate.loadFailed",
};
