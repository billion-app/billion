import assert from "node:assert/strict";
import test from "node:test";

import {
  DONE_AT,
  DONE_MS,
  OPEN_AT,
  ROW_AT,
  ROW_RISE_MS,
  SETTLE_MS,
  SQUEEZE_MS,
  SUCCESS_AT,
  TITLE_HOLD_MS,
} from "./pass-timeline";

const PASS_CLEAR_MS = 140;

void test("the title holds alone for about 0.8 s before the first row moves", () => {
  assert.equal(TITLE_HOLD_MS, 800);
  assert.ok(Math.min(...ROW_AT) >= TITLE_HOLD_MS);
});

void test("each lock finishes settling before the next row starts", () => {
  OPEN_AT.forEach((open, i) => {
    const next = ROW_AT[i + 1];
    if (next !== undefined)
      assert.ok(next >= open + SETTLE_MS, `${open} then ${next}`);
  });
});

void test("each lock squeezes for long enough to see, after its row has settled", () => {
  assert.equal(SQUEEZE_MS, 220);
  OPEN_AT.forEach((open, i) =>
    assert.ok(open - SQUEEZE_MS > (ROW_AT[i] ?? 0) + ROW_RISE_MS),
  );
});

void test("Done and the success arrive together after the last lock settles, in 3.5 to 4 s", () => {
  assert.ok(SUCCESS_AT >= (OPEN_AT.at(-1) ?? 0) + SETTLE_MS);
  assert.equal(DONE_AT, SUCCESS_AT);
  const total = PASS_CLEAR_MS + DONE_AT + DONE_MS;
  assert.ok(total >= 3500 && total <= 4000, `${total} ms in all`);
});
