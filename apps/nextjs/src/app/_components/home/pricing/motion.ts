/** Scroll arithmetic shared by the pricing page's scenes. */

/** How far `position` is from `start` to `end`, eased at both ends. */
export function span(position: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (position - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

/** Like `span`, but it overshoots a little before settling. */
export function land(position: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (position - start) / (end - start)));
  const back = 1.7;
  return 1 + (back + 1) * (t - 1) ** 3 + back * (t - 1) ** 2;
}

/**
 * A repeatable scatter from 0 to 1, so the server and the browser place the
 * same slip in the same spot.
 */
export function scatter(index: number, salt: number) {
  const value = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * The text in a search box at a scroll position. Each search types itself out
 * between its two positions and stays until the next one starts.
 */
export function typed(
  position: number,
  searches: readonly { text: string; from: number; to: number }[],
) {
  // Searches are listed in order, so the last one begun is the current one.
  const search = searches.filter((entry) => position >= entry.from).pop();
  if (!search) return "";
  const done = Math.min(
    1,
    (position - search.from) / (search.to - search.from),
  );
  return search.text.slice(0, Math.round(done * search.text.length));
}
