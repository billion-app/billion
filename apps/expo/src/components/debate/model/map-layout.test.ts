import assert from "node:assert/strict";
import test from "node:test";

import { layoutMap, mapLinks } from "./map-layout";

const posts = [
  { id: "yes", parentId: null, kind: "argument", side: "yes" },
  { id: "no", parentId: null, kind: "argument", side: "no" },
  { id: "challenge", parentId: "yes", kind: "challenge", side: null },
  { id: "proof", parentId: "challenge", kind: "ask_proof", side: null },
] as const;

void test("each post draws one line: arguments to the question, replies to their parent", () => {
  assert.deepEqual(
    mapLinks(posts).map((link) => [link.fromId, link.toId, link.relation]),
    [
      ["yes", null, "yes"],
      ["no", null, "no"],
      ["challenge", "yes", "challenges"],
      ["proof", "challenge", "condition"],
    ],
  );
});

void test("Yes hangs left of the question and No right, replies one row lower", () => {
  const drawing = layoutMap(posts, mapLinks(posts), 390);
  const at = new Map(drawing.nodes.map((node) => [node.id, node]));
  assert.ok((at.get("yes")?.x ?? 0) < drawing.root.x);
  assert.ok((at.get("no")?.x ?? 0) > drawing.root.x);
  assert.equal(at.get("challenge")?.depth, 2);
  assert.equal(at.get("proof")?.depth, 3);
});
