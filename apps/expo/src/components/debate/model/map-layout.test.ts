import assert from "node:assert/strict";
import test from "node:test";

import { mapLinks, outlineMap } from "./map-layout";

const posts = [
  { id: "yes", parentId: null, kind: "argument", side: "yes" },
  { id: "no", parentId: null, kind: "argument", side: "no" },
  { id: "challenge", parentId: "yes", kind: "challenge", side: null },
  { id: "proof", parentId: "challenge", kind: "ask_proof", side: null },
  { id: "backing", parentId: "yes", kind: "back_up", side: null },
  { id: "orphan", parentId: "missing", kind: "challenge", side: null },
] as const;

void test("each post draws one line: arguments to the question, replies to their parent", () => {
  assert.deepEqual(
    mapLinks(posts.slice(0, 4)).map((link) => [
      link.fromId,
      link.toId,
      link.relation,
    ]),
    [
      ["yes", null, "yes"],
      ["no", null, "no"],
      ["challenge", "yes", "challenges"],
      ["proof", "challenge", "condition"],
    ],
  );
});

void test("the map reads as an outline: Yes then No, each reply under what it answers", () => {
  const outline = outlineMap(posts, mapLinks(posts));
  assert.deepEqual(
    outline.yes.map((row) => [row.id, row.depth, row.relation]),
    [
      ["yes", 1, "yes"],
      ["challenge", 2, "challenges"],
      ["proof", 3, "condition"],
      ["backing", 2, "supports"],
    ],
  );
  assert.deepEqual(
    outline.no.map((row) => row.id),
    ["no"],
  );
});

void test("a parent's line runs past a reply only while more replies follow", () => {
  const rows = new Map(
    outlineMap(posts, mapLinks(posts)).yes.map((row) => [row.id, row]),
  );
  // "challenge" has a later sibling, so the argument's column runs on past it
  // and past its own reply; "backing" is the last, so the column ends there.
  assert.deepEqual(rows.get("challenge")?.rails, [true]);
  assert.deepEqual(rows.get("proof")?.rails, [true, false]);
  assert.deepEqual(rows.get("backing")?.rails, [false]);
  assert.equal(rows.get("yes")?.hasReplies, true);
  assert.equal(rows.get("proof")?.hasReplies, false);
});

void test("a reply whose parent is missing is left off the map", () => {
  const outline = outlineMap(posts, mapLinks(posts));
  assert.ok(
    ![...outline.yes, ...outline.no].some((row) => row.id === "orphan"),
  );
});
