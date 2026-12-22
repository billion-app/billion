import assert from "node:assert/strict";
import test from "node:test";

import type { CourtTimelineEntry } from "@acme/validators";

import { appTranslator } from "~/i18n/app-strings";
import {
  courtPendingSpeech,
  courtTimelineSpeech,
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

void test("a prosecution says who the government charged, in each language", () => {
  const flake = {
    kind: "criminal" as const,
    defendant: "Flake",
    defendantHasOthers: false,
  };
  assert.equal(
    partiesLine(flake, false, appTranslator("en")),
    "The U.S. government charged Flake with a crime.",
  );
  assert.equal(
    partiesLine(
      { ...flake, defendantHasOthers: true },
      false,
      appTranslator("en"),
    ),
    "The U.S. government charged Flake and others with a crime.",
  );
  assert.equal(
    partiesLine(flake, false, appTranslator("es")),
    "El gobierno de EE. UU. acusó a Flake de un delito.",
  );
  assert.equal(
    partiesLine(flake, false, appTranslator("zh")),
    "美国政府指控Flake犯罪。",
  );
});

void test("the heading says a case is still going on only until a step ends it", () => {
  const en = appTranslator("en");
  assert.match(timelineHeading(false, en), /still going on/);
  assert.doesNotMatch(timelineHeading(true, en), /going on/);
  assert.match(timelineHeading(true, en), /has ended/);
  assert.notEqual(
    timelineHeading(true, appTranslator("es")),
    timelineHeading(false, appTranslator("es")),
  );
  assert.notEqual(
    timelineHeading(true, appTranslator("zh")),
    timelineHeading(false, appTranslator("zh")),
  );
});

void test("Listen reads the parties, the heading and each step's date and plain words", () => {
  const spoken = courtTimelineSpeech(
    {
      parties: sierra,
      isAppeal: false,
      hasEnded: false,
      steps: [
        {
          ...step("2026-12-10", "major", "The court ended the case."),
          rawType: "Order of Dismissal",
          documentUrl: "https://ecf.dcd.uscourts.gov/doc1/9",
        },
      ],
    },
    appTranslator("en"),
    (value, options) =>
      new Date(value).toLocaleDateString("en-US", {
        ...options,
        timeZone: "UTC",
      }),
  );
  assert.deepEqual(spoken, [
    "Sierra Club is taking FERC to court.",
    "This case is still going on. Here's what has happened so far.",
    "December 10, 2026: The court ended the case.",
  ]);
  assert.doesNotMatch(spoken.join(" "), /Order of Dismissal|https?:/);
});

void test("Listen says the court has posted nothing when a case has no steps", () => {
  assert.deepEqual(
    courtTimelineSpeech(
      { parties: null, steps: [] },
      appTranslator("en"),
      String,
    ),
    [
      "This case is still going on. Here's what has happened so far.",
      "The court has not posted a step we can show yet.",
    ],
  );
});

void test("Listen says a document is not explained yet instead of reading it", () => {
  assert.deepEqual(courtPendingSpeech(appTranslator("en")), [
    "The plain-language summary is not ready yet.",
    "Billion has not finished explaining this court record in plain words. The court's own text is still there to read.",
  ]);
});
