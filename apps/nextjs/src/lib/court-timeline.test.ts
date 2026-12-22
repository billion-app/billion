import assert from "node:assert/strict";
import test from "node:test";

import type { CourtTimelineEntry } from "@acme/validators";

import {
  courtTimelineView,
  partiesLine,
  showsRawType,
  timelineHeading,
} from "./court-timeline";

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
  caseEffect: null,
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

void test("the parties line names who is on each side, and nothing when the caption did not parse", () => {
  const versus = (
    first: string,
    second: string,
    firstHasOthers = false,
    secondHasOthers = false,
  ) => ({
    kind: "versus" as const,
    first,
    firstHasOthers,
    second,
    secondHasOthers,
  });
  assert.equal(
    partiesLine(
      versus("Wishnick", "U.S. Department of Commerce", true, true),
      false,
    ),
    "Wishnick and others are taking U.S. Department of Commerce and others to court.",
  );
  assert.equal(
    partiesLine(versus("Securities and Exchange Commission", "Asudani"), false),
    "Securities and Exchange Commission is taking Asudani to court.",
  );
  assert.equal(
    partiesLine(versus("Sierra Club", "FERC"), true),
    "Sierra Club and FERC are on opposite sides of this appeal.",
  );
  assert.equal(
    partiesLine({ kind: "in_re", subject: "Children's Health Defense" }, true),
    "This case is about Children's Health Defense.",
  );
  assert.equal(partiesLine(null, false), null);
  assert.equal(partiesLine(undefined, true), null);
});

void test("a prosecution says who the government charged", () => {
  const flake = {
    kind: "criminal" as const,
    defendant: "Flake",
    defendantHasOthers: false,
  };
  assert.equal(
    partiesLine(flake, false),
    "The U.S. government charged Flake with a crime.",
  );
  assert.equal(
    partiesLine({ ...flake, defendantHasOthers: true }, false),
    "The U.S. government charged Flake and others with a crime.",
  );
});

void test("the heading says a case is still going on only until a step ends it", () => {
  assert.match(timelineHeading(false), /still going on/);
  assert.match(timelineHeading(true), /has ended/);
});
