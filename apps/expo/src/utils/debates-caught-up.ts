/** How long "You're all caught up" stays on the Debates tab after you last took part. */
export const CAUGHT_UP_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Show the caught-up line only to someone who has posted, owes nothing, and
 * took part recently. After a few quiet days the section disappears.
 */
export function showCaughtUp(
  owed: number,
  lastActiveAt: Date | string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (owed > 0 || !lastActiveAt) return false;
  const at = new Date(lastActiveAt).getTime();
  return Number.isFinite(at) && now - at < CAUGHT_UP_DAYS * DAY_MS;
}
