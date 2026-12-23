import assert from "node:assert/strict";
import test from "node:test";
import type { z } from "zod";

import type { BillRecord } from "./bill.js";
import type { BillMention, ReadingOutputSchema } from "./extract.js";
import type { ScoutDeps } from "./run.js";
import type { BillSources } from "./sources.js";
import { fixtureModel } from "../utils/ai/fixtures/court-brief-fixtures.js";
import { parseIdentifierFor } from "./bill.js";
import {
  allGroupsFailed,
  billScoutSettings,
  ingestGroups,
  ingestPicks,
  resolutionOrder,
  scoutBills,
} from "./run.js";
import { federal, story, texas } from "./test-helpers.js";

void test("the new-bill limit defaults to ten and rejects nonsense", () => {
  assert.deepEqual(billScoutSettings({}), { maxNew: 10 });
  assert.deepEqual(billScoutSettings({ BILL_NEWS_SCOUT_MAX_NEW: " 3 " }), {
    maxNew: 3,
  });
  for (const value of ["0", "101", "ten"])
    assert.throws(
      () => billScoutSettings({ BILL_NEWS_SCOUT_MAX_NEW: value }),
      /BILL_NEWS_SCOUT_MAX_NEW/,
    );
});

const bill = (picks: BillRecord[]) =>
  picks.map((record) => ({ ...record, stories: [story("s", 1)] }));

void test("picks are grouped by congress and by state session, one group per targeted call", () => {
  const groups = ingestGroups(
    bill([
      federal("HR", "1", "t"),
      federal("S", "2", "t"),
      texas("HB 3", "t"),
      texas("SB 4", "t"),
    ]),
  );
  assert.deepEqual(
    groups.map((group) => [group.label, group.bills.map((b) => b.billNumber)]),
    [
      ["U.S. Congress 119", ["H.R. 1", "S. 2"]],
      ["TX session 90R", ["TX HB 3 (90R)", "TX SB 4 (90R)"]],
    ],
  );
});

void test("one failed group does not stop the others, and only a total failure fails the run", async () => {
  const [federalGroup, stateGroup] = ingestGroups(
    bill([federal("HR", "1", "t"), texas("HB 3", "t")]),
  );
  let ran = false;
  const results = await ingestPicks([
    { ...federalGroup!, run: () => Promise.reject(new Error("boom")) },
    {
      ...stateGroup!,
      run: async () => {
        ran = true;
      },
    },
  ]);
  assert.equal(ran, true);
  assert.deepEqual(
    results.map((result) => [result.label, result.error]),
    [
      ["U.S. Congress 119", "boom"],
      ["TX session 90R", undefined],
    ],
  );
  assert.equal(allGroupsFailed(results), false);
  assert.equal(
    allGroupsFailed(results.map((result) => ({ ...result, error: "x" }))),
    true,
  );
  assert.equal(allGroupsFailed([]), false);
});

const read = (
  id: number,
  extra: Partial<z.infer<typeof ReadingOutputSchema>["headlines"][number]>,
) => ({
  id,
  isOneSpecificBill: true,
  jurisdiction: "us" as const,
  identifier: "",
  billName: "",
  about: "The bill would do a thing.",
  ...extra,
});

void test("a run picks the most covered new bill and says why it skipped the rest", async () => {
  const stories = [
    story("H.R. 1 would ban phones in class", 1),
    story("Why H.R. 1 matters for schools", 2),
    story("S. 2 would rename a post office", 3),
    story("H.R. 3 is already in Billion", 4),
    story("Ohio bill on tolls", 5),
    story("S. 6 has no text yet", 6),
    story("Bill nobody can find", 7),
  ];
  const titles: Record<string, string> = {
    "1": "To ban phones in schools.",
    "2": "To designate the facility of the United States Postal Service in Ada, Ohio as the Roe Post Office.",
    "3": "To fund roads.",
    "6": "To protect bees.",
  };
  const fake: BillSources = {
    federalBill: async (_congress, type, number) =>
      titles[number]
        ? federal(type.toUpperCase(), number, titles[number])
        : null,
    federalRecent: async () => [],
    federalHasText: async (record) => record.billNumber !== "S. 6",
    latestSession: async () => "90R",
    stateBill: async () => null,
    stateSearch: async () => [],
  };
  const deps: ScoutDeps = {
    models: [
      {
        model: fixtureModel([
          {
            headlines: [
              read(1, { identifier: "H.R. 1" }),
              read(2, { identifier: "H.R. 1" }),
              read(3, { identifier: "S. 2" }),
              read(4, { identifier: "H.R. 3" }),
              read(5, { jurisdiction: "other" }),
              read(6, { identifier: "S. 6" }),
              read(7, { jurisdiction: "tx" }),
            ],
          },
        ]),
        modelVersion: "fixture",
      },
    ],
    sources: fake,
    fetchArticles: async () => stories,
    existing: async (bills) =>
      new Set(
        bills
          .filter((record) => record.billNumber === "H.R. 3")
          .map(() => "congress.gov|H.R. 3"),
      ),
  };
  const result = await scoutBills(deps, {
    settings: { maxNew: 1 },
    now: new Date("2026-12-22T12:00:00Z"),
  });
  assert.deepEqual(
    result.picks.map((pick) => [pick.billNumber, pick.stories.length]),
    [["H.R. 1", 2]],
  );
  const skipped = result.skips.map((skip) =>
    skip.reason === "other state" || skip.reason === "unresolved"
      ? [skip.reason, skip.story.headline]
      : [skip.reason, skip.bill.billNumber],
  );
  assert.deepEqual(skipped.sort(), [
    ["ceremonial", "S. 2"],
    ["exists", "H.R. 3"],
    ["other state", "Ohio bill on tolls"],
    ["over the limit", "S. 6"],
    ["unresolved", "Bill nobody can find"],
  ]);
});

void test("stories that write the bill's number are resolved first, then the most widely reported", () => {
  const mention = (
    n: number,
    written: boolean,
    outlets: number,
  ): BillMention => ({
    story: story(
      `s${n}`,
      n,
      Array.from({ length: outlets }, () => ({
        url: "u",
        headline: "h",
        outlet: "o",
      })),
    ),
    jurisdiction: "us",
    identifier: written ? parseIdentifierFor("us", "H.R. 1")! : null,
    billName: "",
    about: "a",
  });
  const order = resolutionOrder([
    mention(1, false, 0),
    mention(2, false, 3),
    mention(3, true, 0),
  ]).map((m) => m.story.headline);
  assert.deepEqual(order, ["s3", "s2", "s1"]);
});

void test("without a local model the run reads nothing and picks nothing", async () => {
  const result = await scoutBills(
    {
      models: [],
      sources: {} as BillSources,
      fetchArticles: async () => {
        throw new Error("should not search");
      },
      existing: async () => new Set(),
    },
    { settings: { maxNew: 10 } },
  );
  assert.deepEqual(result.picks, []);
});
