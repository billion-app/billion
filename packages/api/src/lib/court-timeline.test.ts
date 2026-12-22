import assert from "node:assert/strict";
import test from "node:test";

import { courtSourceDate } from "./content-source-date";
import { readerTranslationSource, sourceSegments } from "./content-translation";
import { courtTimelineView } from "./court-timeline";

const step = {
  date: "2026-12-10",
  plain: "The judge decided whether to pause the challenged action.",
  rawType: "Order on Motion for Preliminary Injunction",
  significance: "major" as const,
  documentUrl: null,
  caseEffect: null,
};
const row = {
  title: "Wishnick et al v. U.S. Department of Commerce et al",
  court: "U.S. District Court for the District of Columbia",
  caseNumber: "1:26-cv-02101",
  url: "https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1",
};

void test("a docket-feed case returns its stored steps, court, number and docket", () => {
  assert.deepEqual(
    courtTimelineView({ ...row, sourceKind: "docket_feed", timeline: [step] }),
    {
      courtName: row.court,
      caseNumber: row.caseNumber,
      docketUrl: row.url,
      parties: {
        kind: "versus",
        first: "Wishnick",
        firstHasOthers: true,
        second: "U.S. Department of Commerce",
        secondHasOthers: true,
      },
      isAppeal: false,
      steps: [step],
      hasEnded: false,
    },
  );
});

const ended = (timeline: unknown[]) =>
  courtTimelineView({ ...row, sourceKind: "docket_feed", timeline } as never)
    ?.hasEnded;
const closing = {
  ...step,
  plain: "The court ended the case.",
  caseEffect: "closes" as const,
};
const reopening = {
  ...step,
  plain: "The court reopened the case.",
  caseEffect: "reopens" as const,
};

void test("a case has ended when its newest step that opens or closes it closes it", () => {
  // Steps are stored newest first.
  assert.equal(ended([step]), false);
  assert.equal(ended([step, closing]), true);
  assert.equal(ended([reopening, closing]), false);
  assert.equal(ended([closing, reopening, closing]), true);
  assert.equal(ended([step, reopening, step, closing]), false);
});

void test("a row stored with only a closing flag still reads whether the case ended", () => {
  const { caseEffect: _effect, ...legacy } = step;
  assert.equal(ended([{ ...legacy, closes: true }]), true);
  assert.equal(ended([{ ...legacy, closes: false }]), false);
  assert.equal(ended([legacy]), false);
  assert.deepEqual(
    courtTimelineView({
      ...row,
      sourceKind: "docket_feed",
      timeline: [{ ...legacy, closes: true }] as never,
    })?.steps,
    [{ ...legacy, caseEffect: "closes" }],
  );
});

void test("a criminal docket number makes the parties a prosecution", () => {
  assert.deepEqual(
    courtTimelineView({
      ...row,
      title: "USA v. Flake et al",
      caseNumber: "1:26-cr-00123",
      sourceKind: "docket_feed",
      timeline: [step],
    })?.parties,
    { kind: "criminal", defendant: "Flake", defendantHasOthers: true },
  );
});

void test("a court document never gets a timeline, even if a column holds one", () => {
  assert.equal(
    courtTimelineView({ ...row, sourceKind: "document", timeline: [step] }),
    undefined,
  );
});

void test("a docket-feed case with no readable steps still returns its identity", () => {
  for (const timeline of [null, [], [{ date: "yesterday" }] as never])
    assert.deepEqual(
      courtTimelineView({ ...row, sourceKind: "docket_feed", timeline })?.steps,
      [],
    );
});

void test("a docket feed dates itself by its newest notice", () => {
  const filedDate = new Date("2026-12-20T15:00:00Z");
  assert.equal(
    courtSourceDate({ filedDate, url: row.url, sourceKind: "docket_feed" })
      ?.kind,
    "latestDocketEntry",
  );
});

void test("only the steps' plain words are sent for translation", () => {
  const detail = {
    title: "Doe v. Testing",
    description: "Latest: The judge decided.",
    articleContent: "text",
    originalContent: "text",
    courtTimeline: {
      courtName: row.court,
      caseNumber: row.caseNumber,
      docketUrl: row.url,
      steps: [step],
    },
  };
  assert.deepEqual(
    sourceSegments(readerTranslationSource(detail)).map(({ key }) => key),
    ["title", "description", "courtTimeline.steps.0.plain"],
  );
});
