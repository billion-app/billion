import assert from "node:assert/strict";
import test from "node:test";

import type { CourtTimelineEntry } from "@acme/validators";

import { courtTimelineView, showsRawType } from "./court-timeline";

const step = (
  date: string,
  significance: CourtTimelineEntry["significance"],
  plain = `Step on ${date}`,
): CourtTimelineEntry => ({
  date,
  plain,
  rawType: "Order",
  significance,
  documentUrl: null,
});

const steps = [
  step("2026-12-20", "minor"),
  step("2026-12-10", "major"),
  step("2026-12-05", "minor"),
  step("2026-12-01", "major"),
];

void test("smaller steps wait behind a button, counted for its label", () => {
  const folded = courtTimelineView(steps, false);
  assert.deepEqual(
    folded.visible.map((entry) => entry.date),
    ["2026-12-10", "2026-12-01"],
  );
  assert.equal(folded.minorCount, 2);
  assert.equal(folded.canToggle, true);
});

void test("showing smaller steps keeps every step in date order", () => {
  assert.deepEqual(courtTimelineView(steps, true).visible, steps);
});

void test("a case with no major step shows its minor steps with no button", () => {
  const minorOnly = [step("2026-12-20", "minor"), step("2026-12-19", "minor")];
  const view = courtTimelineView(minorOnly, false);
  assert.deepEqual(view.visible, minorOnly);
  assert.equal(view.canToggle, false);
});

void test("a case with only major steps has no button", () => {
  const view = courtTimelineView([step("2026-12-01", "major")], false);
  assert.equal(view.canToggle, false);
  assert.equal(view.minorCount, 0);
});

void test("the court's own event name shows only when it adds something", () => {
  assert.equal(showsRawType(step("2026-12-01", "major")), true);
  assert.equal(
    showsRawType({
      ...step("2026-12-01", "minor", "Letter"),
      rawType: "Letter",
    }),
    false,
  );
});
