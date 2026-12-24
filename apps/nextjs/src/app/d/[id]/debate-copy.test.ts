import assert from "node:assert/strict";
import test from "node:test";

import type { SharedDebate } from "./debate-copy";
import {
  challengedArgument,
  clampQuote,
  debateIdFromSegment,
  debatePage,
} from "./debate-copy";

const URL_GUIDE = "https://voterguide.sos.ca.gov/prop40";

const official = (side: "yes" | "no", body: string, url = URL_GUIDE) => ({
  id: `o-${side}`,
  side,
  body,
  removed: false,
  responseCount: 3,
  author: {
    kind: "official" as const,
    name: side === "yes" ? "Prop 40 supporters" : "Prop 40 opponents",
    via: "official voter guide",
    url,
  },
});

const person = (side: "yes" | "no" | null, removed = false) => ({
  id: `p-${side}-${String(removed)}`,
  side,
  body: "An argument.",
  removed,
  responseCount: 0,
  author: { kind: "person" as const, id: "u", name: "Devon K.", isYou: false },
});

const view = (args: unknown[]) =>
  ({
    id: "d1",
    question: "Would Prop 40 bring California money, or cost it?",
    measure: {
      number: "40",
      title: "Billionaire tax",
      electionDate: "2026-11-03",
    },
    arguments: args,
  }) as unknown as SharedDebate;

void test("the page shows both official sides with one shared source", () => {
  const page = debatePage(
    view([
      official("no", "It costs $25 billion."),
      official("yes", "It raises $100 billion."),
    ]),
    320,
  );
  assert.ok(page.sides);
  assert.equal(page.sides.yes.quote, "It raises $100 billion.");
  assert.equal(page.sides.no.quote, "It costs $25 billion.");
  assert.deepEqual(page.sources, [
    { via: "official voter guide", url: URL_GUIDE },
  ]);
});

void test("a lone official side is not shown as if it were the debate", () => {
  const page = debatePage(view([official("yes", "It raises money.")]), 320);
  assert.equal(page.sides, null);
  assert.deepEqual(page.sources, []);
});

void test("people's arguments are counted per side, for both sides", () => {
  const page = debatePage(
    view([
      official("yes", "Yes."),
      official("no", "No."),
      person("yes"),
      person("yes"),
      person("no"),
      person("no", true),
      person(null),
    ]),
    320,
  );
  assert.deepEqual(page.peopleArguments, { yes: 2, no: 1 });
});

void test("both quotes share one length budget", () => {
  const long = "word ".repeat(100);
  const page = debatePage(
    view([official("yes", long), official("no", long)]),
    120,
  );
  assert.equal(page.sides?.yes.quote, page.sides?.no.quote);
  assert.ok((page.sides?.yes.quote.length ?? 0) <= 121);
  assert.equal(clampQuote("“A whole quote.”", 50), "A whole quote.");
});

void test("only a debate id opens a page", () => {
  assert.equal(
    debateIdFromSegment("0B6F7C1E-2D1A-4A5B-9C3D-1E2F3A4B5C6D"),
    "0b6f7c1e-2d1a-4a5b-9c3d-1e2f3a4b5c6d",
  );
  assert.equal(debateIdFromSegment("prop-40"), null);
});

void test("a challenge shows only an argument this debate still has", () => {
  const debate = view([person("yes"), person("no", true)]);
  assert.equal(
    challengedArgument(debate, "p-yes-false", 320)?.name,
    "Devon K.",
  );
  assert.equal(challengedArgument(debate, "p-no-true", 320), null);
  assert.equal(challengedArgument(debate, "elsewhere", 320), null);
  assert.equal(challengedArgument(debate, undefined, 320), null);
});

void test("a challenge on Billion's post is signed Billion", () => {
  const post = {
    ...official("yes", "It costs less."),
    author: { kind: "billion" },
  };
  assert.equal(challengedArgument(view([post]), "o-yes", 320)?.name, "Billion");
});
