/**
 * Playing the daily missing-step puzzle, as one state machine the app and the
 * web page both drive. The server grades (`puzzle.check`); this only tracks
 * what the player has tried and how the day ended.
 */

export type PuzzlePlay =
  | { phase: "choosing"; wrong: readonly string[]; picked: string | null }
  | { phase: "checking"; wrong: readonly string[]; picked: string }
  | {
      phase: "solved";
      wrong: readonly string[];
      answerId: string;
      why: string | null;
    }
  | {
      phase: "missed";
      wrong: readonly string[];
      answerId: string | null;
      why: string | null;
    };

export type PuzzleEvent =
  | { type: "pick"; choiceId: string }
  | { type: "submit" }
  | { type: "checked"; correct: boolean; why?: string; answerId?: string }
  /** The check never reached the server; the try is not spent. */
  | { type: "failed" };

export type PuzzleOutcome = { solved: true; tries: number } | { solved: false };

export const PUZZLE_START: PuzzlePlay = {
  phase: "choosing",
  wrong: [],
  picked: null,
};

export function playPuzzle(
  state: PuzzlePlay,
  event: PuzzleEvent,
  tries: number,
): PuzzlePlay {
  switch (event.type) {
    case "pick":
      if (state.phase !== "choosing" || state.wrong.includes(event.choiceId))
        return state;
      return { ...state, picked: event.choiceId };
    case "submit":
      if (state.phase !== "choosing" || state.picked === null) return state;
      return { phase: "checking", wrong: state.wrong, picked: state.picked };
    case "checked": {
      if (state.phase !== "checking") return state;
      const why = event.why ?? null;
      if (event.correct)
        return {
          phase: "solved",
          wrong: state.wrong,
          answerId: state.picked,
          why,
        };
      const wrong = [...state.wrong, state.picked];
      if (wrong.length >= tries || event.answerId !== undefined)
        return {
          phase: "missed",
          wrong,
          answerId: event.answerId ?? null,
          why,
        };
      return { phase: "choosing", wrong, picked: null };
    }
    case "failed":
      if (state.phase !== "checking") return state;
      return { phase: "choosing", wrong: state.wrong, picked: state.picked };
  }
}

/** The try the next submit spends, counting from 1. */
export function puzzleTry(state: PuzzlePlay): number {
  return state.wrong.length + 1;
}

export function puzzleOutcome(state: PuzzlePlay): PuzzleOutcome | null {
  if (state.phase === "solved")
    return { solved: true, tries: state.wrong.length + 1 };
  if (state.phase === "missed") return { solved: false };
  return null;
}

/** One square per try for the result row: solved, wrong, or not used. */
export function outcomeSquares(
  outcome: PuzzleOutcome,
  tries: number,
): ("solved" | "wrong" | "unused")[] {
  const used = outcome.solved ? outcome.tries : tries;
  return Array.from({ length: tries }, (_, index) =>
    index >= used
      ? "unused"
      : outcome.solved && index === used - 1
        ? "solved"
        : "wrong",
  );
}

/**
 * A finished day, as stored on the device so reopening the puzzle shows the
 * result instead of a fresh board. Anything unreadable starts the day over.
 */
export function restorePuzzlePlay(saved: unknown): PuzzlePlay | null {
  if (!saved || typeof saved !== "object") return null;
  const value = saved as Record<string, unknown>;
  const wrong = value.wrong;
  if (
    !Array.isArray(wrong) ||
    !wrong.every((id): id is string => typeof id === "string")
  )
    return null;
  const why = typeof value.why === "string" ? value.why : null;
  if (value.phase === "solved" && typeof value.answerId === "string")
    return { phase: "solved", wrong, answerId: value.answerId, why };
  if (value.phase === "missed")
    return {
      phase: "missed",
      wrong,
      answerId: typeof value.answerId === "string" ? value.answerId : null,
      why,
    };
  return null;
}
