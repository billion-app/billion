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
    caseEffect: null,
  },
  {
    date: "2026-12-10",
    plain: "The judge decided whether to pause the challenged action.",
    rawType: "Order on Motion for Preliminary Injunction",
    significance: "major",
    documentUrl: "https://ecf.dcd.uscourts.gov/doc1/9",
    caseEffect: null,
  },
  {
    date: "2026-12-05",
    plain: "A lawyer filed a notice.",
    rawType: "Notice",
    significance: "minor",
    documentUrl: null,
    caseEffect: null,
  },
  {
    date: "2026-12-01",
    plain: "Someone filed the lawsuit.",
    rawType: "Complaint",
    significance: "major",
    documentUrl: null,
    caseEffect: null,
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
      parties: {
        kind: "versus",
        first: "Wishnick",
        firstHasOthers: true,
        second: "U.S. Department of Commerce",
        secondHasOthers: true,
      },
      isAppeal: false,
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
  assert.match(
    html,
    /Wishnick and others are taking U\.S\. Department of Commerce and others to court\./,
  );
  assert.doesNotMatch(html, /doc1\/9|Open this filing/);
  assert.equal(html.match(/<a /g)?.length, 1);
  assert.match(
    html,
    /href="https:\/\/ecf\.dcd\.uscourts\.gov\/cgi-bin\/DktRpt\.pl\?1"/,
  );
  assert.match(html, /See the court&#x27;s own record/);
  assert.match(html, /asks for a PACER account and may charge a small fee/);
  assert.doesNotMatch(html, /Committee review|Becomes law/);
});

void test("a case with a closing step says it has ended", async () => {
  Object.assign(globalThis, { React });
  const { CourtTimelineCard } = await import("./court-timeline");
  const html = renderToStaticMarkup(
    React.createElement(CourtTimelineCard, {
      courtName: "U.S. District Court for the District of Columbia",
      caseNumber: "1:26-cv-02101",
      docketUrl: "https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1",
      hasEnded: true,
      steps: [
        {
          date: "2026-12-20",
          plain: "The court ended the case.",
          rawType: "Order of Dismissal",
          significance: "major",
          documentUrl: null,
          caseEffect: "closes",
        },
      ],
      accent: "#0891B2",
    }),
  );
  assert.match(html, /This case has ended/);
  assert.doesNotMatch(html, /still going on/);
});

void test("a court document with no brief says its summary is not ready", async () => {
  Object.assign(globalThis, { React });
  const { CourtSummaryPending } = await import("./court-timeline");
  const html = renderToStaticMarkup(React.createElement(CourtSummaryPending));
  assert.match(html, /plain-language summary is not ready yet/);
  assert.match(html, /Read the original/);
});
