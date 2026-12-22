import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { courtRecordKind } from "./court-record";

const timeline = {
  courtName: "U.S. District Court for the District of Columbia",
  caseNumber: "1:26-cv-02101",
  docketUrl: "https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1",
  parties: {
    kind: "versus" as const,
    first: "Sierra Club",
    firstHasOthers: false,
    second: "FERC",
    secondHasOthers: false,
  },
  isAppeal: false,
  hasEnded: false,
  steps: ["12-20", "12-10", "12-05", "12-01"].map((day) => ({
    date: `2026-${day}`,
    plain: `Step on ${day}.`,
    rawType: "Order",
    significance: "major" as const,
    documentUrl: "https://ecf.dcd.uscourts.gov/doc1/9",
    caseEffect: null,
  })),
};

void test("a watched case is a timeline and an unexplained document is not ready", () => {
  assert.equal(
    courtRecordKind({
      type: "court_case",
      isAIGenerated: false,
      courtTimeline: timeline,
    }),
    "timeline",
  );
  assert.equal(
    courtRecordKind({ type: "court_case", isAIGenerated: false }),
    "not_ready",
  );
});

void test("an explained case, and anything that is not a case, keeps the usual page", () => {
  assert.equal(
    courtRecordKind({ type: "court_case", isAIGenerated: true }),
    null,
  );
  assert.equal(
    courtRecordKind({
      type: "court_case",
      isAIGenerated: false,
      courtBrief: {},
    }),
    null,
  );
  assert.equal(courtRecordKind({ type: "bill", isAIGenerated: false }), null);
});

void test("the share page shows the parties and the latest steps, never raw text or links", async () => {
  Object.assign(globalThis, { React });
  const { CourtRecord } = await import("./court-record");
  const html = renderToStaticMarkup(
    React.createElement(CourtRecord, {
      kind: "timeline",
      timeline,
      language: "en",
      accent: "#0891B2",
    }),
  );
  assert.match(html, /Sierra Club is taking FERC to court\./);
  assert.match(html, /Step on 12-20\./);
  assert.match(html, /Step on 12-05\./);
  assert.doesNotMatch(html, /Step on 12-01\./);
  assert.doesNotMatch(html, /doc1\/9|Order|href/);
  assert.match(html, /Billion has not read the documents/);
});

void test("another language keeps the steps and leaves the English parties line out", async () => {
  Object.assign(globalThis, { React });
  const { CourtRecord } = await import("./court-record");
  const html = renderToStaticMarkup(
    React.createElement(CourtRecord, {
      kind: "timeline",
      timeline,
      language: "es",
      accent: "#0891B2",
    }),
  );
  assert.doesNotMatch(html, /taking FERC/);
  assert.match(html, /Los pasos principales hasta ahora/);
});

void test("the share page leads with major steps over a newer minor one", async () => {
  Object.assign(globalThis, { React });
  const { CourtRecord } = await import("./court-record");
  const html = renderToStaticMarkup(
    React.createElement(CourtRecord, {
      kind: "timeline",
      timeline: {
        ...timeline,
        steps: [
          ...timeline.steps.slice(0, 1).map((step) => ({
            ...step,
            plain: "Letter",
            significance: "minor" as const,
          })),
          ...timeline.steps.slice(1),
        ],
      },
      language: "en",
      accent: "#0891B2",
    }),
  );
  assert.doesNotMatch(html, /Letter/);
  assert.match(html, /Step on 12-01\./);
});

void test("a document nobody has explained says so and shows no court text", async () => {
  Object.assign(globalThis, { React });
  const { CourtRecord } = await import("./court-record");
  const html = renderToStaticMarkup(
    React.createElement(CourtRecord, {
      kind: "not_ready",
      language: "en",
      accent: "#0891B2",
    }),
  );
  assert.match(html, /plain-language summary is not ready yet/);
});

void test("an ended case's share page stops saying its steps are only so far", async () => {
  Object.assign(globalThis, { React });
  const { CourtRecord } = await import("./court-record");
  const render = (language: "en" | "es" | "zh") =>
    renderToStaticMarkup(
      React.createElement(CourtRecord, {
        kind: "timeline",
        timeline: { ...timeline, hasEnded: true },
        language,
        accent: "#0891B2",
      }),
    );
  assert.match(render("en"), /This case has ended\. The main steps/);
  assert.doesNotMatch(render("en"), /so far/);
  assert.match(render("es"), /Este caso terminó\. Los pasos principales/);
  assert.match(render("zh"), /此案已结束。主要步骤/);
});
