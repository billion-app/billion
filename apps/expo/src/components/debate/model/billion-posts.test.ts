import assert from "node:assert/strict";
import test from "node:test";

import type { BillionPost } from "./billion-posts";
import type { LensData } from "~/components/ui/DualLens";
import { billionPosts } from "./billion-posts";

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

test("a lens becomes one Billion post for each side, Yes first", () => {
  const [yes, no] = billionPosts({ kind: "lens", lens }) as [
    BillionPost,
    BillionPost,
  ];
  assert.equal(yes.side, "yes");
  assert.equal(no.side, "no");
  assert.deepEqual(yes.points[0]?.example, {
    fact: "A bridge fell in 2022.",
    relevance: "It hurt 10.",
  });
  assert.deepEqual(no.points[0]?.example, {
    fact: "Old fact.",
    relevance: null,
  });
});

test("each post keeps only the sources its points cite", () => {
  const [yes, no] = billionPosts({ kind: "lens", lens }) as [
    BillionPost,
    BillionPost,
  ];
  assert.deepEqual(
    yes.sources.map((s) => s.id),
    [1],
  );
  assert.deepEqual(
    no.sources.map((s) => s.id),
    [2],
  );
  assert.equal(yes.cited, true);
});

test("a side with no points has no post", () => {
  const posts = billionPosts({
    kind: "lens",
    lens: { ...lens, right: { stance: "Opponents", points: [] } },
  });
  assert.deepEqual(
    posts.map((p) => p.side),
    ["yes"],
  );
});

test("an older article's summary is one uncited post on neither side", () => {
  const [post, ...rest] = billionPosts({
    kind: "article",
    paragraphs: ["Supporters say yes.", "Critics say no."],
  }) as [BillionPost, ...BillionPost[]];
  assert.equal(rest.length, 0);
  assert.equal(post.side, null);
  assert.equal(post.cited, false);
  assert.equal(post.points.length, 2);
});

test("no summary means no posts", () => {
  assert.deepEqual(billionPosts(null), []);
});
