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

void test("the fold row stands in for the folded arguments, then follows them once open", () => {
  const args = [
    official("y1", "yes"),
    official("n1", "no"),
    official("n2", "no"),
    person("p1", "no"),
  ];
  const shape = (open: boolean) =>
    firstScreenRows(args, open).map((row) =>
      row.kind === "card" ? row.card.id : `fold ${row.count} ${row.open}`,
    );
  assert.deepEqual(shape(false), ["y1", "n1", "fold 1 false", "p1"]);
  assert.deepEqual(shape(true), ["y1", "n1", "n2", "fold 1 true", "p1"]);
});

void test("even official arguments have no fold row", () => {
  const rows = firstScreenRows(
    [official("y1", "yes"), official("n1", "no")],
    false,
  );
  assert.ok(rows.every((row) => row.kind === "card"));
});
