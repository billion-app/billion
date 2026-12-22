import assert from "node:assert/strict";
import test from "node:test";

import { classifyChamberDecision } from "@acme/validators";

import type { FloorPassage } from "./types";
import { withFloorActions } from "./merge";
import { outcomeOf, recheckDelayMinutes } from "./settle";

const UC =
  "Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.";

function passage(overrides: Partial<FloorPassage> = {}): FloorPassage {
  const actionText = overrides.actionText ?? UC;
  const chamber = overrides.chamber ?? "Senate";
  return {
    measure: { congress: 119, billType: "sres", billNumber: 1011 },
    chamber,
    legislativeDay: "2026-12-19",
    actionDate: "2026-12-19",
    actionText,
    decision: classifyChamberDecision(actionText, chamber)!,
    sourceUrl: "senate-url",
    ...overrides,
  };
}

const today = new Date("2026-12-20T15:00:00Z");
const referred = {
  date: "2026-12-10",
  text: "Referred to the Committee on Rules and Administration.",
};

void test("a decision Congress.gov has not published is added and marked as from the floor log", () => {
  const merged = withFloorActions(
    { actions: [referred], latestAction: referred.text },
    [passage()],
    today,
  );
  assert.deepEqual(merged.actions, [
    { date: "2026-12-19", text: UC, source: "floor-log" },
    referred,
  ]);
  assert.equal(merged.status, UC);
});

void test("Congress.gov dating the same decision a day later corroborates it", () => {
  const official = [{ date: "2026-12-20", text: UC }, referred];
  const merged = withFloorActions(
    { actions: official, latestAction: UC },
    [passage()],
    today,
  );
  assert.deepEqual(merged.actions, official);
  assert.equal(merged.status, UC);
});

void test("a decision two days off, in the other chamber or with the other result does not corroborate", () => {
  for (const action of [
    { date: "2026-12-21", text: UC },
    {
      date: "2026-12-19",
      text: "On passage Passed without objection.",
    },
    {
      date: "2026-12-19",
      text: "Failed of passage in Senate by Yea-Nay Vote. 40 - 58.",
    },
    {
      date: "2026-12-19",
      text: "Motion to reconsider laid on the table Agreed to without objection.",
    },
  ]) {
    const merged = withFloorActions(
      { actions: [action], latestAction: action.text },
      [passage()],
      new Date("2026-12-21T15:00:00Z"),
    );
    assert.equal(
      merged.actions.filter((entry) => entry.source === "floor-log").length,
      1,
      action.text,
    );
  }
});

void test("a floor action stored earlier never corroborates itself", () => {
  const merged = withFloorActions(
    {
      actions: [{ date: "2026-12-19", text: UC, source: "floor-log" as const }],
      latestAction: undefined,
    },
    [passage()],
    today,
  );
  assert.equal(merged.actions[0]?.source, "floor-log");
});

void test("a passage older than ten days is dropped", () => {
  const input = { actions: [referred], latestAction: referred.text };
  const kept = withFloorActions(
    input,
    [passage()],
    new Date("2026-12-29T23:00:00Z"),
  );
  assert.equal(kept.actions.length, 2);
  const dropped = withFloorActions(
    input,
    [passage()],
    new Date("2026-12-30T00:00:01Z"),
  );
  assert.deepEqual(dropped.actions, [referred]);
  assert.equal(dropped.status, referred.text);
});

void test("the same line reported twice is added once", () => {
  const merged = withFloorActions(
    { actions: [], latestAction: undefined },
    [passage(), passage({ sourceUrl: "other" })],
    today,
  );
  assert.equal(merged.actions.length, 1);
});

void test("a bill the floor never touched comes back as Congress.gov wrote it", () => {
  assert.deepEqual(
    withFloorActions({ actions: [referred], latestAction: "x" }, [], today),
    { actions: [referred], status: "x" },
  );
  assert.equal(
    withFloorActions({ actions: [], latestAction: undefined }, [], today)
      .status,
    "Unknown",
  );
});

void test("a newer Congress.gov action keeps the status when an older floor decision is still pending", () => {
  const later = {
    date: "2026-12-20",
    text: "Message on Senate action sent to the House.",
  };
  const merged = withFloorActions(
    { actions: [later], latestAction: later.text },
    [passage()],
    today,
  );
  assert.equal(merged.status, later.text);
  assert.equal(merged.actions.length, 2);
});

void test("a row is handed off only when Congress.gov has both the decision and the text", () => {
  const stored = {
    status: "written",
    billId: "b",
    awaitingCorroboration: false,
    hasBrief: true,
  } as const;
  assert.equal(outcomeOf({ ...stored, textOrigin: "official" }), "handed-off");
  assert.equal(
    outcomeOf({
      ...stored,
      textOrigin: "official",
      awaitingCorroboration: true,
    }),
    "awaiting-corroboration",
  );
  assert.equal(
    outcomeOf({ ...stored, textOrigin: "congressional-record" }),
    "explained-from-record",
  );
  assert.equal(
    outcomeOf({
      ...stored,
      textOrigin: "congressional-record",
      hasBrief: false,
    }),
    "awaiting-explanation",
  );
  assert.equal(outcomeOf({ ...stored, textOrigin: null }), "announced");
  assert.equal(
    outcomeOf({ ...stored, status: "deferred", textOrigin: "official" }),
    "awaiting-explanation",
  );
  assert.equal(
    outcomeOf({ ...stored, billId: null, status: "skipped", textOrigin: null }),
    "not-stored",
  );
});

void test("checks back off from 15 minutes to two hours", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 50].map(recheckDelayMinutes),
    [15, 30, 60, 120, 120, 120],
  );
});
