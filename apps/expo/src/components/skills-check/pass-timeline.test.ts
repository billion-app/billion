import assert from "node:assert/strict";
import test from "node:test";

import { DONE_AT, DONE_MS, OPEN_AT, ROW_AT, SUCCESS_AT } from "./pass-timeline";

const gaps = (times: readonly number[]) =>
  times.slice(1).map((at, i) => at - (times[i] ?? 0));

void test("the verbs arrive on uneven gaps between 120 and 180 ms", () => {
  const rowGaps = gaps(ROW_AT);
  for (const gap of rowGaps) assert.ok(gap >= 120 && gap <= 180, `${gap}`);
  assert.ok(new Set(rowGaps).size > 1, "gaps are not all equal");
});

void test("each lock opens on its own beat, after its row has arrived", () => {
  OPEN_AT.forEach((at, i) => assert.ok(at > (ROW_AT[i] ?? 0) + 200));
  for (const gap of gaps(OPEN_AT)) assert.ok(gap >= 120, `${gap}`);
});

void test("success follows the last lock, and Done arrives last", () => {
  assert.ok(SUCCESS_AT > (OPEN_AT.at(-1) ?? 0));
  assert.ok(DONE_AT >= SUCCESS_AT);
  const total = DONE_AT + DONE_MS;
  assert.ok(total >= 1400 && total <= 1800, `${total} ms in all`);
});
