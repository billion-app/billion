/** What the share sheet was opened to share, read from its route params. */
import type { PuzzleOutcome } from "@acme/validators";

export type ShareRequest =
  | { kind: "debate"; debateId: string }
  /** Your own mind change on this post; the server decides it is yours. */
  | { kind: "mind"; postId: string }
  | {
      kind: "puzzle";
      date: string;
      outcome: PuzzleOutcome;
      /** Consecutive solved days ending with this one, 0 when none. */
      streak: number;
    };

export type ShareParams = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export function shareParams(request: ShareRequest): Record<string, string> {
  switch (request.kind) {
    case "debate":
      return { debateId: request.debateId };
    case "mind":
      return { mindChangeOn: request.postId };
    case "puzzle":
      return {
        puzzleDate: request.date,
        solvedOn: request.outcome.solved ? String(request.outcome.tries) : "0",
        streak: String(request.streak),
      };
  }
}

export function parseShareParams(params: ShareParams): ShareRequest | null {
  const debateId = one(params.debateId);
  if (debateId && UUID.test(debateId)) return { kind: "debate", debateId };
  const postId = one(params.mindChangeOn);
  if (postId && UUID.test(postId)) return { kind: "mind", postId };
  const date = one(params.puzzleDate);
  const solvedOn = Number(one(params.solvedOn));
  const streak = Number(one(params.streak) ?? 0);
  if (
    date &&
    DATE.test(date) &&
    Number.isInteger(solvedOn) &&
    solvedOn >= 0 &&
    Number.isInteger(streak) &&
    streak >= 0
  )
    return {
      kind: "puzzle",
      date,
      outcome:
        solvedOn > 0 ? { solved: true, tries: solvedOn } : { solved: false },
      streak,
    };
  return null;
}
