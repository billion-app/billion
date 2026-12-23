import assert from "node:assert/strict";
import test from "node:test";

import { billionPostBody } from "@acme/validators";

import type { LensData } from "~/components/ui/DualLens";
import { billionText, billionTextFromBody } from "./billion-posts";

const lens: LensData = {
  framing: "proponent_opponent",
  left: {
    stance: "Proponents argue",
    points: [
      {
        text: "Bridges are failing.",
        example: { fact: "A bridge fell in 2022.", relevance: "It hurt 10." },
        sourceIds: [1],
      },
      { text: "Repairs now cost less.", sourceIds: [] },
    ],
  },
  right: {
    stance: "Opponents counter",
    points: [
      { text: "It costs too much.", example: "Old fact.", sourceIds: [2] },
    ],
  },
  sources: [
    { id: 1, title: "Report", url: "https://example.org/1" },
    { id: 2, title: "Budget", url: "https://example.org/2" },
    { id: 3, title: "Unused", url: "https://example.org/3" },
  ],
};

test("Yes reads the proponents' side and No the opponents'", () => {
  assert.equal(
    billionText(lens, "yes")?.points[0]?.text,
    "Bridges are failing.",
  );
  assert.equal(billionText(lens, "no")?.points[0]?.text, "It costs too much.");
});

test("examples keep their fact and, when given, why it matters", () => {
  assert.deepEqual(billionText(lens, "yes")?.points[0]?.example, {
    fact: "A bridge fell in 2022.",
    relevance: "It hurt 10.",
  });
  assert.deepEqual(billionText(lens, "no")?.points[0]?.example, {
    fact: "Old fact.",
    relevance: null,
  });
});

test("each side keeps only the sources its points cite", () => {
  assert.deepEqual(
    billionText(lens, "yes")?.sources.map((s) => s.id),
    [1],
  );
  assert.equal(billionText(lens, "yes")?.cited, true);
});

test("the text is the server's body, so quotes land on the same words", () => {
  const yes = billionText(lens, "yes");
  assert.ok(yes);
  assert.equal(
    yes.body,
    billionPostBody([
      { text: "Bridges are failing." },
      { text: "Repairs now cost less." },
    ]),
  );
  assert.deepEqual(
    billionTextFromBody(yes.body).points.map((p) => p.text),
    ["Bridges are failing.", "Repairs now cost less."],
  );
});

test("a side with no points, or no lens, has no words", () => {
  assert.equal(
    billionText({ ...lens, right: { stance: "", points: [] } }, "no"),
    null,
  );
  assert.equal(billionText(null, "yes"), null);
});

test("old summaries missing a side or a point's text don't break the post", () => {
  const old = {
    framing: "left_right",
    left: { stance: "", points: ["A bare point.", { sourceIds: [1] }] },
    sources: [],
  } as unknown as LensData;
  assert.deepEqual(
    billionText(old, "yes")?.points.map((p) => p.text),
    ["A bare point."],
  );
  assert.equal(billionText(old, "no"), null);
});
