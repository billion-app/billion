export type DisputeState =
  | { kind: "unanswered"; count: number }
  | { kind: "contested" }
  | { kind: "one side so far" }
  | { kind: "neither side argued yet" }
  | { kind: "no arguments yet" };

/**
 * Where a disputed question's debate stands, from its arguments' leans and how
 * many of them nobody has answered. It never says which side leads.
 */
export function disputeState(
  stances: readonly ("for" | "against" | "mixed")[],
  unanswered: number,
): DisputeState {
  if (unanswered) return { kind: "unanswered", count: unanswered };
  if (!stances.length) return { kind: "no arguments yet" };
  const sides = new Set(stances);
  if (sides.has("for") && sides.has("against")) return { kind: "contested" };
  if (sides.has("for") || sides.has("against"))
    return { kind: "one side so far" };
  return { kind: "neither side argued yet" };
}

export const DISPUTE_STATE_LABEL = {
  contested: "Contested",
  "one side so far": "One side so far",
  "neither side argued yet": "Neither side argued yet",
  "no arguments yet": "No arguments yet",
} as const;
