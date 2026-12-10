import assert from "node:assert/strict";
import test from "node:test";

import type { KarmaFact } from "@acme/validators";
import {
  computeKarma,
  KARMA_POINTS,
  profileSkills,
  publicName,
  quoteMatches,
  splitSentences,
} from "@acme/validators";

const changed = (
  changerId: string,
  changerChecked: boolean,
  debateId = "d1",
): KarmaFact => ({
  type: "mind_changed",
  changerId,
  authorId: "author",
  debateId,
  changerChecked,
});

void test("a mind change counts once per person per debate, at the checked rate when either counted", () => {
  const karma = computeKarma("author", [
    changed("ally", false),
    changed("ally", true),
    changed("ally", true),
  ]);
  assert.equal(karma.mindsChanged, 1);
  assert.equal(karma.total, KARMA_POINTS.mindChangedByChecked);
});

void test("someone who hasn't passed the check still counts, for fewer points", () => {
  const karma = computeKarma("author", [changed("reader", false)]);
  assert.equal(karma.total, KARMA_POINTS.mindChangedByUnchecked);
});

void test("the same person in another debate counts again", () => {
  const karma = computeKarma("author", [
    changed("reader", true, "d1"),
    changed("reader", true, "d2"),
  ]);
  assert.equal(karma.mindsChanged, 2);
});

void test("nobody earns karma from themselves", () => {
  const karma = computeKarma("author", [
    changed("author", true),
    {
      type: "well_argued",
      reviewerId: "author",
      authorId: "author",
      debateId: "d1",
    },
    { type: "answered", askerId: "author", authorId: "author", debateId: "d1" },
  ]);
  assert.equal(karma.total, 0);
});

void test("changing your own mind is credit, never a loss", () => {
  const karma = computeKarma("me", [
    { type: "own_mind_changed", userId: "me", debateId: "d1" },
    { type: "own_mind_changed", userId: "me", debateId: "d1" },
  ]);
  assert.equal(karma.ownMindChanges, 1);
  assert.equal(karma.total, KARMA_POINTS.ownMindChanged);
});

void test("an ally asking again and again earns one answer's credit", () => {
  const karma = computeKarma("author", [
    { type: "answered", askerId: "ally", authorId: "author", debateId: "d1" },
    { type: "answered", askerId: "ally", authorId: "author", debateId: "d1" },
  ]);
  assert.equal(karma.total, KARMA_POINTS.answeredObligation);
});

void test("facts about other people don't count toward you", () => {
  const karma = computeKarma("author", [
    {
      type: "well_argued",
      reviewerId: "r",
      authorId: "someone-else",
      debateId: "d1",
    },
  ]);
  assert.equal(karma.total, 0);
});

void test("a quote must name exactly the characters it claims", () => {
  const text = "The tax will cost California $25 billion.";
  assert.ok(quoteMatches(text, { start: 4, end: 7, text: "tax" }));
  assert.ok(!quoteMatches(text, { start: 4, end: 7, text: "Tax" }));
  assert.ok(!quoteMatches(text, { start: 40, end: 60, text: "." }));
});

void test("sentences split stably, keeping closing quotes with their sentence", () => {
  assert.deepEqual(splitSentences('He said "no." Then he left! Why? Because'), [
    'He said "no."',
    "Then he left!",
    "Why?",
    "Because",
  ]);
});

void test("measure numbers and decimals don't end a sentence", () => {
  assert.deepEqual(
    splitSentences("Prop. 43 cuts $1.7 billion. It also sets No. 5 aside."),
    ["Prop. 43 cuts $1.7 billion.", "It also sets No. 5 aside."],
  );
});

void test("a public name never shows a full surname", () => {
  assert.equal(publicName("Priya Sharma"), "Priya S.");
  assert.equal(publicName("  maya   rose  reyes "), "maya R.");
  assert.equal(publicName("Cher"), "Cher");
  assert.equal(publicName("   "), "Someone");
});

void test("a finished check shows every skill to anyone; unfinished progress shows only to its owner", () => {
  const passed = ["check_the_source", "answer_the_point"] as const;
  assert.equal(
    profileSkills({ checkPassed: true, isYou: false, passed: [] }).length,
    5,
  );
  assert.deepEqual(
    profileSkills({ checkPassed: false, isYou: false, passed }),
    [],
  );
  assert.deepEqual(profileSkills({ checkPassed: false, isYou: true, passed }), [
    "answer_the_point",
    "check_the_source",
  ]);
});
