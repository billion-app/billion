import assert from "node:assert/strict";
import test from "node:test";

import {
  briefOriginNote,
  floorLogLabel,
  pendingActionLabel,
  pendingBillLines,
  sourceCaption,
} from "./bill-text";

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

void test("a pending bill gets floor facts and nothing from its text", () => {
  const lines = pendingBillLines({
    type: "bill",
    billNumber: "S.Res. 1011",
    explanation: {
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
    },
  });
  assert.ok(lines);
  assert.equal(
    lines.facts[0],
    "The Senate agreed to this on Saturday, December 19.",
  );
  assert.equal(lines.waiting[0], "The text is not published yet.");
});

void test("a ready bill, an old server and a court case are never pending", () => {
  assert.equal(
    pendingBillLines({ type: "bill", explanation: { state: "ready" } }),
    null,
  );
  assert.equal(pendingBillLines({ type: "bill" }), null);
  assert.equal(
    pendingBillLines({
      type: "court_case",
      explanation: { state: "pending", awaiting: "text", passage: null },
    }),
    null,
  );
});

void test("only Record text is captioned as not yet official", () => {
  assert.match(
    sourceCaption(record) ?? "",
    /Congressional Record, .*page S6823/,
  );
  assert.match(
    sourceCaption(record) ?? "",
    /not published its official version/,
  );
  assert.equal(sourceCaption(official), null);
  assert.equal(sourceCaption(null), null);
  assert.ok(briefOriginNote(record));
  assert.equal(briefOriginNote(official), null);
});

void test("the pending action names the text it opens", () => {
  assert.equal(pendingActionLabel(null), "See this on Congress.gov");
  assert.equal(
    pendingActionLabel(record),
    "Read the text as printed in the Congressional Record",
  );
  assert.equal(pendingActionLabel(official), "Read the official text");
});

void test("a floor-log step names the chamber that acted", () => {
  assert.equal(
    floorLogLabel({
      text: "Passed Senate without amendment by Unanimous Consent.",
      source: "floor-log",
    }),
    "From the Senate floor log",
  );
  assert.equal(floorLogLabel({ text: "Passed Senate." }), null);
});
