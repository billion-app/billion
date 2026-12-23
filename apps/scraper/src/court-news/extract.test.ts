import assert from "node:assert/strict";
import test from "node:test";
import { MockLanguageModelV3 } from "ai/test";

import type { NewsStory } from "./news-feed.js";
import { fixtureModel } from "../utils/ai/fixtures/court-brief-fixtures.js";
import { extractLeads, validateExtraction } from "./extract.js";

const story = (headline: string, n: number): NewsStory => ({
  url: `https://news.google.com/rss/articles/x${n}`,
  headline,
  outlet: "Outlet",
  publishedAt: new Date("2026-12-21T12:00:00Z"),
  alsoReportedBy: [],
});

const batch = [
  story("California sues CMS over $2.26B Medicaid funding freeze", 1),
  story("Ohio State quarterback sues NCAA for a fifth year of eligibility", 2),
  story(
    "Family planning grants can't hinge on Trump administration priorities, judge rules",
    3,
  ),
  story("Oklahoma AG sues DOJ to release additional Epstein documents", 4),
];

const california = {
  id: 1,
  isUsFederalCivilOrAppeal: true,
  parties: [
    {
      side: "challenger" as const,
      name: "California",
      captionNames: ["State of California", " State of California "],
      federal: false,
    },
    {
      side: "defendant" as const,
      name: "CMS",
      captionNames: ["Centers for Medicare & Medicaid Services"],
      federal: true,
    },
  ],
  topic:
    "California is suing a federal health agency over frozen Medicaid money.",
};

void test("only headlines a model calls a federal civil case become leads, with the parties the headline names", () => {
  const leads = validateExtraction(
    batch,
    {
      headlines: [
        california,
        // Not a federal civil case: no lead, whatever else the model filled in.
        { ...california, id: 2, isUsFederalCivilOrAppeal: false },
        // A challenger the headline never names is dropped; the lead survives
        // on the side the headline does name.
        {
          id: 3,
          isUsFederalCivilOrAppeal: true,
          parties: [
            {
              side: "challenger" as const,
              name: "Planned Parenthood",
              captionNames: ["Planned Parenthood Federation of America"],
              federal: false,
            },
            {
              side: "defendant" as const,
              name: "Trump administration",
              captionNames: ["Trump", "United States"],
              federal: true,
            },
          ],
          topic: "A judge ruled on family planning grants.",
        },
        // Every party invented: not a lead.
        {
          id: 4,
          isUsFederalCivilOrAppeal: true,
          parties: [
            {
              side: "challenger" as const,
              name: "Texas",
              captionNames: ["State of Texas"],
              federal: false,
            },
          ],
          topic: "Texas is suing.",
        },
        // A headline the batch never held, and a repeat of the first.
        { ...california, id: 9 },
        { ...california, topic: "A second answer for the same headline." },
      ],
    },
    "fixture:model",
  );
  assert.deepEqual(
    leads.map((lead) => [lead.story.headline, lead.parties, lead.topic]),
    [
      [
        batch[0]!.headline,
        [
          {
            side: "challenger",
            name: "California",
            captionNames: ["State of California"],
            federal: false,
          },
          {
            side: "defendant",
            name: "CMS",
            captionNames: ["Centers for Medicare & Medicaid Services"],
            federal: true,
          },
        ],
        california.topic,
      ],
      [
        batch[2]!.headline,
        [
          {
            side: "defendant",
            name: "Trump administration",
            captionNames: ["Trump", "United States"],
            federal: true,
          },
        ],
        "A judge ruled on family planning grants.",
      ],
    ],
  );
  assert.equal(leads[0]!.modelVersion, "fixture:model");
});

void test("a lead needs a topic sentence of usable length", () => {
  const withTopic = (topic: string) =>
    validateExtraction(batch, { headlines: [{ ...california, topic }] }, "m");
  assert.equal(withTopic("").length, 0);
  assert.equal(withTopic("x".repeat(241)).length, 0);
  assert.equal(
    withTopic("California  is suing\nover Medicaid.")[0]!.topic,
    "California is suing over Medicaid.",
  );
});

void test("a batch the first model fails goes to the next model, and no model at all is an error", async () => {
  const broken = new MockLanguageModelV3({
    doGenerate: async () => {
      throw new Error("connection refused");
    },
  });
  const leads = await extractLeads(batch, {
    models: [
      { model: broken, modelVersion: "local:down" },
      {
        model: fixtureModel([{ headlines: [california] }]),
        modelVersion: "fixture:up",
      },
    ],
  });
  assert.deepEqual(
    leads.map((lead) => [lead.story.url, lead.modelVersion]),
    [[batch[0]!.url, "fixture:up"]],
  );
  await assert.rejects(
    extractLeads(batch, {
      models: [{ model: broken, modelVersion: "local:down" }],
    }),
    /No model could read any batch/,
  );
});

void test("headlines are read in batches and each answer is tied to its own batch", async () => {
  const stories = [batch[0]!, batch[3]!];
  const oklahoma = {
    id: 1,
    isUsFederalCivilOrAppeal: true,
    parties: [
      {
        side: "challenger" as const,
        name: "Oklahoma AG",
        captionNames: ["State of Oklahoma"],
        federal: false,
      },
      {
        side: "defendant" as const,
        name: "DOJ",
        captionNames: ["Department of Justice"],
        federal: true,
      },
    ],
    topic: "Oklahoma's top lawyer is suing the Justice Department for records.",
  };
  const leads = await extractLeads(stories, {
    batchSize: 1,
    models: [
      {
        model: fixtureModel([
          { headlines: [california] },
          { headlines: [oklahoma] },
        ]),
        modelVersion: "fixture",
      },
    ],
  });
  assert.deepEqual(
    leads.map((lead) => [lead.story.headline, lead.parties[0]!.name]),
    [
      [stories[0]!.headline, "California"],
      [stories[1]!.headline, "Oklahoma AG"],
    ],
  );
});
