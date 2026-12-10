/**
 * Picking the words a response answers. The quote card snaps a selection to
 * whole words, and the server checks the quote is an exact slice of the
 * target's text, so every range here is a slice of that text.
 */
import type { QuotedWords } from "@acme/validators";
import { splitSentences } from "@acme/validators";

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

/**
 * The range from the start of word `from` to the end of word `to`, without
 * the quotation marks or clause punctuation around it: people answer words,
 * not the commas after them.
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

function trimRange(text: string, range: QuoteRange): QuoteRange {
  let { start, end } = range;
  while (start < end && OPENERS.has(text.charAt(start))) start++;
  while (end > start && CLOSERS.has(text.charAt(end - 1))) end--;
  return end > start ? { start, end } : range;
}

/** Which words a range covers, as token indexes. */
export function wordsInRange(
  tokens: readonly WordToken[],
  range: QuoteRange,
): { from: number; to: number } | null {
  const from = tokens.findIndex((t) => t.end > range.start);
  let to = -1;
  tokens.forEach((t, i) => {
    if (t.start < range.end) to = i;
  });
  return from >= 0 && to >= from ? { from, to } : null;
}

/** What a composer selects before the writer moves a handle: the first sentence. */
export function defaultQuote(text: string): QuoteRange {
  const first = splitSentences(text)[0];
  const start = first ? text.indexOf(first) : -1;
  if (!first || start < 0)
    return trimRange(text, { start: 0, end: text.length });
  return trimRange(text, { start, end: start + first.length });
}

export function quotedWords(text: string, range: QuoteRange): QuotedWords {
  return {
    start: range.start,
    end: range.end,
    text: text.slice(range.start, range.end),
  };
}
