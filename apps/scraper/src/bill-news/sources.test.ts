import assert from "node:assert/strict";
import test from "node:test";

import { createGate, latestRegularSession, stateRecordsIn } from "./sources.js";

void test("the latest regular session wins over a later special session", () => {
  assert.equal(
    latestRegularSession([
      {
        identifier: "2023",
        classification: "primary",
        start_date: "2023-01-25",
      },
      {
        identifier: "2025",
        classification: "primary",
        start_date: "2025-01-15",
      },
      {
        identifier: "2025E1",
        classification: "special",
        start_date: "2025-09-02",
      },
    ])?.identifier,
    "2025",
  );
});

void test("a session that has not begun still leads, since bills are prefiled", () => {
  assert.equal(
    latestRegularSession([
      {
        identifier: "89R",
        classification: "primary",
        start_date: "2025-01-14",
      },
      {
        identifier: "90R",
        classification: "primary",
        start_date: "2027-01-12",
      },
    ])?.identifier,
    "90R",
  );
});

void test("with no regular session the newest dated one is used, and none is undefined", () => {
  assert.equal(
    latestRegularSession([
      { identifier: "A", classification: "special", start_date: "2024-01-01" },
      { identifier: "B", classification: "special", start_date: "2025-01-01" },
      { identifier: "C" },
    ])?.identifier,
    "B",
  );
  assert.equal(latestRegularSession([]), undefined);
});

void test("a state search keeps only bills of the session asked for", () => {
  const records = stateRecordsIn("tx", "90R", [
    { identifier: "HB 1461", title: "Old study", session: "87" },
    { identifier: "HB 271", title: "New bill", session: "90R" },
    { identifier: "not a number", title: "Unusable", session: "90R" },
  ]);
  assert.deepEqual(
    records.map((record) => record.billNumber),
    ["TX HB 271 (90R)"],
  );
});

void test("the gate stops at its budget and after the first failed call", async () => {
  const waits: number[] = [];
  const gate = createGate({
    budget: 2,
    paceMs: 5,
    wait: async (ms) => void waits.push(ms),
  });
  assert.equal(await gate(async () => "a"), "a");
  assert.equal(await gate(async () => "b"), "b");
  await assert.rejects(
    gate(async () => "c"),
    /budget/,
  );
  assert.ok(waits.length >= 1 && waits.every((ms) => ms <= 5));

  const failing = createGate({ budget: 10, paceMs: 0, wait: async () => {} });
  await assert.rejects(
    failing(async () => {
      throw new Error("HTTP 429");
    }),
    /unavailable: HTTP 429/,
  );
  let called = false;
  await assert.rejects(
    failing(async () => {
      called = true;
    }),
    /unavailable/,
  );
  assert.equal(called, false);
});
