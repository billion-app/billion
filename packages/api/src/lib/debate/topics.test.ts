import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { TrillionGraph } from "@acme/validators";

process.env.POSTGRES_URL ??= "postgresql://127.0.0.1:1/unused_test";
const { flipsBySide, leadCrux, orderTopics, postActivity } =
  await import("./topics");

const graph = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../docs/evidence/455/prop40-graph.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as TrillionGraph;

const at = (minute: number) => new Date(Date.UTC(2026, 11, 22, 0, minute));
const topic = (key: string, number: string, minute: number | null) => ({
  key,
  source: { kind: "measure" as const, number },
  lastActivityAt: minute === null ? null : at(minute),
});

void test("a measure opens on the question its graph ranks first", () => {
  const ranked = structuredClone(graph);
  const cruxes = ranked.nodes.filter((n) => n.kind === "crux");
  assert.ok(cruxes.length > 1);
  for (const crux of cruxes) delete crux.highlight;
  assert.equal(leadCrux(ranked), cruxes[0]?.id);
  const last = cruxes.at(-1);
  assert.ok(last);
  last.highlight = { rank: 1, reason: "Weigh this first.", evidence: [] };
  assert.equal(leadCrux(ranked), last.id);
  assert.equal(leadCrux({ ...ranked, nodes: [] }), null);
});

void test("activity counts arguments and replies and names the latest writers", () => {
  const post = (kind: string, authorId: string | null, minute: number) => ({
    kind,
    authorId,
    createdAt: at(minute),
  });
  assert.deepEqual(
    postActivity([
      post("argument", null, 0),
      post("argument", "a", 1),
      post("challenge", "b", 2),
      post("proof", "a", 5),
      post("back_up", "c", 3),
      post("challenge", "d", 4),
    ]),
    {
      argumentCount: 2,
      replyCount: 4,
      writerIds: ["a", "d", "c"],
      lastActivityAt: at(5),
    },
  );
  assert.equal(postActivity([post("argument", null, 0)]).lastActivityAt, null);
});

void test("live debates lead, the rest follow by measure number, each once", () => {
  const ordered = orderTopics(
    [topic("older", "44", 1), topic("newer", "43", 2), topic("p2", "2", null)],
    [
      topic("p10", "10", null),
      topic("p2", "2", null),
      topic("p3", "3", null),
      topic("older", "44", null),
    ],
  );
  assert.deepEqual(
    ordered.map((t) => t.key),
    ["newer", "older", "p2", "p3", "p10"],
  );
});

void test("scores a mind change for the side it happened under", () => {
  const posts = [
    { id: "y", parentId: null, side: "yes" },
    { id: "n", parentId: null, side: "no" },
    { id: "r", parentId: "n", side: null },
  ];
  assert.deepEqual(
    flipsBySide(posts, [{ postId: "y" }, { postId: "r" }, { postId: "n" }]),
    { yes: 1, no: 2 },
  );
});
