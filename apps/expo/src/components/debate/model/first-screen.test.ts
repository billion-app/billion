import assert from "node:assert/strict";
import test from "node:test";

import type { Side } from "@acme/validators";

import { firstScreen, firstScreenRows } from "./first-screen";

const official = (id: string, side: Side) => ({
  id,
  side,
  author: { kind: "official" },
});
const person = (id: string, side: Side) => ({
  id,
  side,
  author: { kind: "person" },
});
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

void test("uneven official arguments lead with one per side and fold the rest", () => {
  const shown = firstScreen([
    official("y1", "yes"),
    official("n1", "no"),
    official("n2", "no"),
    official("n3", "no"),
    person("p1", "yes"),
  ]);
  assert.deepEqual(ids(shown.lead), ["y1", "n1"]);
  assert.deepEqual(ids(shown.folded), ["n2", "n3"]);
  assert.deepEqual(ids(shown.people), ["p1"]);
});

void test("even official arguments all show, nothing folds", () => {
  const shown = firstScreen([
    official("y1", "yes"),
    official("n1", "no"),
    official("y2", "yes"),
    official("n2", "no"),
  ]);
  assert.deepEqual(ids(shown.lead), ["y1", "n1", "y2", "n2"]);
  assert.deepEqual(shown.folded, []);
});

void test("a side's only argument is never folded", () => {
  const shown = firstScreen([
    official("n1", "no"),
    official("n2", "no"),
    person("p1", "yes"),
    person("p2", "yes"),
  ]);
  assert.deepEqual(ids(shown.lead), ["n1"]);
  assert.deepEqual(ids(shown.folded), ["n2"]);
  assert.deepEqual(ids(shown.people), ["p1", "p2"]);
});

void test("people's arguments never fold", () => {
  const shown = firstScreen([person("p1", "no"), person("p2", "no")]);
  assert.deepEqual(ids(shown.people), ["p1", "p2"]);
  assert.deepEqual(shown.folded, []);
});

void test("one fold row carries the folded arguments between the lead and people's", () => {
  const rows = firstScreenRows([
    official("y1", "yes"),
    official("n1", "no"),
    official("n2", "no"),
    official("n3", "no"),
    person("p1", "no"),
  ]).map((row) =>
    row.kind === "card" ? row.card.id : `fold ${ids(row.cards).join(",")}`,
  );
  assert.deepEqual(rows, ["y1", "n1", "fold n2,n3", "p1"]);
});

void test("even official arguments have no fold row", () => {
  const rows = firstScreenRows([official("y1", "yes"), official("n1", "no")]);
  assert.ok(rows.every((row) => row.kind === "card"));
});
