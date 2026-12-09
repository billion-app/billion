/**
 * What went wrong with a debate request, in terms a screen can say. The
 * server's message is a stable rule name (`packages/api/src/lib/debate/rules.ts`);
 * anything else is offline, signed out, or unknown.
 */
import type { AppStringKey } from "~/i18n/app-strings";

export const DEBATE_ERROR_CODES = [
  "CHECK_REQUIRED",
  "ASK_PROOF_CAP",
  "OWN_POST",
  "NOT_YOURS",
  "PROOF_NOT_YOURS",
  "TARGET_REMOVED",
  "QUOTE_MISMATCH",
  "PRIVATE_INFO",
  "WRONG_ANSWER",
  "NOT_A_REQUEST",
  "STEP_MISMATCH",
  "PART_MISSING",
  "NOT_FOUND",
  "SOURCE_MISMATCH",
] as const;
export type DebateErrorCode = (typeof DEBATE_ERROR_CODES)[number];

export type DebateProblem =
  | { kind: "rule"; code: DebateErrorCode }
  | { kind: "offline" }
  | { kind: "signedOut" }
  | { kind: "unknown" };

const isCode = (value: unknown): value is DebateErrorCode =>
  (DEBATE_ERROR_CODES as readonly unknown[]).includes(value);

const NETWORK =
  /network request failed|failed to fetch|fetch failed|network error|timed? ?out|aborted/i;

export function debateProblem(error: unknown): DebateProblem {
  if (!(error instanceof Error)) return { kind: "unknown" };
  if (isCode(error.message)) return { kind: "rule", code: error.message };
  const data = (error as { data?: { code?: unknown } | null }).data;
  if (data?.code === "UNAUTHORIZED") return { kind: "signedOut" };
  if (!data && NETWORK.test(error.message)) return { kind: "offline" };
  return { kind: "unknown" };
}

const RULE_COPY: Record<DebateErrorCode, AppStringKey> = {
  CHECK_REQUIRED: "debate.problem.checkRequired",
  ASK_PROOF_CAP: "debate.problem.askProofCap",
  OWN_POST: "debate.problem.ownPost",
  NOT_YOURS: "debate.problem.notYours",
  PROOF_NOT_YOURS: "debate.problem.proofNotYours",
  TARGET_REMOVED: "debate.problem.targetRemoved",
  QUOTE_MISMATCH: "debate.problem.quoteMismatch",
  PRIVATE_INFO: "debate.problem.privateInfo",
  WRONG_ANSWER: "debate.problem.unknown",
  NOT_A_REQUEST: "debate.problem.unknown",
  STEP_MISMATCH: "debate.problem.stepMismatch",
  PART_MISSING: "debate.problem.partMissing",
  NOT_FOUND: "debate.problem.notFound",
  SOURCE_MISMATCH: "debate.problem.sourceMismatch",
};

export function problemCopy(problem: DebateProblem): AppStringKey {
  switch (problem.kind) {
    case "rule":
      return RULE_COPY[problem.code];
    case "offline":
      return "debate.problem.offline";
    case "signedOut":
      return "debate.problem.signedOut";
    case "unknown":
      return "debate.problem.unknown";
  }
}
