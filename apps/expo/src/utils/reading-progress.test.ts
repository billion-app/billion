import assert from "node:assert/strict";
import test from "node:test";

import { readingProgress } from "./reading-progress";

void test("progress runs from the top to the last screenful", () => {
  assert.equal(readingProgress(0, 3000, 800).progress, 0);
  assert.equal(readingProgress(1100, 3000, 800).progress, 0.5);
  assert.equal(readingProgress(2200, 3000, 800).progress, 1);
});

void test("pulling past either end stays within the line", () => {
  assert.equal(readingProgress(-90, 3000, 800).progress, 0);
  assert.equal(readingProgress(2400, 3000, 800).progress, 1);
});

void test("the line waits for a long page and for the reader to move", () => {
  assert.equal(readingProgress(60, 3000, 800).shown, false);
  assert.equal(readingProgress(400, 3000, 800).shown, true);
  assert.equal(readingProgress(400, 1500, 800).shown, false);
  assert.equal(readingProgress(10, 500, 800).progress, 0);
});
