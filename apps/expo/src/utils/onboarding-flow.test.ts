import assert from "node:assert/strict";
import test from "node:test";

import type { NewsChoices } from "./onboarding-flow";
import { newsChoices, onboardingSteps } from "./onboarding-flow";

void test("before a door is picked there is only the question", () => {
  assert.deepEqual(onboardingSteps([], "full"), ["doors"]);
});

void test("the news door leads to the news steps", () => {
  assert.deepEqual(onboardingSteps(["billion"], "full"), [
    "doors",
    "law",
    "deciders",
    "topics",
    "alerts",
    "ready",
  ]);
});

void test("the debate door skips the news steps", () => {
  assert.deepEqual(onboardingSteps(["trillion"], "full"), [
    "doors",
    "debateRules",
    "debatePick",
  ]);
});

void test("both doors show news first, whichever was tapped first", () => {
  assert.deepEqual(onboardingSteps(["trillion", "billion"], "full"), [
    "doors",
    "law",
    "deciders",
    "topics",
    "alerts",
    "ready",
    "debateRules",
    "debatePick",
  ]);
});

void test("the news-only setup skips the doors and the lesson", () => {
  assert.deepEqual(onboardingSteps(["billion"], "news"), [
    "deciders",
    "topics",
    "alerts",
    "ready",
  ]);
});

void test("news answers count only when the news door is picked", () => {
  const answers: NewsChoices = {
    vectors: ["courts"],
    sectors: ["energy"],
    instant: false,
    evening: true,
  };
  assert.deepEqual(newsChoices(["billion", "trillion"], answers), answers);
  assert.deepEqual(newsChoices(["trillion"], answers), {
    vectors: [],
    sectors: [],
    instant: true,
    evening: false,
  });
});
