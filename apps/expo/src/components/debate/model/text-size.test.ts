import assert from "node:assert/strict";
import test from "node:test";

import { isAccessibilitySize, listQuoteLines } from "./text-size";

void test("standard sizes keep four lines in the list", () => {
  for (const scale of [0.82, 1, 1.12, 1.35])
    assert.equal(listQuoteLines(scale), 4);
});

void test("accessibility sizes clamp the list tighter as text grows", () => {
  assert.equal(listQuoteLines(1.4), 3);
  assert.equal(listQuoteLines(1.65), 2);
  assert.equal(listQuoteLines(3.1), 2);
});

void test("only sizes above iOS's largest standard size count as accessibility sizes", () => {
  assert.equal(isAccessibilitySize(1.35), false);
  assert.equal(isAccessibilitySize(1.4), true);
});
