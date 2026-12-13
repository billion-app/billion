import assert from "node:assert/strict";
import test from "node:test";

import type { LinkShape } from "./debate-map";
import {
  ageOf,
  layoutMap,
  linksInto,
  repliersUnder,
  similarClaims,
  takeTurns,
} from "./debate-map";

const link = (
  fromId: string,
  toId: string | null,
  relation: LinkShape["relation"],
): LinkShape => ({ id: `${fromId}>${toId}`, fromId, toId, relation });

const claims = ["a", "b", "c", "d"].map((id) => ({ id }));
const links = [
  link("b", null, "no"),
  link("a", null, "yes"),
  link("c", "a", "challenges"),
  link("d", "a", "supports"),
  // The same claim used a second time.
  link("d", "b", "challenges"),
];

void test("links follow the server's ranking of their claims", () => {
  assert.deepEqual(
    linksInto(links, claims, null).map((l) => l.fromId),
    ["a", "b"],
  );
  assert.deepEqual(
    linksInto(links, claims, "a", ["challenges"]).map((l) => l.fromId),
    ["c"],
  );
});

void test("the two answers take turns", () => {
  assert.deepEqual(takeTurns(["y1", "y2", "y3"], ["n1"]), [
    "y1",
    "n1",
    "y2",
    "y3",
  ]);
});

void test("a map draws each claim once and keeps every use as a line", () => {
  const drawing = layoutMap(claims, links, 390);
  assert.deepEqual(drawing.nodes.map((n) => n.id).sort(), ["a", "b", "c", "d"]);
  assert.equal(drawing.edges.length, links.length);
  assert.deepEqual(
    drawing.edges.filter((e) => e.cross).map((e) => e.id),
    ["d>b"],
  );
  const node = (id: string) => drawing.nodes.find((n) => n.id === id);
  assert.ok((node("a")?.x ?? 0) < drawing.root.x, "yes sits to the left");
  assert.ok((node("b")?.x ?? 0) > drawing.root.x, "no sits to the right");
  for (const { x, y } of drawing.nodes) {
    assert.ok(x > 0 && x < drawing.width && y > 0 && y < drawing.height);
  }
});

void test("a long chain grows down the page, never off its sides", () => {
  const ids = ["a", "b", "c", "d", "e", "f"];
  const chain = ids.map((id, i) =>
    i ? link(id, ids[i - 1] ?? null, "challenges") : link(id, null, "yes"),
  );
  const drawing = layoutMap(
    ids.map((id) => ({ id })),
    chain,
    390,
  );
  assert.equal(drawing.width, 390);
  assert.ok(drawing.height > 500);
});

void test("a circle of challenges still lays out", () => {
  const circle = [
    link("a", null, "yes"),
    link("b", "a", "challenges"),
    link("a", "b", "challenges"),
  ];
  assert.equal(layoutMap(claims.slice(0, 2), circle, 390).nodes.length, 2);
});

void test("similar claims need several telling words in common", () => {
  const written = [
    {
      id: "1",
      kind: "point" as const,
      body: "Small websites cannot afford identity verification vendors",
    },
    {
      id: "2",
      kind: "point" as const,
      body: "Parents already have device controls",
    },
  ];
  assert.deepEqual(
    similarClaims(
      "Identity verification costs too much for small websites",
      written,
    ).map((c) => c.id),
    ["1"],
  );
  assert.deepEqual(similarClaims("websites", written), []);
});

void test("ages are short", () => {
  const now = new Date("2026-11-30T12:00:00Z");
  assert.deepEqual(ageOf(new Date("2026-11-30T11:59:40Z"), now), {
    unit: "now",
    count: 0,
  });
  assert.deepEqual(ageOf(new Date("2026-11-28T12:00:00Z"), now), {
    unit: "days",
    count: 2,
  });
});

void test("repliers under a claim are the nearest first, then the oldest, each once", () => {
  const at = (day: number) => new Date(2026, 0, day);
  const reply = (
    person: string | null,
    toId: string,
    day: number,
    claimId?: string,
  ) => ({ toId, claimId, at: at(day), person, face: person });
  const answers = [
    reply("jordan", "devons", 2, "jordans"),
    reply("sam", "root", 5, "sams"),
    reply("devon", "root", 3, "devons"),
    // A request for proof is a reply, though not a claim.
    reply("maya", "root", 4),
    // Devon again, deeper down, and a reply whose writer is gone.
    reply("devon", "sams", 6, "devons2"),
    reply(null, "root", 1, "removed"),
    reply("priya", "elsewhere", 1, "priyas"),
    // A claim placed under its own reply must not loop.
    reply("alex", "jordans", 7, "root"),
  ];
  assert.deepEqual(repliersUnder("root", answers), [
    "devon",
    "maya",
    "sam",
    "jordan",
  ]);
  assert.deepEqual(repliersUnder("priyas", answers), []);
});
