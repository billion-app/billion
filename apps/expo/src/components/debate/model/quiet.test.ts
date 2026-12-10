import assert from "node:assert/strict";
import test from "node:test";

import type { QuietLine } from "./thread";
import { settledSummary, shownSignals, threadItems } from "./quiet";
import { threadRows } from "./thread";

void test("the signal line shows only the parts that are not zero", () => {
  assert.equal(shownSignals({ mindChanges: 0, wellArgued: { yes: 0 } }), null);
  assert.deepEqual(shownSignals({ mindChanges: 1, wellArgued: { yes: 0 } }), {
    mindChanges: 1,
    wellArguedYes: 0,
  });
  assert.deepEqual(shownSignals({ mindChanges: 0, wellArgued: { yes: 2 } }), {
    mindChanges: 0,
    wellArguedYes: 2,
  });
});

void test("settled requests merge into counts and keep missing proof visible", () => {
  const lines: QuietLine[] = [
    { kind: "noProof", id: "a" },
    { kind: "conditionAccepted", id: "b", text: "Only if turnout is high" },
    { kind: "conditionAccepted", id: "c", text: "Only if courts agree" },
    { kind: "challengeAccepted", id: "d", name: "Sam" },
  ];
  assert.deepEqual(settledSummary(lines), {
    noProof: true,
    conditions: 2,
    challenges: 1,
  });
  assert.equal(settledSummary([]), null);
});

const reply = (id: string, postId: string, isRoot: boolean) => ({
  id,
  kind: "challenge" as const,
  body: "b",
  removed: false,
  resolution: null,
  author: { kind: "person", name: id.toUpperCase() },
  target: { postId, name: "", isRoot },
});

void test("replies you owe sit under one header, the rest keep their order", () => {
  const replies = [
    reply("a", "root", true),
    reply("b", "a", false),
    reply("c", "root", true),
    reply("d", "root", true),
  ];
  const rows = threadRows(replies, "root");
  const items = threadItems(rows, (r) => r.id === "a" || r.id === "d");
  assert.deepEqual(
    items.map((i) =>
      i.type === "waiting"
        ? `waiting ${i.count}`
        : i.type === "others"
          ? "others"
          : i.row.reply.id,
    ),
    ["waiting 2", "a", "d", "others", "b", "c"],
  );
  const b = items.find((i) => i.type === "row" && i.row.reply.id === "b");
  assert.equal(b?.type === "row" && b.row.answers, "A");
});

void test("when everything is owed there is no header for the rest", () => {
  const rows = threadRows([reply("a", "root", true)], "root");
  assert.deepEqual(
    threadItems(rows, () => true).map((i) => i.type),
    ["waiting", "row"],
  );
});

void test("with nothing owed the thread has no header", () => {
  const rows = threadRows([reply("a", "root", true)], "root");
  assert.deepEqual(
    threadItems(rows, () => false).map((i) => i.type),
    ["row"],
  );
});
