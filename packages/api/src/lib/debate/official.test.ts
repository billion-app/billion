import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { TrillionGraph } from "@acme/validators";
import { quoteAppearsIn } from "@acme/validators";

import { faithfulSplit } from "./ai";
import {
  capturedSourceQuote,
  cruxQuestion,
  officialArgumentsUnder,
  sourcePassages,
} from "./official";

const graph = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../docs/evidence/455/prop40-graph.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as TrillionGraph;
const ARGUMENTS_URL =
  "https://voterguide.sos.ca.gov/propositions/40/arguments-rebuttals.htm";

void test("a disputed question's official arguments are the ballot arguments under it, both sides alike", () => {
  const official = officialArgumentsUnder(graph, "x-revenue");
  assert.deepEqual(
    official.map((o) => [o.nodeId, o.side, o.official.name]),
    [
      ["a-100b", "yes", "Prop 40 supporters"],
      ["a-25b", "no", "Prop 40 opponents"],
    ],
  );
  for (const o of official) {
    assert.deepEqual(
      { via: o.official.via, url: o.official.url },
      { via: "official voter guide", url: ARGUMENTS_URL },
    );
  }
  assert.ok(
    official[0]?.body.startsWith("It will raise about $100 billion to replace"),
  );
  // The LAO analysis weighs in too, but it is evidence, not an argument.
  assert.ok(!official.some((o) => o.nodeId === "l-revenue"));
});

void test("a rebuttal is seeded under the question it answers", () => {
  assert.deepEqual(
    officialArgumentsUnder(graph, "x-expand").map((o) => [o.nodeId, o.side]),
    [
      ["a-expand", "no"],
      ["a-only", "yes"],
      ["a-retire", "no"],
    ],
  );
  assert.equal(
    cruxQuestion(graph, "x-fair"),
    "Is it fair to tax wealth instead of income?",
  );
  assert.equal(cruxQuestion(graph, "a-only"), null);
});

void test("with no search words, the passages offered are the graph's cited quotes with their sections", () => {
  const passages = sourcePassages(graph, undefined);
  assert.equal(passages.length, 20);
  const law = passages.find((p) => p.sourceId === "law-40");
  assert.match(law?.label ?? "", /^Prop 40.s text, §\d{5}\(/);
});

void test("searched passages hold every word and can be quoted back as checked", () => {
  const passages = sourcePassages(graph, "nurses teachers firefighters");
  assert.ok(passages.length > 0);
  for (const p of passages) {
    assert.match(p.text.toLowerCase(), /nurses/);
    const source = graph.sources.find((s) => s.id === p.sourceId);
    assert.ok(source && quoteAppearsIn(source.snapshot, p.text), p.text);
    const quote = capturedSourceQuote(graph, p.sourceId, p.text);
    assert.equal(quote?.check, "checked");
    assert.equal(quote.label, p.label);
  }
});

void test("words that are not in the captured document are not shown as checked", () => {
  assert.equal(
    capturedSourceQuote(
      graph,
      "law-40",
      "Billionaires must pay a ninety percent tax forever.",
    ),
    null,
  );
});

void test("Billion's step split may not bring numbers the argument never used", () => {
  const body = "It will raise about $100 billion. The money goes to clinics.";
  assert.equal(
    faithfulSplit(body, [
      "It raises $100 billion.",
      "The money goes to clinics.",
      "So vote for clinics.",
    ]),
    true,
  );
  assert.equal(
    faithfulSplit(body, [
      "It raises $120 billion.",
      "The money goes to clinics.",
      "So vote for clinics.",
    ]),
    false,
  );
  assert.equal(faithfulSplit(body, ["Only a conclusion."]), false);
});
