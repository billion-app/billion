import assert from "node:assert/strict";
import test from "node:test";

import { CAUGHT_UP_DAYS, showCaughtUp } from "./debates-caught-up";

const now = Date.parse("2026-12-22T12:00:00Z");
const daysAgo = (days: number) => new Date(now - days * 24 * 60 * 60 * 1000);

void test("someone who never posted gets no caught-up line", () => {
  assert.equal(showCaughtUp(0, null, now), false);
});

void test("someone who owes a reply sees their list, not the caught-up line", () => {
  assert.equal(showCaughtUp(2, daysAgo(0), now), false);
});

void test("someone who answered everything recently sees the caught-up line", () => {
  assert.equal(showCaughtUp(0, daysAgo(1), now), true);
  assert.equal(showCaughtUp(0, daysAgo(1).toISOString(), now), true);
});

void test("after several quiet days the section goes away", () => {
  assert.equal(showCaughtUp(0, daysAgo(CAUGHT_UP_DAYS), now), false);
  assert.equal(showCaughtUp(0, daysAgo(CAUGHT_UP_DAYS + 5), now), false);
});
