import assert from "node:assert/strict";
import { test } from "node:test";

import type { Rankable, Signal } from "./feed-rank";
import { holdSeen, rankFeed, signalWeight } from "./feed-rank";

const NOW = Date.UTC(2026, 11, 24);
const item = (key: string, subject: string): Rankable => ({
  key,
  subject,
  lastActivityAt: null,
});
const items = [
  item("tax", "money"),
  item("homes", "housing"),
  item("vote", "voting"),
  item("rent", "housing"),
];
const signal = (
  kind: Signal["kind"],
  key: string,
  subject: string,
  extra: Partial<Signal> = {},
): Signal => ({ kind, key, subject, at: NOW - 1000, ...extra });
const keys = (signals: Signal[], list = items) =>
  rankFeed(list, signals, NOW).map((r) => r.key);

void test("keeps the ballot order before it has learned anything", () => {
  assert.deepEqual(keys([]), ["tax", "homes", "vote", "rent"]);
});

void test("reading about a subject lifts its other questions", () => {
  const order = keys([
    signal("expand", "homes", "housing"),
    signal("open", "homes", "housing"),
  ]);
  assert.deepEqual(order.slice(0, 2), ["homes", "rent"]);
});

void test("asking for less sinks a question", () => {
  assert.equal(keys([signal("less", "tax", "money")]).at(-1), "tax");
});

void test("a skim counts against, a long read for", () => {
  assert.ok(signalWeight(signal("dwell", "a", "b", { ms: 200 })) < 0);
  assert.equal(signalWeight(signal("dwell", "a", "b", { ms: 90_000 })), 4);
});

void test("recent interest beats older interest", () => {
  const order = keys([
    signal("open", "tax", "money", { at: NOW - 30 * 86_400_000 }),
    signal("open", "vote", "voting"),
  ]);
  assert.equal(order[0], "vote");
});

void test("keeps a place for something different", () => {
  const list = [
    item("h1", "housing"),
    item("h2", "housing"),
    item("h3", "housing"),
    item("h4", "housing"),
    item("h5", "housing"),
    item("h6", "housing"),
    item("h7", "housing"),
    item("w", "water"),
    item("m", "money"),
  ];
  const ranked = rankFeed(
    list,
    [signal("more", "h1", "housing"), signal("less", "m", "money")],
    NOW,
  );
  assert.equal(ranked.at(6)?.key, "w");
  assert.equal(ranked.at(6)?.reason, "different");
});

void test("what happens inside a debate lifts its subject", () => {
  const list = items.map((i) =>
    i.key === "rent" ? { ...i, debateId: "d1" } : i,
  );
  const order = keys([signal("reply", "debate:d1", "")], list);
  // The untouched question on the same subject leads, then the one replied to.
  assert.deepEqual(order.slice(0, 2), ["homes", "rent"]);
});

void test("questions already reached never move", () => {
  const ranked = rankFeed(items, [signal("write", "rent", "housing")], NOW);
  assert.deepEqual(
    holdSeen(ranked, ["tax", "vote"]).map((r) => r.key),
    ["tax", "vote", "homes", "rent"],
  );
});
