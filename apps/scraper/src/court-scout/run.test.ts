import assert from "node:assert/strict";
import test from "node:test";

import type { CaseCandidate } from "./candidates.js";
import type { ScoredCase } from "./score.js";
import {
  quietAutomaticWatches,
  rankScored,
  scoutSettings,
  selectWatches,
} from "./run.js";

const scored = (
  caseNumber: string,
  publicInterest: number,
  overrides: Partial<CaseCandidate> = {},
): ScoredCase => ({
  candidate: {
    courtCode: "dcd",
    caseNumber,
    caption: `Case ${caseNumber}`,
    entryTypes: [],
    latestAt: new Date("2026-12-20T00:00:00Z"),
    hasMajorStep: false,
    ...overrides,
  },
  publicInterest,
  reason: "Someone is suing.",
  modelVersion: "fixture",
});

void test("only cases at or over the threshold are watched, best first, up to the day's allowance", () => {
  const entries = [
    scored("a", 74),
    scored("b", 75),
    scored("c", 95),
    scored("d", 80),
    scored("e", 88),
  ];
  const picks = (slots: number) =>
    selectWatches(entries, { minScore: 75, slots }).map(
      (entry) => entry.candidate.caseNumber,
    );
  assert.deepEqual(picks(3), ["c", "e", "d"]);
  assert.deepEqual(picks(10), ["c", "e", "d", "b"]);
  assert.deepEqual(picks(0), []);
});

void test("a tie goes to the case that took a major step, then to the fresher one", () => {
  const ranked = rankScored([
    scored("old", 80, { latestAt: new Date("2026-12-10T00:00:00Z") }),
    scored("fresh", 80),
    scored("major", 80, { hasMajorStep: true }),
  ]);
  assert.deepEqual(
    ranked.map((entry) => entry.candidate.caseNumber),
    ["major", "fresh", "old"],
  );
});

void test("a scout watch goes quiet after 60 days without a stored notice, counted from its creation when it has none", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  const daysAgo = (days: number) => new Date(now.valueOf() - days * 86_400_000);
  const watch = (
    name: string,
    createdDaysAgo: number,
    noticeDaysAgo: number | null,
  ) => ({
    name,
    createdAt: daysAgo(createdDaysAgo),
    lastNoticeAt: noticeDaysAgo === null ? null : daysAgo(noticeDaysAgo),
  });
  assert.deepEqual(
    quietAutomaticWatches(
      [
        watch("stale notice", 200, 61),
        watch("recent notice", 200, 59),
        watch("new, no notice yet", 3, null),
        watch("old, never a notice", 70, null),
      ],
      now,
    ).map((entry) => entry.name),
    ["stale notice", "old, never a notice"],
  );
});

void test("settings fall back to their defaults and reject nonsense", () => {
  assert.deepEqual(scoutSettings({}), { minScore: 60, maxNew: 5 });
  assert.deepEqual(
    scoutSettings({
      COURT_WATCH_SCOUT_MIN_SCORE: " 90 ",
      COURT_WATCH_SCOUT_MAX_NEW: "2",
    }),
    { minScore: 90, maxNew: 2 },
  );
  assert.throws(
    () => scoutSettings({ COURT_WATCH_SCOUT_MIN_SCORE: "101" }),
    /COURT_WATCH_SCOUT_MIN_SCORE/,
  );
  assert.throws(
    () => scoutSettings({ COURT_WATCH_SCOUT_MAX_NEW: "0" }),
    /COURT_WATCH_SCOUT_MAX_NEW/,
  );
});
