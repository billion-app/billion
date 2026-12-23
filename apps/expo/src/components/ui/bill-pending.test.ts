import assert from "node:assert/strict";
import test from "node:test";

import { appTranslator } from "~/i18n/app-strings";
import {
  billPendingActionKey,
  billPendingLines,
  billTextCaption,
  briefFromRecordNote,
  floorLogLabel,
  pendingExplanation,
} from "./bill-pending";

const t = appTranslator("en");
const format = (value: string, options?: Intl.DateTimeFormatOptions) =>
  new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    ...options,
  });

const senateUnanimous = {
  state: "pending",
  awaiting: "text",
  passage: {
    chamber: "Senate",
    result: "passed",
    method: "unanimous-consent",
    tally: null,
    suspension: false,
    date: "2026-12-19",
    reportedBy: "floor-log",
  },
} as const;

void test("a resolution agreed to by unanimous consent reads as floor facts", () => {
  const { facts, waiting } = billPendingLines(
    senateUnanimous,
    "S.Res. 1011",
    t,
    format,
  );
  assert.deepEqual(facts, [
    "The Senate agreed to this on Saturday, December 19.",
    "It was approved by unanimous consent. That means no one objected, so there was no recorded vote.",
    "This comes from the Senate floor log.",
  ]);
  assert.deepEqual(waiting, [
    "The text is not published yet.",
    "We are writing a plain explanation.",
    "It will appear here once the text is printed, usually within a day.",
  ]);
});

void test("a recorded House vote states the tally and the fast process", () => {
  const { facts, waiting } = billPendingLines(
    {
      state: "pending",
      awaiting: "explanation",
      passage: {
        chamber: "House",
        result: "passed",
        method: "recorded-vote",
        tally: { yeas: 413, nays: 10, roll: 377 },
        suspension: true,
        date: "2026-12-16",
        reportedBy: "congress.gov",
      },
    },
    "H.R. 7273",
    t,
    format,
  );
  assert.equal(facts[0], "The House passed this on Wednesday, December 16.");
  assert.ok(facts.includes("The vote was 413 yes to 10 no."));
  assert.ok(facts.includes("This comes from Congress.gov."));
  assert.equal(waiting[0], "The text is out.");
  assert.equal(waiting[2], "It will appear here soon.");
});

void test("a bill with no known passage claims nothing about the floor", () => {
  const { facts } = billPendingLines(
    { state: "pending", awaiting: "text", passage: null },
    "S.Res. 9",
    t,
    format,
  );
  assert.deepEqual(facts, ["S.Res. 9 is new, and we have no details yet."]);
});

void test("the action and captions follow where the text came from", () => {
  const record = {
    origin: "congressional-record",
    label: "Congressional Record, December 19, 2026, page S6823",
    url: null,
    date: null,
  } as const;
  const official = {
    ...record,
    origin: "official",
    label: "Introduced",
  } as const;
  assert.equal(billPendingActionKey(null), "billPending.openCongress");
  assert.equal(billPendingActionKey(record), "billPending.readRecord");
  assert.equal(billPendingActionKey(official), "billPending.readOfficial");
  assert.equal(
    billTextCaption(record, t),
    "Text as printed in the Congressional Record, December 19, 2026, page S6823. Congress has not published its official version yet.",
  );
  assert.equal(
    billTextCaption(official, t),
    "Official text from Congress.gov, Introduced.",
  );
  assert.equal(billTextCaption(null, t), null);
  assert.ok(briefFromRecordNote(record, t));
  assert.equal(briefFromRecordNote(official, t), null);
});

void test("only floor-log steps are labelled, and by the chamber that acted", () => {
  const passed = "Passed Senate without amendment by Unanimous Consent.";
  assert.equal(
    floorLogLabel({ text: passed, source: "floor-log" }, t),
    "From the Senate floor log",
  );
  assert.equal(floorLogLabel({ text: passed }, t), null);
  assert.equal(
    floorLogLabel({ text: "Placed on calendar", source: "floor-log" }, t),
    "From the floor log",
  );
});

void test("older servers send no explanation, which is never pending", () => {
  assert.equal(pendingExplanation({ type: "bill" }), null);
  assert.equal(
    pendingExplanation({ type: "bill", explanation: { state: "ready" } }),
    null,
  );
  assert.equal(
    pendingExplanation({ type: "bill", explanation: senateUnanimous }),
    senateUnanimous,
  );
});
