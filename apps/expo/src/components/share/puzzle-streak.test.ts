import assert from "node:assert/strict";
import test from "node:test";

import {
  puzzleNumber,
  puzzlePlayFromServer,
  puzzleStreak,
  restorePuzzleDays,
  shiftDate,
} from "@acme/validators";

void test("the streak counts solved days in a row up to today", () => {
  const days = { "2026-12-07": 1, "2026-12-08": 2, "2026-12-09": 3 };
  assert.deepEqual(puzzleStreak(days, "2026-12-09"), { current: 3, best: 3 });
});

void test("an unplayed today keeps yesterday's streak alive", () => {
  const days = { "2026-12-07": 1, "2026-12-08": 2 };
  assert.deepEqual(puzzleStreak(days, "2026-12-09"), { current: 2, best: 2 });
  assert.deepEqual(puzzleStreak(days, "2026-12-10"), { current: 0, best: 2 });
});

void test("a missed or skipped day breaks the streak but keeps the best", () => {
  const days = {
    "2026-12-01": 1,
    "2026-12-02": 1,
    "2026-12-03": 1,
    "2026-12-04": 0,
    "2026-12-05": 2,
  };
  assert.deepEqual(puzzleStreak(days, "2026-12-05"), { current: 1, best: 3 });
  assert.deepEqual(puzzleStreak({}, "2026-12-05"), { current: 0, best: 0 });
});

void test("streaks cross a month and a year end", () => {
  const days = { "2026-12-31": 1, "2027-01-01": 1 };
  assert.equal(shiftDate("2026-12-31", 1), "2027-01-01");
  assert.deepEqual(puzzleStreak(days, "2027-01-01"), { current: 2, best: 2 });
});

void test("puzzle numbers count from the first day", () => {
  assert.equal(puzzleNumber("2026-12-09"), 1);
  assert.equal(puzzleNumber("2027-01-08"), 31);
});

void test("saved days drop anything that isn't a date with tries", () => {
  assert.deepEqual(
    restorePuzzleDays({ "2026-12-09": 2, today: 1, "2026-12-08": "x" }),
    { "2026-12-09": 2 },
  );
  assert.deepEqual(restorePuzzleDays(null), {});
});

void test("a day the server recorded reopens where it stood", () => {
  assert.deepEqual(puzzlePlayFromServer({ wrong: ["a"], result: null }), {
    phase: "choosing",
    wrong: ["a"],
    picked: null,
  });
  const solved = puzzlePlayFromServer({
    wrong: ["a"],
    result: { correct: true, answerId: "b", why: "Because." },
  });
  assert.equal(solved.phase, "solved");
});
