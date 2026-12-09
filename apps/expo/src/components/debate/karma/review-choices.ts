/**
 * The review sheet's four ✓/✗ rows (#455 §7.3), and how the "why" sheet
 * reads the challengers' ticks back.
 */
import type { ReviewCheck } from "@acme/validators";
import { REVIEW_CHECKS } from "@acme/validators";

export type ReviewChoice = "tick" | "cross";
/** A row left empty is unanswered; the server needs at least one answer. */
export type ReviewChoices = Partial<Record<ReviewCheck, ReviewChoice>>;

/** Choosing the row's current answer again clears it. */
export function choose(
  choices: ReviewChoices,
  check: ReviewCheck,
  choice: ReviewChoice,
): ReviewChoices {
  const next = { ...choices };
  if (next[check] === choice) delete next[check];
  else next[check] = choice;
  return next;
}

/** The `debate.review` input, or null while every row is still empty. */
export function reviewPayload(postId: string, choices: ReviewChoices) {
  const checks = Object.fromEntries(
    REVIEW_CHECKS.map((check) => {
      const choice = choices[check];
      return [check, choice ? choice === "tick" : null];
    }),
  ) as Record<ReviewCheck, boolean | null>;
  if (Object.values(checks).every((v) => v === null)) return null;
  return { postId, checks };
}

interface ReplyLike {
  kind: string;
  removed: boolean;
  author: { kind: string; isYou?: boolean };
  target: { postId: string };
}

/**
 * True when the viewer has a standing challenge directly on `postId`. Only
 * then do their ticks count publicly, without their name (K3).
 */
export function viewerChallenged(
  replies: readonly ReplyLike[],
  postId: string,
): boolean {
  return replies.some(
    (r) =>
      r.target.postId === postId &&
      r.kind === "challenge" &&
      !r.removed &&
      r.author.kind === "person" &&
      r.author.isYou === true,
  );
}

/** Checks at least one challenger ticked, in the review sheet's order. */
export function tickedChecks(ticks: Record<ReviewCheck, number>) {
  return REVIEW_CHECKS.filter((check) => ticks[check] > 0).map((check) => ({
    check,
    ticks: ticks[check],
  }));
}
