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
 * The share of a screenshot quote's words that may be misread. A word is
 * misread when it differs from the page's word only by letters OCR is known
 * to confuse ("hea1th", "rneasure", "firefightcrs"), or when OCR split or
 * joined it. Any other difference, even one letter ("millions" for
 * "billions"), is a different word and never matches, nor does a changed
 * number or a word added or dropped. Apple Vision's accurate level gets a
 * few characters in a hundred wrong on a clean screenshot, so one word in
 * five leaves room. `quote-match.test.ts` holds examples of both.
 */
export const OCR_MISREAD_WORD_SHARE = 0.2;

/** "…" or "..." marks words the person left out; each part must appear, in order. */
const ELISION = /…|\.{3}/;

/**
 * Limits on a quote with words left out. Short fragments found in order on a
 * long page can be stitched into a sentence the page never says ("tax …
 * will … double"), so each part must be a real passage and there may be only
 * a few. A quote outside them is stored unchecked, never checked.
 */
export const STITCHED_QUOTE_LIMITS = {
  parts: 3,
  wordsPerPart: 4,
  charsPerPart: 20,
} as const;

function quoteParts(quote: string, mode: MatchMode): string[] {
  return quote
    .split(ELISION)
    .map((part) => normalizeForMatch(part, mode))
    .filter(Boolean);
}

/** False for a quote stitched from too many or too short parts to check. */
export function checkableQuote(quote: string): boolean {
  const parts = quoteParts(quote, "exact");
  if (parts.length <= 1) return true;
  const { parts: most, wordsPerPart, charsPerPart } = STITCHED_QUOTE_LIMITS;
  return (
    parts.length <= most &&
    parts.every(
      (part) =>
        part.length >= charsPerPart && part.split(" ").length >= wordsPerPart,
    )
  );
}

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
  const parts = quoteParts(quote, mode);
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
  const pageWords = normalizeForMatch(page, mode).split(" ");
  let from = 0;
  for (const part of parts) {
    const end = approximateEnd(pageWords, part.split(" "), from);
    if (end === null) return false;
    from = end;
  }
  return true;
}

const NUMBER = /^\d+$/;

/**
 * A word with the letters OCR confuses read as one: rn and m, vv and w;
 * l, 1, i and |; o and 0; c and e; u and v; s and 5. Numbers stay exact.
 */
function fold(word: string): string {
  if (NUMBER.test(word)) return word;
  return word
    .replace(/rn/g, "m")
    .replace(/vv/g, "w")
    .replace(/[1i|]/g, "l")
    .replace(/0/g, "o")
    .replace(/e/g, "c")
    .replace(/v/g, "u")
    .replace(/5/g, "s");
}

/** 0 for the same word, 1 for an OCR misread of it, Infinity for any other word. */
function wordCost(a: string, b: string): number {
  if (a === b) return 0;
  return fold(a) === fold(b) ? 1 : Infinity;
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
    positions.set(fold(word), [...(positions.get(fold(word)) ?? []), i]),
  );
  const votes = new Map<number, number>();
  for (let k = from; k < page.length; k++) {
    for (const i of positions.get(fold(page[k] ?? "")) ?? [])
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
