/**
 * Whether a quoted passage appears on a page Billion read (owner, Dec 9).
 *
 * Pasted words must appear exactly, after normalising what copying changes
 * without changing meaning: whitespace, letter case, curly or straight quote
 * marks, dashes, ligatures and invisible characters. Words read from a
 * screenshot on the device may also carry OCR misreads, so they are matched
 * word by word with a tolerance for misread letters, never for different
 * words or numbers.
 */

export type MatchMode = "exact" | "ocr";

/**
 * The share of a screenshot quote's words that may be misread. A word counts
 * as misread when at most a quarter of its letters differ ("hea1th",
 * "firefightcrs"), or when OCR split or joined it. Apple Vision's accurate
 * level gets a few characters in a hundred wrong on a clean screenshot, so
 * one word in five leaves room; a word that is a different word, a changed
 * number, or a word added or dropped never matches. Examples of both are in
 * `quote-match.test.ts`.
 */
export const OCR_MISREAD_WORD_SHARE = 0.2;

/** "…" or "..." marks words the person left out; each part must appear, in order. */
const ELISION = /…|\.{3}/;

export function normalizeForMatch(text: string, mode: MatchMode): string {
  const normal = text
    .normalize("NFKC")
    .replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, "")
    // Quote marks are dropped: quoting a passage often adds or trims them.
    .replace(/["“”„‟«»″'‘’‚‛′`]/g, "")
    .replace(/[-‐‑‒–—―−]/g, " ")
    .toLowerCase();
  // OCR misreads punctuation more than letters, and punctuation carries no wording.
  const kept = mode === "ocr" ? normal.replace(/[^\p{L}\p{N}]/gu, " ") : normal;
  return kept.replace(/\s+/g, " ").trim();
}

/** True when every part of `quote` appears in `page`, in order. */
export function quoteFoundIn(
  page: string,
  quote: string,
  mode: MatchMode,
): boolean {
  const parts = quote
    .split(ELISION)
    .map((part) => normalizeForMatch(part, mode))
    .filter(Boolean);
  if (!parts.length) return false;
  if (mode === "exact") {
    const haystack = normalizeForMatch(page, mode);
    let from = 0;
    for (const part of parts) {
      const at = haystack.indexOf(part, from);
      if (at < 0) return false;
      from = at + part.length;
    }
    return true;
  }
  const pageWords = normalizeForMatch(page, mode).split(" ").map(fold);
  let from = 0;
  for (const part of parts) {
    const end = approximateEnd(pageWords, part.split(" ").map(fold), from);
    if (end === null) return false;
    from = end;
  }
  return true;
}

const NUMBER = /^\d+$/;

/** Letters OCR commonly confuses, read the same on both sides. Numbers stay exact. */
function fold(word: string): string {
  if (NUMBER.test(word)) return word;
  return word
    .replace(/rn/g, "m")
    .replace(/vv/g, "w")
    .replace(/1/g, "l")
    .replace(/0/g, "o");
}

/** 0 for the same word, 1 for a misread of it, Infinity for a different word. */
function wordCost(a: string, b: string): number {
  if (a === b) return 0;
  if (NUMBER.test(a) || NUMBER.test(b)) return Infinity;
  if (a.replace(/\D/g, "") !== b.replace(/\D/g, "")) return Infinity;
  const longest = Math.max(a.length, b.length);
  return levenshtein(a, b) <= Math.max(1, Math.floor(longest / 4))
    ? 1
    : Infinity;
}

function levenshtein(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++)
      current[j] = Math.min(
        (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
      );
    previous = current;
  }
  return previous[b.length] ?? 0;
}

/** A lone letter OCR picked up or lost, such as a bullet read as "l". Never a digit. */
function strayCost(word: string): number {
  return word.length === 1 && !NUMBER.test(word) ? 1 : Infinity;
}

const MAX_CANDIDATES = 8;

/**
 * The page word index just past the closest match for `quote` at or after
 * `from`, when its misread words stay within the allowance. Quote words vote
 * for where the quote starts on the page, and only the best-supported places
 * are aligned word by word, so a long page costs one pass over its words.
 */
function approximateEnd(
  page: readonly string[],
  quote: readonly string[],
  from: number,
): number | null {
  const allowed = Math.max(
    1,
    Math.floor(quote.length * OCR_MISREAD_WORD_SHARE),
  );
  const positions = new Map<string, number[]>();
  quote.forEach((word, i) =>
    positions.set(word, [...(positions.get(word) ?? []), i]),
  );
  const votes = new Map<number, number>();
  for (let k = from; k < page.length; k++) {
    for (const i of positions.get(page[k] ?? "") ?? [])
      votes.set(k - i, (votes.get(k - i) ?? 0) + 1);
  }
  const slack = allowed + 2;
  let best: { end: number; cost: number } | null = null;
  for (const [start] of [...votes]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_CANDIDATES)) {
    const windowStart = Math.max(from, start - slack);
    const found = align(
      page.slice(windowStart, start + quote.length + slack),
      quote,
    );
    if (found.cost <= allowed && (!best || found.cost < best.cost))
      best = { end: windowStart + found.end, cost: found.cost };
  }
  return best?.end ?? null;
}

/**
 * Aligns every quote word against a run of window words that may start
 * anywhere in the window. A word may be misread, split in two or joined to
 * its neighbour; a stray single character may appear on either side. No
 * other word may be added or dropped.
 */
function align(window: readonly string[], quote: readonly string[]) {
  const m = quote.length;
  const rows: number[][] = [];
  rows[0] = Array.from({ length: window.length + 1 }, () => 0);
  for (let i = 1; i <= m; i++) {
    const row: number[] = [];
    const q = quote[i - 1] ?? "";
    const stray = strayCost(q);
    for (let j = 0; j <= window.length; j++) {
      const up = rows[i - 1]?.[j] ?? Infinity;
      let cost = up + stray;
      if (j > 0) {
        const w = window[j - 1] ?? "";
        const diagonal = rows[i - 1]?.[j - 1] ?? Infinity;
        cost = Math.min(
          cost,
          diagonal + wordCost(q, w),
          (row[j - 1] ?? Infinity) + strayCost(w),
        );
        if (i > 1) {
          const joined = (quote[i - 2] ?? "") + q;
          cost = Math.min(
            cost,
            (rows[i - 2]?.[j - 1] ?? Infinity) +
              Math.max(1, wordCost(joined, w)),
          );
        }
        if (j > 1) {
          const joined = (window[j - 2] ?? "") + w;
          cost = Math.min(
            cost,
            (rows[i - 1]?.[j - 2] ?? Infinity) +
              Math.max(1, wordCost(q, joined)),
          );
        }
      }
      row[j] = cost;
    }
    rows[i] = row;
  }
  const last = rows[m] ?? [];
  let end = 0;
  for (let j = 1; j < last.length; j++)
    if ((last[j] ?? Infinity) < (last[end] ?? Infinity)) end = j;
  return { end, cost: last[end] ?? Infinity };
}
