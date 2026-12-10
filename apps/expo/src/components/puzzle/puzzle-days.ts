/**
 * The days a signed-out device has finished, kept on the device so its streak
 * survives restarts. Signed-in people get the same numbers from the server.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { PuzzleDays, PuzzlePlay } from "@acme/validators";
import { restorePuzzleDays, restorePuzzlePlay } from "@acme/validators";

const KEY = "billion.puzzle.days";

export async function loadPuzzleDays(): Promise<PuzzleDays> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? restorePuzzleDays(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

/** Notes how a day ended: tries used when solved, 0 when it wasn't. */
export async function recordPuzzleDay(
  date: string,
  tries: number,
): Promise<PuzzleDays> {
  const days = { ...(await loadPuzzleDays()), [date]: tries };
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(days));
  } catch {
    // The streak just isn't remembered.
  }
  return days;
}

/** What this device has saved for `date`: the day's play, and every finished day. */
export async function loadLocalPuzzle(date: string): Promise<{
  play: PuzzlePlay | null;
  days: PuzzleDays;
}> {
  const [raw, days] = await Promise.all([
    AsyncStorage.getItem(`billion.puzzle.${date}`).catch(() => null),
    loadPuzzleDays(),
  ]);
  try {
    return { play: raw ? restorePuzzlePlay(JSON.parse(raw)) : null, days };
  } catch {
    return { play: null, days };
  }
}
