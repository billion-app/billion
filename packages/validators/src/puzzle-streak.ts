/**
 * The daily puzzle's numbering and streaks. The server derives them from a
 * person's stored days; a signed-out device derives them from its own saved
 * days. Both feed the same function, so the two always agree.
 */

/** The first puzzle day, so day one reads "No. 1". */
export const PUZZLE_EPOCH = "2026-12-09";

/** Tries a solved day took, or 0 for a day that ended unsolved. */
export type PuzzleDays = Readonly<Record<string, number>>;

export interface PuzzleStreak {
  current: number;
  best: number;
}

const DAY_MS = 86_400_000;

function dayNumber(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
}

export function puzzleNumber(date: string): number {
  return dayNumber(date) - dayNumber(PUZZLE_EPOCH) + 1;
}

export function shiftDate(date: string, days: number): string {
  return new Date((dayNumber(date) + days) * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Consecutive solved days. The current streak survives until the end of a day
 * you have not played yet, so it counts back from yesterday when today is
 * still open.
 */
export function puzzleStreak(days: PuzzleDays, today: string): PuzzleStreak {
  const solved = Object.entries(days)
    .filter(([, tries]) => tries > 0)
    .map(([date]) => dayNumber(date))
    .sort((a, b) => a - b);

  let best = 0;
  let run = 0;
  let previous: number | null = null;
  for (const day of solved) {
    run = previous !== null && day === previous + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }

  const have = new Set(solved);
  let cursor = dayNumber(today);
  if (!have.has(cursor)) cursor -= 1;
  let current = 0;
  while (have.has(cursor)) {
    current += 1;
    cursor -= 1;
  }
  return { current, best };
}

/** Saved days, read back from storage; anything that isn't a date to tries is dropped. */
export function restorePuzzleDays(saved: unknown): PuzzleDays {
  if (!saved || typeof saved !== "object") return {};
  const days: Record<string, number> = {};
  for (const [date, tries] of Object.entries(saved)) {
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      typeof tries === "number" &&
      Number.isInteger(tries) &&
      tries >= 0
    )
      days[date] = tries;
  }
  return days;
}
