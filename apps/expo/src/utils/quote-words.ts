/**
 * Picking the words a reply answers. A selection snaps to whole words and is
 * always a slice of the target's text, which is what the server checks.
 */

export interface WordToken {
  start: number;
  end: number;
  text: string;
}

export interface QuoteRange {
  start: number;
  end: number;
}

export function wordTokens(text: string): WordToken[] {
  return [...text.matchAll(/\S+/g)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    text: match[0],
  }));
}

const OPENERS = new Set(["“", '"', "‘", "'", "(", "«"]);
const CLOSERS = new Set(["”", '"', "’", "'", ")", "»", ",", ";", ":"]);

function trimRange(text: string, range: QuoteRange): QuoteRange {
  let { start, end } = range;
  while (start < end && OPENERS.has(text.charAt(start))) start++;
  while (end > start && CLOSERS.has(text.charAt(end - 1))) end--;
  return end > start ? { start, end } : range;
}

/**
 * From the start of word `from` to the end of word `to`, without the quote
 * marks or clause punctuation around them: people answer words, not the comma
 * after them.
 */
export function rangeOfWords(
  text: string,
  tokens: readonly WordToken[],
  from: number,
  to: number,
): QuoteRange {
  const first = tokens[Math.min(from, to)];
  const last = tokens[Math.max(from, to)];
  if (!first || !last) return { start: 0, end: 0 };
  return trimRange(text, { start: first.start, end: last.end });
}

/** Which words a range covers, as token indexes. */
export function wordsInRange(
  tokens: readonly WordToken[],
  range: QuoteRange,
): { from: number; to: number } | null {
  const from = tokens.findIndex((token) => token.end > range.start);
  let to = -1;
  tokens.forEach((token, index) => {
    if (token.start < range.end) to = index;
  });
  return from >= 0 && to >= from ? { from, to } : null;
}

/** What a composer quotes before the writer moves a handle: the whole claim. */
export function wholeQuote(text: string): QuoteRange {
  return { start: 0, end: text.length };
}
