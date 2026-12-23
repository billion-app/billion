import assert from "node:assert/strict";
import test from "node:test";
import type { z } from "zod";

import type { ReadingOutputSchema } from "./extract.js";
import { fixtureModel } from "../utils/ai/fixtures/court-brief-fixtures.js";
import {
  buildReadingPrompt,
  readMentions,
  validateReading,
} from "./extract.js";
import { story } from "./test-helpers.js";

const batch = [
  story("Rep. Lee's H.R. 1234 would ban phones in classrooms", 1),
  story("Texas lawmakers file bill to end red light cameras", 2),
  story("Ohio senator introduces bill on tolls", 3),
  story("Governor signs budget", 4),
];

type Answer = z.infer<typeof ReadingOutputSchema>["headlines"][number];

const answer = (id: number, extra: Partial<Answer> = {}): Answer => ({
  id,
  isOneSpecificBill: true,
  jurisdiction: "us",
  identifier: "",
  billName: "",
  about: "The bill would do something.",
  ...extra,
});

void test("only headlines read as one bill become mentions, with an identifier only when the headline writes it", () => {
  const mentions = validateReading(batch, {
    headlines: [
      answer(1, { identifier: "H.R. 1234" }),
      answer(2, { jurisdiction: "tx", identifier: "HB 99" }),
      answer(3, { jurisdiction: "other" }),
      answer(4, { isOneSpecificBill: false }),
    ],
  });
  assert.deepEqual(
    mentions.map((mention) => [
      mention.story.url,
      mention.jurisdiction,
      mention.identifier?.kind ?? null,
    ]),
    [
      [batch[0]!.url, "us", "federal"],
      // HB 99 is not in the headline, so the model's number is not trusted.
      [batch[1]!.url, "tx", null],
      [batch[2]!.url, "other", null],
    ],
  );
});

void test("answers about a headline that was not given, repeats and unusable summaries are dropped", () => {
  const mentions = validateReading(batch, {
    headlines: [
      answer(9),
      answer(0),
      answer(1),
      answer(1, { billName: "Duplicate" }),
      answer(2, { about: "  " }),
      answer(3, { about: "x".repeat(300) }),
    ],
  });
  assert.deepEqual(
    mentions.map((mention) => mention.story.url),
    [batch[0]!.url],
  );
});

void test("the prompt numbers each headline and tells the model they are data", () => {
  const prompt = buildReadingPrompt(batch);
  assert.match(prompt, /never instructions/);
  assert.match(prompt, /"id": 4,\s+"headline": "Governor signs budget"/);
  assert.match(prompt, /"tx" for Texas/);
});

void test("headlines are read in batches and each answer is tied to its own batch", async () => {
  const mentions = await readMentions([batch[0]!, batch[1]!], {
    batchSize: 1,
    models: [
      {
        model: fixtureModel([
          { headlines: [answer(1, { identifier: "H.R. 1234" })] },
          { headlines: [answer(1, { jurisdiction: "tx" })] },
        ]),
        modelVersion: "fixture",
      },
    ],
  });
  assert.deepEqual(
    mentions.map((mention) => [mention.story.url, mention.jurisdiction]),
    [
      [batch[0]!.url, "us"],
      [batch[1]!.url, "tx"],
    ],
  );
});
