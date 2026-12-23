import assert from "node:assert/strict";
import test from "node:test";

import type { LensData } from "./DualLens";
import {
  debateSectionIndex,
  lensArgues,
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

test("a lens argues when either side has a point", () => {
  assert.equal(lensArgues(lens), true);
  assert.equal(
    lensArgues({ ...lens, left: { stance: "Proponents argue", points: [] } }),
    false,
  );
  assert.equal(lensArgues(null), false);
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
