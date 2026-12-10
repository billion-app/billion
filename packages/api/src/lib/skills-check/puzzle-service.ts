/**
 * A signed-in person's daily puzzle, kept on the server. The tries they have
 * spent are stored here, so reopening the app, switching device or sending
 * the request twice can't buy another try. Signed-out play stays on the
 * device and uses the stateless `checkPuzzle`.
 */
import type { db } from "@acme/db/client";
import type { PuzzleDays, PuzzleStreak } from "@acme/validators";
import { eq, sql } from "@acme/db";
import { PuzzlePlay } from "@acme/db/schema";
import { puzzleStreak } from "@acme/validators";

import type { CheckLanguage } from "./bank";
import type { PuzzleCheck } from "./puzzle";
import { checkPuzzle, finishedCheck, PUZZLE_TRIES, puzzleFor } from "./puzzle";

type Database = typeof db;
type Row = typeof PuzzlePlay.$inferSelect;

export interface MyPuzzle {
  /** What has been spent today: wrong picks, and how the day ended if it has. */
  wrong: string[];
  result: PuzzleCheck | null;
  streak: PuzzleStreak;
}

async function streakFor(
  database: Pick<Database, "select">,
  userId: string,
  today: string,
): Promise<PuzzleStreak> {
  const rows = await database
    .select({
      date: PuzzlePlay.date,
      wrong: PuzzlePlay.wrong,
      solved: PuzzlePlay.solved,
    })
    .from(PuzzlePlay)
    .where(eq(PuzzlePlay.userId, userId));
  const days: Record<string, number> = {};
  for (const row of rows)
    if (row.solved !== null)
      days[row.date] = row.solved ? row.wrong.length + 1 : 0;
  return puzzleStreak(days, today);
}

function resultOf(row: Row, language: CheckLanguage): PuzzleCheck | null {
  return row.solved === null
    ? null
    : finishedCheck(row.date, row.solved, language);
}

export async function myPuzzle(
  database: Database,
  userId: string,
  today: string,
  language: CheckLanguage,
): Promise<MyPuzzle> {
  const [row] = await database
    .select()
    .from(PuzzlePlay)
    .where(
      sql`${PuzzlePlay.userId} = ${userId} and ${PuzzlePlay.date} = ${today}`,
    );
  return {
    wrong: row?.wrong ?? [],
    result: row ? resultOf(row, language) : null,
    streak: await streakFor(database, userId, today),
  };
}

/**
 * Spends one try on today's puzzle. The server counts the tries; the caller
 * only says which step it picked. A finished day, or a step already ruled
 * out, spends nothing and answers with where the day stands.
 */
export async function checkMyPuzzle(
  database: Database,
  userId: string,
  today: string,
  choiceId: string,
  language: CheckLanguage,
): Promise<PuzzleCheck & { streak: PuzzleStreak }> {
  const check = await database.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`puzzle:${userId}`}))`,
    );
    const existing = (
      await tx
        .select()
        .from(PuzzlePlay)
        .where(
          sql`${PuzzlePlay.userId} = ${userId} and ${PuzzlePlay.date} = ${today}`,
        )
    )[0];
    if (existing?.solved != null || existing?.wrong.includes(choiceId)) {
      return existing.solved === null
        ? { correct: false }
        : finishedCheck(today, existing.solved, language);
    }

    const wrong = existing?.wrong ?? [];
    const check = checkPuzzle(today, choiceId, wrong.length + 1, language);
    const nextWrong = check.correct ? wrong : [...wrong, choiceId];
    const solved = check.correct
      ? true
      : nextWrong.length >= PUZZLE_TRIES
        ? false
        : null;
    const values = {
      userId,
      date: today,
      puzzleId: puzzleFor(today).id,
      wrong: nextWrong,
      solved,
      finishedAt: solved === null ? null : new Date(),
    };
    await tx
      .insert(PuzzlePlay)
      .values(values)
      .onConflictDoUpdate({
        target: [PuzzlePlay.userId, PuzzlePlay.date],
        set: {
          wrong: values.wrong,
          solved: values.solved,
          finishedAt: values.finishedAt,
        },
      });
    return check;
  });
  return { ...check, streak: await streakFor(database, userId, today) };
}
