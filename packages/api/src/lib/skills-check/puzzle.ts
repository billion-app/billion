/**
 * The daily "find the missing step" puzzle: one a day for everyone, no
 * account, up to two tries, so a day can be missed. Its questions never appear in a graded sitting,
 * because anyone can try every option.
 */
import { puzzleNumber } from "@acme/validators";

import type { CheckLanguage, Puzzle } from "./bank";
import { PUZZLES } from "./puzzles";
import { shuffled } from "./sitting";

export const PUZZLE_TRIES = 2;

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
    number: puzzleNumber(date),
    tries: PUZZLE_TRIES,
    given: puzzle.given[language],
    conclusion: puzzle.conclusion[language],
    options: shuffled(puzzle.options, `${date}:${puzzle.id}`).map((o) => ({
      id: o.id,
      text: o.text[language],
    })),
  };
}

export interface PuzzleCheck {
  correct: boolean;
  why?: string;
  answerId?: string;
  /** Why each step does or doesn't work, once the day is over. */
  notes?: { id: string; text: string }[];
}

/** The reveal that ends a day: why it works, and a note on every option. */
function reveal(
  puzzle: Puzzle,
  date: string,
  language: CheckLanguage,
): Pick<PuzzleCheck, "why" | "notes"> {
  return {
    why: puzzle.why[language],
    notes: shuffled(puzzle.options, `${date}:${puzzle.id}`).map((o) => ({
      id: o.id,
      text: o.feedback[language],
    })),
  };
}

/** What a finished day shows, for a day that is already recorded. */
export function finishedCheck(
  date: string,
  solved: boolean,
  language: CheckLanguage,
): PuzzleCheck {
  const puzzle = puzzleFor(date);
  return {
    correct: solved,
    answerId: puzzle.answerId,
    ...reveal(puzzle, date, language),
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
): PuzzleCheck {
  const puzzle = puzzleFor(date);
  const correct = choiceId === puzzle.answerId;
  if (correct || tryNumber >= PUZZLE_TRIES)
    return finishedCheck(date, correct, language);
  return { correct };
}
