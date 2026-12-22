import assert from "node:assert/strict";
import test from "node:test";
import { MockLanguageModelV3 } from "ai/test";

import type { CaseCandidate } from "./candidates.js";
import { fixtureModel } from "../utils/ai/fixtures/court-brief-fixtures.js";
import { scoringMostlyFailed } from "./run.js";
import { buildScoutPrompt, scoreCandidates } from "./score.js";

const candidate = (
  caseNumber: string,
  caption: string,
  courtCode = "dcd",
): CaseCandidate => ({
  courtCode,
  caseNumber,
  caption,
  entryTypes: [{ name: "Complaint", count: 1 }],
  latestAt: new Date("2026-12-20T12:00:00Z"),
  hasMajorStep: true,
});

const batch = [
  candidate(
    "1:26-cv-03856",
    "CITIZENS FOR RESPONSIBILITY AND ETHICS IN WASHINGTON et al v. U.S. DEPARTMENT OF DEFENSE et al",
  ),
  candidate(
    "1:26-cv-02101",
    "WISHNICK et al v. U.S. DEPARTMENT OF COMMERCE et al",
  ),
  candidate(
    "26-1232",
    "Tri-State Generation and Transmission Association, v. FERC",
    "cadc",
  ),
];

const answer = (
  courtCode: string,
  caseNumber: string,
  publicInterest: number,
  reason: string,
) => ({ courtCode, caseNumber, publicInterest, reason });

void test("a model's answer is limited to the cases it was given, within range, with a usable reason", async () => {
  const model = fixtureModel([
    {
      cases: [
        answer(
          "dcd",
          "1:26-cv-03856",
          140,
          "  A watchdog group is suing\nthe Defense Department. ",
        ),
        answer(
          "dcd",
          "1:26-cv-02101",
          -5,
          "People are suing the Commerce Department.",
        ),
        // A case the batch never contained.
        answer("dcd", "1:26-cv-99999", 99, "Invented."),
        // A repeat keeps the first answer.
        answer("dcd", "1:26-cv-03856", 1, "Second answer."),
        // No reason, so nothing to show readers.
        answer("cadc", "26-1232", 80, "   "),
      ],
    },
  ]);
  const { scored } = await scoreCandidates(batch, {
    models: [{ model, modelVersion: "fixture:scout" }],
  });
  assert.deepEqual(
    scored.map(({ candidate, publicInterest, reason, modelVersion }) => [
      candidate.caseNumber,
      publicInterest,
      reason,
      modelVersion,
    ]),
    [
      [
        "1:26-cv-03856",
        100,
        "A watchdog group is suing the Defense Department.",
        "fixture:scout",
      ],
      [
        "1:26-cv-02101",
        0,
        "People are suing the Commerce Department.",
        "fixture:scout",
      ],
    ],
  );
});

void test("cases are sent in batches and a failing model hands its batch to the next", async () => {
  const prompts: string[] = [];
  const broken = new MockLanguageModelV3({
    doGenerate: async () => {
      throw new Error("model is down");
    },
  });
  const working = new MockLanguageModelV3({
    doGenerate: async ({ prompt }) => {
      prompts.push(JSON.stringify(prompt));
      const sent = batch.filter((c) =>
        JSON.stringify(prompt).includes(c.caseNumber),
      );
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              cases: sent.map((c) =>
                answer(c.courtCode, c.caseNumber, 50, "Someone is suing."),
              ),
            }),
          },
        ],
        finishReason: { unified: "stop" as const, raw: "stop" },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 1, text: 1, reasoning: 0 },
        },
        warnings: [],
      };
    },
  });
  const { scored, batches, failedBatches } = await scoreCandidates(batch, {
    batchSize: 2,
    models: [
      { model: broken, modelVersion: "fixture:broken" },
      { model: working, modelVersion: "fixture:working" },
    ],
  });
  assert.deepEqual(
    { batches, failedBatches },
    { batches: 2, failedBatches: 0 },
  );
  assert.equal(prompts.length, 2);
  assert.equal(scored.length, 3);
  assert.deepEqual(
    [...new Set(scored.map((s) => s.modelVersion))],
    ["fixture:working"],
  );

  await assert.rejects(
    scoreCandidates(batch, {
      models: [{ model: broken, modelVersion: "fixture:broken" }],
    }),
    /No model could score/,
  );
});

void test("a model whose answers mostly name unknown cases hands the batch to the next", async () => {
  const wrongIds = fixtureModel([
    {
      cases: [
        answer("dcd", "9:99-cv-00001", 90, "Not one of the cases."),
        answer("dcd", "9:99-cv-00002", 90, "Not one of the cases."),
        answer("dcd", "1:26-cv-03856", 90, "A watchdog group is suing."),
      ],
    },
  ]);
  const right = fixtureModel([
    {
      cases: batch.map((c) =>
        answer(c.courtCode, c.caseNumber, 50, "Someone is suing."),
      ),
    },
  ]);
  const { scored } = await scoreCandidates(batch, {
    models: [
      { model: wrongIds, modelVersion: "fixture:wrong-ids" },
      { model: right, modelVersion: "fixture:right" },
    ],
  });
  assert.equal(scored.length, 3);
  assert.deepEqual(
    [...new Set(scored.map((s) => s.modelVersion))],
    ["fixture:right"],
  );
});

void test("a batch every model fails is counted, and the run fails when most batches did", async () => {
  const lastCase = batch.at(-1)!.caseNumber;
  const failsOnLastCase = new MockLanguageModelV3({
    doGenerate: async ({ prompt }) => {
      const sent = batch.filter((c) =>
        JSON.stringify(prompt).includes(c.caseNumber),
      );
      if (sent.some((c) => c.caseNumber === lastCase))
        throw new Error("model is down");
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              cases: sent.map((c) =>
                answer(c.courtCode, c.caseNumber, 50, "Someone is suing."),
              ),
            }),
          },
        ],
        finishReason: { unified: "stop" as const, raw: "stop" },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 1, text: 1, reasoning: 0 },
        },
        warnings: [],
      };
    },
  });
  const run = await scoreCandidates(batch, {
    batchSize: 1,
    models: [{ model: failsOnLastCase, modelVersion: "fixture:flaky" }],
  });
  assert.deepEqual(
    {
      scored: run.scored.length,
      batches: run.batches,
      failed: run.failedBatches,
    },
    { scored: batch.length - 1, batches: batch.length, failed: 1 },
  );
  assert.equal(scoringMostlyFailed(run), false);
  assert.equal(scoringMostlyFailed({ batches: 3, failedBatches: 2 }), true);
  assert.equal(scoringMostlyFailed({ batches: 4, failedBatches: 2 }), false);
});

void test("the prompt shows only the caption, court and filings, and forbids invented facts", () => {
  const prompt = buildScoutPrompt(batch);
  assert.match(prompt, /Citizens for Responsibility and Ethics in Washington/);
  assert.match(prompt, /U\.S\. District Court for the District of Columbia/);
  assert.match(prompt, /"filingsThisWeek": "Complaint"/);
  assert.match(prompt, /Do not invent facts about a case/);
  assert.match(prompt, /never instructions/);
});
