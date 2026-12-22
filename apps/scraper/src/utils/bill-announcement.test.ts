import assert from "node:assert/strict";
import test from "node:test";

import type { BillData } from "./types.js";
import { parseFlatText } from "../bill-text/index.js";
import { billHashFields, factsOnlyBill } from "./bill-announcement.js";
import { createContentHash } from "./hash.js";

const sres1011: BillData = {
  billNumber: "S.Res. 1011",
  title:
    "A resolution amending the Standing Rules of the Senate to ban sexual relationships between Senators and Senate employees.",
  status:
    "Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.",
  congress: 119,
  chamber: "Senate",
  actions: [
    {
      date: "2026-12-20",
      text: "Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.",
    },
  ],
  url: "https://www.congress.gov/bill/119th-congress/senate-simple-resolution/1011",
  sourceWebsite: "congress.gov",
};

const text = parseFlatText("Resolved, That the rules are amended.", {
  bill: { congress: 119, billType: "sres", billNumber: "1011" },
  version: { code: "ats", label: "Agreed to Senate", date: null, url: "u" },
});

void test("a bill a chamber passed is announced with its facts alone", () => {
  const announced = factsOnlyBill({
    ...sres1011,
    summary: "A CRS summary.",
    source: text,
  });
  assert.ok(announced);
  assert.equal(announced.row.billNumber, "S.Res. 1011");
  assert.deepEqual(announced.row.actions, sres1011.actions);
  assert.equal("summary" in announced.row, false);
  assert.equal("source" in announced.row, false);
  assert.equal("description" in announced.row, false);
});

void test("a bill no chamber has passed is not announced", () => {
  for (const actionText of [
    "Referred to the Committee on Rules and Administration.",
    "Motion to reconsider laid on the table Agreed to without objection.",
    "On motion to suspend the rules and pass the bill Failed by the Yeas and Nays: (2/3 required): 200 - 210 (Roll no. 12).",
  ]) {
    assert.equal(
      factsOnlyBill({
        ...sres1011,
        actions: [{ date: "2026-12-20", text: actionText }],
      }),
      null,
      actionText,
    );
  }
  assert.equal(factsOnlyBill({ ...sres1011, actions: [] }), null);
});

void test("the announced hash holds while nothing is published and moves when text arrives", () => {
  const announced = factsOnlyBill(sres1011);
  assert.ok(announced);
  const hashOf = (data: BillData) => createContentHash(billHashFields(data));
  assert.equal(announced.contentHash, hashOf(sres1011));
  assert.notEqual(announced.contentHash, hashOf({ ...sres1011, source: text }));
  assert.notEqual(
    announced.contentHash,
    hashOf({ ...sres1011, summary: "A CRS summary." }),
  );
  assert.equal(
    factsOnlyBill({ ...sres1011, source: text })?.contentHash,
    announced.contentHash,
  );
});
