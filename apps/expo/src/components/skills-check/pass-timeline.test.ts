import assert from "node:assert/strict";
import test from "node:test";

import {
  DONE_AT,
  DONE_MS,
  OPEN_AT,
  ROW_AT,
  SQUEEZE_AFTER,
  SQUEEZE_MS,
  SUCCESS_AT,
  TITLE_HOLD_MS,
} from "./pass-timeline";

const PASS_CLEAR_MS = 140;
const gaps = (times: readonly number[]) =>
  times.slice(1).map((at, i) => at - (times[i] ?? 0));

void test("the title holds alone before the first row moves", () => {
  assert.ok(Math.min(...ROW_AT) >= TITLE_HOLD_MS);
});

void test("the verbs arrive 300 to 400 ms apart, on uneven gaps", () => {
  const rowGaps = gaps(ROW_AT);
  for (const gap of rowGaps) assert.ok(gap >= 300 && gap <= 400, `${gap}`);
  assert.ok(new Set(rowGaps).size > 1, "gaps are not all equal");
});

void test("each lock squeezes for about 200 ms, then opens on its own beat", () => {
  assert.equal(SQUEEZE_MS, 200);
  OPEN_AT.forEach((at, i) =>
    assert.equal(at, (ROW_AT[i] ?? 0) + SQUEEZE_AFTER + SQUEEZE_MS),
  );
  for (const gap of gaps(OPEN_AT)) assert.ok(gap >= 300, `${gap}`);
});

void test("success follows the last lock, and Done arrives last at about 3 s", () => {
  assert.ok(SUCCESS_AT > (OPEN_AT.at(-1) ?? 0));
  assert.ok(DONE_AT > SUCCESS_AT);
  const doneAt = PASS_CLEAR_MS + DONE_AT;
  assert.ok(doneAt >= 2900 && doneAt <= 3200, `${doneAt} ms`);
  const total = doneAt + DONE_MS;
  assert.ok(total >= 3000 && total <= 3400, `${total} ms in all`);
});
