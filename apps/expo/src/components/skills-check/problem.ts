/**
 * What went wrong with a skills check request, from the error tRPC hands
 * back. The server sends its reasons as codes (`SKILLS_CHECK_ERRORS` in the
 * API); a request that never reached the server has no code at all.
 */
import type { AppStringKey } from "~/i18n/app-strings";

export const CHECK_ERROR_CODES = [
  "grading_unavailable",
  "grading_limit",
  "retry_limit",
  "all_skills_passed",
  "attempt_finished",
  "questions_unanswered",
] as const;
export type CheckErrorCode = (typeof CHECK_ERROR_CODES)[number];

export type Problem = CheckErrorCode | "offline" | "unreachable" | "unknown";

/** Problems the flow recovers from by moving on, so the person never sees them. */
export type HandledProblem =
  | "all_skills_passed"
  | "attempt_finished"
  | "questions_unanswered";

/** Problems the person is told about. */
export type ShownProblem = Exclude<Problem, HandledProblem>;

export function problemOf(error: unknown, offline: boolean): Problem {
  if (offline) return "offline";
  if (typeof error !== "object" || error === null) return "unknown";
  const { message, data } = error as { message?: unknown; data?: unknown };
  // tRPC fills `data` only from a server response; without it the request
  // never got an answer, though the phone is online.
  if (data === undefined || data === null) return "unreachable";
  return (CHECK_ERROR_CODES as readonly unknown[]).includes(message)
    ? (message as CheckErrorCode)
    : "unknown";
}

export function isShown(problem: Problem): problem is ShownProblem {
  return (
    problem !== "all_skills_passed" &&
    problem !== "attempt_finished" &&
    problem !== "questions_unanswered"
  );
}

export const PROBLEM_COPY: Record<ShownProblem, AppStringKey> = {
  offline: "skillsCheck.problem.offline",
  unreachable: "skillsCheck.problem.unreachable",
  grading_unavailable: "skillsCheck.problem.gradingUnavailable",
  grading_limit: "skillsCheck.problem.gradingLimit",
  retry_limit: "skillsCheck.problem.retryLimit",
  unknown: "skillsCheck.problem.unknown",
};

/** Whether trying again now could work. Grading limits reset only with time. */
export const PROBLEM_RETRYABLE: Record<ShownProblem, boolean> = {
  offline: true,
  unreachable: true,
  grading_unavailable: true,
  grading_limit: false,
  retry_limit: false,
  unknown: true,
};
