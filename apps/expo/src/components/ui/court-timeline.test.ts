import assert from "node:assert/strict";
import test from "node:test";

import type { CourtTimelineEntry } from "@acme/validators";

import { appTranslator } from "~/i18n/app-strings";
import { courtTimelineView, partiesLine, showsRawType } from "./court-timeline";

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

const wishnick = {
  kind: "versus" as const,
  first: "Wishnick",
  firstHasOthers: true,
  second: "U.S. Department of Commerce",
  secondHasOthers: true,
};
const sierra = {
  kind: "versus" as const,
  first: "Sierra Club",
  firstHasOthers: false,
  second: "FERC",
  secondHasOthers: false,
};

void test("the parties line reads in each language with the names as the court wrote them", () => {
  const en = appTranslator("en");
  assert.equal(
    partiesLine(wishnick, false, en),
    "Wishnick and others are taking U.S. Department of Commerce and others to court.",
  );
  assert.equal(
    partiesLine({ ...sierra, first: "Doe" }, false, en),
    "Doe is taking FERC to court.",
  );
  assert.equal(
    partiesLine(sierra, true, en),
    "Sierra Club and FERC are on opposite sides of this appeal.",
  );
  assert.equal(
    partiesLine(
      { kind: "in_re", subject: "Children's Health Defense" },
      true,
      en,
    ),
    "This case is about Children's Health Defense.",
  );
  assert.equal(
    partiesLine(wishnick, false, appTranslator("es")),
    "Wishnick y otros llevan a U.S. Department of Commerce y otros a los tribunales.",
  );
  assert.equal(
    partiesLine(sierra, true, appTranslator("zh")),
    "Sierra Club和FERC在这场上诉中是对立的双方。",
  );
});

void test("a caption that did not parse shows no parties line", () => {
  assert.equal(partiesLine(null, false, appTranslator("en")), null);
  assert.equal(partiesLine(undefined, true, appTranslator("en")), null);
});
