import assert from "node:assert/strict";
import test from "node:test";

import { splitLegacyBillArticle } from "./legacy-bill-sections";

test("first section leads and the rest are separate sections", () => {
  const layout = splitLegacyBillArticle(
    "# What This Means For You\nIf you live **here**, this helps.\n\n# Overview\nOne.\n\nTwo.\n\n# The Debate\nSides.",
  );
  assert.equal(layout?.lead?.title, "What This Means For You");
  assert.deepEqual(layout.lead.paragraphs, ["If you live here, this helps."]);
  assert.deepEqual(
    layout.rest.map((section) => section.title),
    ["Overview", "The Debate"],
  );
  assert.deepEqual(layout.rest[0]?.paragraphs, ["One.", "Two."]);
});

test("text without headings leads with the first paragraph", () => {
  const layout = splitLegacyBillArticle("One.\n\nTwo.\n\nThree.");
  assert.deepEqual(layout?.lead?.paragraphs, ["One."]);
  assert.deepEqual(layout.rest, [
    { title: "", paragraphs: ["Two.", "Three."] },
  ]);
  assert.equal(splitLegacyBillArticle("Just one paragraph.")?.rest.length, 0);
});

test("empty text returns null", () => {
  assert.equal(splitLegacyBillArticle(""), null);
  assert.equal(splitLegacyBillArticle("  \n "), null);
});

test("deeper headings, bold-line headings and a preamble are recognized", () => {
  const layout = splitLegacyBillArticle(
    "Intro line.\n\n## Overview\nBody.\n\n**The Debate:**\nSides.\n\n###### Tiny\nEnd.",
  );
  assert.deepEqual(layout?.lead?.paragraphs, ["Intro line."]);
  assert.deepEqual(
    layout.rest.map((section) => section.title),
    ["Overview", "The Debate", "Tiny"],
  );
});

test("empty sections are dropped", () => {
  const layout = splitLegacyBillArticle("# Empty\n\n# Real\nBody.");
  assert.equal(layout?.lead?.title, "Real");
  assert.equal(layout.rest.length, 0);
});
