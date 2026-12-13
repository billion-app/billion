import assert from "node:assert/strict";
import test from "node:test";

import {
  rangeOfWords,
  wholeQuote,
  wordsInRange,
  wordTokens,
} from "./quote-words";

const text = "“The tax, as written, will cost California $25 billion.”";
const tokens = wordTokens(text);
const quote = (from: number, to: number) => {
  const range = rangeOfWords(text, tokens, from, to);
  return text.slice(range.start, range.end);
};

void test("a selection is whole words, without the marks around them", () => {
  assert.equal(quote(0, 1), "The tax");
  assert.equal(quote(2, 3), "as written");
  assert.equal(quote(5, 8), "cost California $25 billion.");
});

void test("picking the words in either order gives the same quote", () => {
  assert.equal(quote(3, 2), quote(2, 3));
});

void test("a range reads back as the words it covers", () => {
  const range = rangeOfWords(text, tokens, 2, 6);
  assert.deepEqual(wordsInRange(tokens, range), { from: 2, to: 6 });
  assert.equal(wordsInRange(tokens, { start: 0, end: 0 }), null);
});

void test("the default quote is the whole claim, word for word", () => {
  const range = wholeQuote(text);
  assert.equal(text.slice(range.start, range.end), text);
  assert.deepEqual(wordsInRange(tokens, range), {
    from: 0,
    to: tokens.length - 1,
  });
});
