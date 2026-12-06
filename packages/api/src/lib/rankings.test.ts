import assert from "node:assert/strict";
import test from "node:test";

import {
  isRankingSlug,
  RANKING_SLUGS,
  rankingCutoff,
  RANKINGS,
} from "./rankings";

void test("every ranking states that its scores are model estimates", () => {
  for (const slug of RANKING_SLUGS) {
    assert.equal(RANKINGS[slug].slug, slug);
    assert.match(RANKINGS[slug].method, /editorial estimates/);
  }
});

void test("the window in the method text matches the window that is queried", () => {
  for (const slug of RANKING_SLUGS) {
    const { method, windowDays } = RANKINGS[slug];
    assert.ok(method.includes(`last ${windowDays} days`), slug);
  }
});

void test("rankingCutoff reaches back the whole window", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  assert.equal(
    rankingCutoff(RANKINGS.moving, now).toISOString(),
    "2026-12-01T12:00:00.000Z",
  );
});

void test("isRankingSlug rejects inherited and unknown keys", () => {
  assert.equal(isRankingSlug("debated"), true);
  assert.equal(isRankingSlug("toString"), false);
  assert.equal(isRankingSlug("follows"), false);
});
