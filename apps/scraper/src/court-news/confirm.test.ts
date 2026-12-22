import assert from "node:assert/strict";
import test from "node:test";
import { MockLanguageModelV3 } from "ai/test";

import type { MatchCandidate } from "./match.js";
import { fixtureModel } from "../utils/ai/fixtures/court-brief-fixtures.js";
import { buildConfirmPrompt, confirmMatch } from "./confirm.js";

const candidate = (caseNumber: string, caption: string): MatchCandidate => ({
  feedCase: {
    courtCode: "cand",
    caseNumber,
    caption,
    entryTypes: [{ name: "Complaint", count: 1 }],
    latestAt: new Date("2026-12-21T12:00:00Z"),
    hasMajorStep: false,
  },
  match: {
    strength: "one-side",
    side: "challenger",
    otherSideLooksFederal: false,
  },
});

const candidates = [
  candidate("3:26-cv-07991", "State of California et al v. Kennedy et al"),
  candidate("3:26-cv-01417", "State of California et al v. Wright et al"),
];

const lead = {
  headline: "Judge Orders DOE to Reinstate California Hydrogen Grant",
  outlet: "Outlet",
  publishedAt: new Date("2026-12-21T09:00:00Z"),
  topic:
    "A judge told the Energy Department to give California its grant back.",
  parties: [
    {
      side: "challenger" as const,
      name: "California",
      captionNames: ["State of California"],
      federal: false,
    },
    {
      side: "defendant" as const,
      name: "DOE",
      captionNames: ["Department of Energy"],
      federal: true,
    },
  ],
};

const answering = (caseId: number) => [
  {
    model: fixtureModel([{ secondNameIs: "The Energy Secretary.", caseId }]),
    modelVersion: "fixture",
  },
];

void test("the model's pick is one of the cases it was shown, or none", async () => {
  assert.equal(
    (await confirmMatch(lead, candidates, answering(2)))?.caseNumber,
    "3:26-cv-01417",
  );
  assert.equal(await confirmMatch(lead, candidates, answering(0)), null);
  // An id it was never shown is no pick, not somebody else's case.
  assert.equal(await confirmMatch(lead, candidates, answering(3)), null);
  assert.equal(await confirmMatch(lead, candidates, answering(1.5)), null);
});

void test("the model is shown the story and every candidate under the id it must answer with", () => {
  const prompt = buildConfirmPrompt(lead, candidates);
  const cases = JSON.parse(
    prompt.slice(prompt.indexOf("Cases (JSON):") + "Cases (JSON):".length),
  ) as { id: number; caseName: string; docketNumber: string }[];
  assert.deepEqual(
    cases.map(({ id, docketNumber }) => [id, docketNumber]),
    [
      [1, "3:26-cv-07991"],
      [2, "3:26-cv-01417"],
    ],
  );
  assert.ok(prompt.includes(lead.headline));
});

void test("a failed model hands the question to the next one, and none answering is an error", async () => {
  const broken = {
    model: new MockLanguageModelV3({
      doGenerate: async () => {
        throw new Error("connection refused");
      },
    }),
    modelVersion: "local:down",
  };
  assert.equal(
    (await confirmMatch(lead, candidates, [broken, ...answering(1)]))
      ?.caseNumber,
    "3:26-cv-07991",
  );
  await assert.rejects(
    confirmMatch(lead, candidates, [broken]),
    /No model could confirm/,
  );
});
