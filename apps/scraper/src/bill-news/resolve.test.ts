import assert from "node:assert/strict";
import test from "node:test";

import type { BillRecord } from "./bill.js";
import type { BillMention } from "./extract.js";
import type { BillSources } from "./sources.js";
import { parseIdentifierFor } from "./bill.js";
import {
  currentCongress,
  rankCandidates,
  resolveMention,
  searchQuery,
} from "./resolve.js";
import { federal, story, texas } from "./test-helpers.js";

void test("the congress follows January 3 of each odd year", () => {
  assert.equal(currentCongress(new Date("2025-01-02T12:00:00Z")), 118);
  assert.equal(currentCongress(new Date("2025-01-03T12:00:00Z")), 119);
  assert.equal(currentCongress(new Date("2026-12-22T12:00:00Z")), 119);
  assert.equal(currentCongress(new Date("2027-01-02T12:00:00Z")), 119);
  assert.equal(currentCongress(new Date("2027-01-03T12:00:00Z")), 120);
});

void test("candidates share at least two distinctive words with the story, the closest first", () => {
  const records: BillRecord[] = [
    federal("HR", "1", "To ban cell phones in public school classrooms."),
    federal("HR", "2", "To fund school lunch programs."),
    federal("HR", "3", "To restrict phones in classrooms and on buses."),
    federal("HR", "4", "To rename a post office."),
  ];
  assert.deepEqual(
    rankCandidates(
      "Bill would ban phones in classrooms, says Rep. Lee",
      records,
    ).map((record) => record.billNumber),
    ["H.R. 1", "H.R. 3"],
  );
  assert.deepEqual(rankCandidates("Governor signs budget", records), []);
});

const mention = (
  fields: Partial<BillMention> & Pick<BillMention, "jurisdiction">,
): BillMention => ({
  story: story("Texas bill would end red light cameras", 1),
  identifier: null,
  billName: "",
  about: "It would end red light cameras.",
  ...fields,
});

const now = new Date("2026-12-22T12:00:00Z");

function sources(overrides: Partial<BillSources> = {}): {
  sources: BillSources;
  calls: string[];
} {
  const calls: string[] = [];
  return {
    calls,
    sources: {
      federalBill: async (congress, type, number) => {
        calls.push(`federalBill ${congress} ${type} ${number}`);
        return federal(type.toUpperCase(), number, "To do a thing.");
      },
      federalRecent: async () => [
        federal("HR", "9", "To ban red light cameras on highways."),
      ],
      federalHasText: async () => true,
      latestSession: async () => "90R",
      stateBill: async (_state, session, identifier) => {
        calls.push(`stateBill ${session} ${identifier}`);
        return texas(identifier, "Relating to red light cameras.");
      },
      stateSearch: async (_state, _session, query) => {
        calls.push(`stateSearch ${query}`);
        return [
          texas("HB 271", "Relating to red light camera enforcement."),
          texas("HB 5", "Relating to school funding."),
        ];
      },
      ...overrides,
    },
  };
}

const confirmFirst = async (
  _mention: BillMention,
  candidates: readonly BillRecord[],
) => candidates[0] ?? null;

void test("a written federal identifier is looked up in the current congress", async () => {
  const { sources: fake, calls } = sources();
  const bill = await resolveMention(
    mention({
      jurisdiction: "us",
      identifier: parseIdentifierFor("us", "H.Res. 1694")!,
    }),
    { sources: fake, confirm: confirmFirst, now },
  );
  assert.equal(bill?.billNumber, "H.Res. 1694");
  assert.deepEqual(calls, ["federalBill 119 hres 1694"]);
});

void test("a written state identifier is looked up in the state's latest session", async () => {
  const { sources: fake, calls } = sources();
  const bill = await resolveMention(
    mention({
      jurisdiction: "tx",
      identifier: parseIdentifierFor("tx", "hb271")!,
    }),
    { sources: fake, confirm: confirmFirst, now },
  );
  assert.equal(bill?.billNumber, "TX HB 271 (90R)");
  assert.deepEqual(calls, ["stateBill 90R HB 271"]);
});

void test("with no identifier the model chooses among searched candidates", async () => {
  const { sources: fake, calls } = sources();
  const offered: string[][] = [];
  const bill = await resolveMention(mention({ jurisdiction: "tx" }), {
    sources: fake,
    now,
    confirm: async (_mention, candidates) => {
      offered.push(candidates.map((candidate) => candidate.billNumber));
      return candidates[0] ?? null;
    },
  });
  assert.equal(bill?.billNumber, "TX HB 271 (90R)");
  // The unrelated school bill is not offered.
  assert.deepEqual(offered, [["TX HB 271 (90R)"]]);
  assert.equal(calls.length, 1);
  assert.match(calls[0]!, /^stateSearch /);
});

void test("a federal story with no identifier is matched against recently updated bills", async () => {
  const { sources: fake } = sources();
  const bill = await resolveMention(
    mention({
      jurisdiction: "us",
      story: story("Senator's bill would ban red light cameras on highways", 2),
    }),
    { sources: fake, confirm: confirmFirst, now },
  );
  assert.equal(bill?.billNumber, "H.R. 9");
});

void test("no candidate, no pick and other states all resolve to nothing", async () => {
  const { sources: fake } = sources({ stateSearch: async () => [] });
  assert.equal(
    await resolveMention(mention({ jurisdiction: "tx" }), {
      sources: fake,
      confirm: confirmFirst,
      now,
    }),
    null,
  );
  assert.equal(
    await resolveMention(mention({ jurisdiction: "other" }), {
      sources: fake,
      confirm: confirmFirst,
      now,
    }),
    null,
  );
  const none = sources();
  assert.equal(
    await resolveMention(mention({ jurisdiction: "tx" }), {
      sources: none.sources,
      confirm: async () => null,
      now,
    }),
    null,
  );
});

void test("the state search uses the bill's name, else the headline's longest words", () => {
  assert.equal(
    searchQuery(mention({ jurisdiction: "tx", billName: "Kids Act" })),
    "Kids Act",
  );
  const words = searchQuery(mention({ jurisdiction: "tx" })).split(" ");
  assert.ok(words.includes("camera") && words.length <= 3);
});
