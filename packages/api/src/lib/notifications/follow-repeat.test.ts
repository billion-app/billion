import assert from "node:assert/strict";
import test from "node:test";

import { repeatsLastFollowAlert } from "./deliver";

const now = new Date("2026-12-21T12:00:00Z");
const day = 86_400_000;
const body = "S.Res. 1011 — Passed Senate.";

void test("the same status line inside seven days is a repeat", () => {
  assert.ok(
    repeatsLastFollowAlert(body, new Date(now.getTime() - day), body, now),
  );
});

void test("a different status line is a new alert", () => {
  assert.ok(
    !repeatsLastFollowAlert(
      "S.Res. 1011 — Introduced.",
      new Date(now.getTime() - day),
      body,
      now,
    ),
  );
});

void test("the same line after seven days is a new alert", () => {
  assert.ok(
    !repeatsLastFollowAlert(body, new Date(now.getTime() - 7 * day), body, now),
  );
});

void test("no earlier alert is never a repeat", () => {
  assert.ok(!repeatsLastFollowAlert(null, null, body, now));
});
