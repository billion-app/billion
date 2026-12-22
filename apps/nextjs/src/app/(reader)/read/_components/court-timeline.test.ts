import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { CourtTimelineEntry } from "@acme/validators";

const steps: CourtTimelineEntry[] = [
  {
    date: "2026-12-20",
    plain: "The two sides told the judge where the case stands.",
    rawType: "Status Report",
    significance: "minor",
    documentUrl: null,
  },
  {
    date: "2026-12-10",
    plain: "The judge decided whether to pause the challenged action.",
    rawType: "Order on Motion for Preliminary Injunction",
    significance: "major",
    documentUrl: "https://ecf.dcd.uscourts.gov/doc1/9",
  },
  {
    date: "2026-12-05",
    plain: "A lawyer filed a notice.",
    rawType: "Notice",
    significance: "minor",
    documentUrl: null,
  },
  {
    date: "2026-12-01",
    plain: "Someone filed the lawsuit.",
    rawType: "Complaint",
    significance: "major",
    documentUrl: null,
  },
];

void test("a case with no brief opens on its major steps, with smaller steps behind a count", async () => {
  Object.assign(globalThis, { React });
  const { CourtTimelineCard } = await import("./court-timeline");
  const html = renderToStaticMarkup(
    React.createElement(CourtTimelineCard, {
      courtName: "U.S. District Court for the District of Columbia",
      caseNumber: "1:26-cv-02101",
      docketUrl: "https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1",
      steps,
      accent: "#0891B2",
    }),
  );
  assert.match(html, /This case is still going on/);
  assert.match(
    html,
    /U\.S\. District Court for the District of Columbia · 1:26-cv-02101/,
  );
  assert.match(html, /Dec 10, 2026/);
  assert.match(html, /The judge decided whether to pause/);
  assert.match(html, /Show 2 smaller steps/);
  assert.doesNotMatch(html, /told the judge where the case stands/);
  assert.match(html, /href="https:\/\/ecf\.dcd\.uscourts\.gov\/doc1\/9"/);
  assert.match(html, /Open the court&#x27;s docket/);
  assert.doesNotMatch(html, /Committee review|Becomes law/);
});

void test("a court document with no brief says its summary is not ready", async () => {
  Object.assign(globalThis, { React });
  const { CourtSummaryPending } = await import("./court-timeline");
  const html = renderToStaticMarkup(React.createElement(CourtSummaryPending));
  assert.match(html, /plain-language summary is not ready yet/);
  assert.match(html, /Read the original/);
});
