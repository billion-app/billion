import assert from "node:assert/strict";
import test from "node:test";

import { groundedVisual, matchVisual, VISUAL_KEYS } from "@acme/validators";

import { groundBriefVisual } from "./bill-brief";
import { READER_RULES, VISUAL_RULE } from "./reader-rules";
import { buildAISummaryPrompt } from "./text-generation";

void test("every writer is given the plain-language rules", () => {
  assert.match(READER_RULES, /person filing a claim/u);
  assert.match(READER_RULES, /one idea in each sentence/u);
  assert.match(READER_RULES, /20 words or fewer/u);
  assert.match(READER_RULES, /Never spend a sentence on legal status/u);
  assert.match(READER_RULES, /keep who does what to whom/u);
  assert.match(READER_RULES, /by one name everywhere/u);
  const summary = buildAISummaryPrompt("Wildfire", "Fire relief text");
  assert.match(summary, /Never start with "This bill"/u);
  assert.match(summary, /person filing a claim/u);
});

void test("the picture rule lists every drawing and allows none", () => {
  for (const key of VISUAL_KEYS) assert.ok(VISUAL_RULE.includes(`  ${key} (`));
  assert.match(VISUAL_RULE, /or null/u);
});

void test("a drawing is picked from the record's own subject", () => {
  assert.equal(matchVisual("Wildfire."), "wildfire");
  assert.equal(
    matchVisual("Mental health professionals: artificial intelligence."),
    "health",
  );
  assert.equal(
    matchVisual("Corrections: parole and prerelease treatment."),
    "prisons",
  );
  assert.equal(
    matchVisual("An Act amending the charter of the city of Pittsfield"),
    "town",
  );
  assert.equal(matchVisual("PROTOCOL Act"), null);
});

void test("a writer's choice needs support in the words", () => {
  assert.equal(groundedVisual("housing", "Renters would pay less"), "housing");
  assert.equal(groundedVisual("military", "Renters would pay less"), null);
  assert.equal(groundedVisual("rocket", "Renters would pay less"), null);
  assert.deepEqual(
    groundBriefVisual({ visual: "schools", summary: "Roads" }, "Highways"),
    { visual: null, summary: "Roads" },
  );
});
