/**
 * The daily "find the missing step" puzzle: one a day for everyone, no
 * account, up to three tries. Its questions never appear in a graded sitting,
 * because anyone can try every option.
 */
import type { CheckLanguage, Puzzle } from "./bank";
import { PUZZLES } from "./bank";
import { shuffled } from "./sitting";

export const PUZZLE_TRIES = 3;

/** The puzzle day turns over at midnight in California, where Billion started. */
export const PUZZLE_TIME_ZONE = "America/Los_Angeles";

export function puzzleDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: PUZZLE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Days since 1970-01-01 for a `YYYY-MM-DD` date. */
function dayNumber(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
}

export function puzzleFor(
  date: string,
  puzzles: readonly Puzzle[] = PUZZLES,
): Puzzle {
  const index =
    ((dayNumber(date) % puzzles.length) + puzzles.length) % puzzles.length;
  const puzzle = puzzles[index];
  if (!puzzle) throw new Error("No puzzles in the bank");
  return puzzle;
}

export function publicPuzzle(date: string, language: CheckLanguage) {
  const puzzle = puzzleFor(date);
  return {
    date,
    tries: PUZZLE_TRIES,
    given: puzzle.given[language],
    conclusion: puzzle.conclusion[language],
    options: shuffled(puzzle.options, `${date}:${puzzle.id}`).map((o) => ({
      id: o.id,
      text: o.text[language],
    })),
  };
}

/**
 * A wrong try says only that it's wrong, so the next try still counts. The
 * last try, right or wrong, shows the answer and why.
 */
export function checkPuzzle(
  date: string,
  choiceId: string,
  tryNumber: number,
  language: CheckLanguage,
): { correct: boolean; why?: string; answerId?: string } {
  const puzzle = puzzleFor(date);
  const correct = choiceId === puzzle.answerId;
  if (correct) return { correct, why: puzzle.why[language] };
  if (tryNumber >= PUZZLE_TRIES) {
    return { correct, why: puzzle.why[language], answerId: puzzle.answerId };
  }
  return { correct };
}
