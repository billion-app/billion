import assert from "node:assert/strict";
import test from "node:test";

import { checkableQuote, quoteFoundIn } from "./quote-match";

const page = `
  <same text a browser shows>
  The measure would impose a one-time tax of 5 percent on the net worth of
  California residents worth more than $1 billion. The Legislative Analyst’s
  Office estimates it would raise “tens of billions of dollars” over five
  years — though some of the wealthiest residents could move before it takes
  effect.

  Supporters say the money would pay for health care and firefighters.
  Opponents say well-off people already pay most of the state's income tax.
`;

void test("pasted words match exactly after normalising what copying changes", () => {
  const found = (quote: string) => quoteFoundIn(page, quote, "exact");
  assert.ok(found("would impose a one-time tax of 5 percent"));
  assert.ok(
    found("impose a one-time   tax\nof 5 percent on the net worth"),
    "whitespace and line breaks",
  );
  assert.ok(found("THE MEASURE WOULD IMPOSE"), "letter case");
  assert.ok(
    found(
      `The Legislative Analyst's Office estimates it would raise "tens of billions of dollars"`,
    ),
    "straight quote marks against curly ones",
  );
  assert.ok(
    found("over five years - though some of the wealthiest"),
    "a hyphen against an em dash",
  );
  assert.ok(
    found("Opponents say well–off people already pay"),
    "an en dash against a hyphen",
  );
  assert.ok(
    found(
      "The measure would impose … on the net worth of California residents",
    ),
    "an ellipsis for left-out words",
  );
});

void test("pasted words that differ in wording are not found", () => {
  const found = (quote: string) => quoteFoundIn(page, quote, "exact");
  assert.equal(found("would impose a one-time tax of 6 percent"), false);
  assert.equal(found("would impose a one time tax of 5 per cent"), false);
  assert.equal(
    found("on the net worth of California residents … would impose"),
    false,
    "parts out of order",
  );
  assert.equal(found("Opponents say the measure is unconstitutional."), false);
});

void test("a quote stitched from short or many parts can't be checked", () => {
  assert.ok(checkableQuote("would impose a one-time tax of 5 percent"));
  assert.ok(checkableQuote("5 percent"), "a short quote with nothing left out");
  assert.ok(
    checkableQuote(
      "The measure would impose … on the net worth of California residents",
    ),
  );
  assert.equal(
    checkableQuote("The measure … tax … billion"),
    false,
    "parts too short",
  );
  assert.equal(
    checkableQuote("The measure would impose a one-time tax ... 5 percent"),
    false,
    "one part under four words",
  );
  assert.equal(
    checkableQuote(
      "The measure would impose … on the net worth of … residents worth more than … tens of billions of dollars",
    ),
    false,
    "more than three parts",
  );
});

void test("words read from a screenshot tolerate a few OCR misreads", () => {
  const found = (quote: string) => quoteFoundIn(page, quote, "ocr");
  assert.ok(
    found(
      "The rneasure would impose a one-tirne tax of 5 percent on the net worth",
    ),
    "rn read for m",
  );
  assert.ok(
    found(
      "Supporters say the money wou1d pay for hea1th care and firefighters",
    ),
    "1 read for l",
  );
  assert.ok(
    found(
      "raise tens of billions of dollars over five years though some of the wealth- iest residents could move",
    ),
    "a hyphen left where a line broke, and dropped punctuation",
  );
  assert.ok(
    found(
      "Opponents say well off people already pay most of the states income tax",
    ),
    "a dropped apostrophe",
  );
  assert.ok(
    found(
      "Supporters say the money would pay for health care and firefightcrs.",
    ),
    "a misread letter in a long word",
  );
});

void test("a different sentence on the same subject is not an OCR match", () => {
  const found = (quote: string) => quoteFoundIn(page, quote, "ocr");
  assert.equal(
    found("Supporters say the money would pay for schools and roads."),
    false,
  );
  assert.equal(
    found("The measure would impose a yearly tax of 2 percent on wealth."),
    false,
  );
  assert.equal(
    found("Opponents say the wealthiest residents already left California."),
    false,
  );
  assert.equal(
    found(
      "Opponents say well off people already pay most of the states sales tax",
    ),
    false,
    "one word swapped for another",
  );
  assert.equal(
    found(
      "The measure would impose a one-time tax of 6 percent on the net worth",
    ),
    false,
    "a changed number",
  );
  assert.equal(
    found(
      "Supporters say the money would not pay for health care and firefighters",
    ),
    false,
    "a word added",
  );
  assert.equal(
    found("raise tens of millions of dollars over five years"),
    false,
    "one letter that makes a different word",
  );
});

void test("real Apple Vision output from a phone screenshot", () => {
  const source =
    "A study by Stanford University economists found the tax will cost California $25 billion as the tax drives companies and wealthy residents out-of-state.";
  // Lines exactly as VNRecognizeTextRequest (accurate) read them.
  const read = [
    '"A study by Stanford University',
    "economists found the tax will cost",
    "California $25 billion as the tax drives",
    "companies and wealthy residents out-",
  ].join(" ");
  assert.ok(quoteFoundIn(source, read, "ocr"));
  assert.equal(quoteFoundIn(source, read.replace("$25", "$35"), "ocr"), false);
});

void test("OCR matching stays fast on a long page", () => {
  const filler = "Lorem ipsum dolor sit amet, consectetur adipiscing elit. ";
  const long = filler.repeat(20_000) + page + filler.repeat(20_000);
  const started = performance.now();
  assert.ok(
    quoteFoundIn(
      long,
      "Supporters say the rnoney would pay for health care",
      "ocr",
    ),
  );
  assert.equal(
    quoteFoundIn(
      long,
      "Lorem ipsum dolor sit amet, consectetur elit adipiscing sed do",
      "ocr",
    ),
    false,
  );
  assert.ok(performance.now() - started < 2000);
});
