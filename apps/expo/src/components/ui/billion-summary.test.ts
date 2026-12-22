import assert from "node:assert/strict";
import test from "node:test";

import type { LensData } from "./DualLens";
import {
  billionSummary,
  debateSectionIndex,
  withoutDebateSection,
} from "./billion-summary";
import { splitLegacyBillArticle } from "./legacy-bill-sections";

const article =
  "## What This Means For You\nLead.\n\n## Overview\nWhat it does.\n\n## The Debate\nSupporters argue it is overdue.\n\nCritics question the cost.";
const lens: LensData = {
  framing: "proponent_opponent",
  left: {
    stance: "Proponents argue",
    points: [{ text: "Bridges are failing.", sourceIds: [1] }],
  },
  right: { stance: "Opponents counter", points: [] },
  sources: [{ id: 1, title: "Report", url: "https://example.org" }],
};

test("a cited lens is the summary even when the article has a debate", () => {
  assert.deepEqual(billionSummary({ lens, article }), { kind: "lens", lens });
});

test("without a lens the article's debate section is the summary", () => {
  assert.deepEqual(billionSummary({ lens: null, article }), {
    kind: "article",
    paragraphs: ["Supporters argue it is overdue.", "Critics question the cost."],
  });
});

test("a lens with no points on either side does not count", () => {
  const empty = {
    ...lens,
    left: { stance: "Proponents argue", points: [] },
  };
  assert.equal(billionSummary({ lens: empty, article })?.kind, "article");
});

test("a translation is read at the English section's place", () => {
  const translated =
    "## Qué significa\nIntro.\n\n## Resumen\nQué hace.\n\n## El debate\nLos partidarios dicen que llega tarde.";
  assert.deepEqual(
    billionSummary({ lens: null, article, translatedArticle: translated }),
    {
      kind: "article",
      paragraphs: ["Los partidarios dicen que llega tarde."],
    },
  );
});

test("no lens and no debate section means no summary", () => {
  assert.equal(
    billionSummary({ lens: null, article: "## Overview\nOnly this." }),
    null,
  );
  assert.equal(billionSummary({ lens: null, article: null }), null);
});

test("the legacy layout drops the section that opens the debate", () => {
  const layout = splitLegacyBillArticle(article);
  assert.ok(layout);
  const index = debateSectionIndex(layout, layout);
  assert.deepEqual(
    withoutDebateSection(layout, index).rest.map((s) => s.title),
    ["Overview"],
  );
  assert.equal(withoutDebateSection(layout, -1), layout);
});
