import assert from "node:assert/strict";
import test from "node:test";

import { contentProblem, isAbusive } from "./content-check";
import { overLimit, WRITE_LIMITS } from "./rules";

void test("slurs and threats are refused, also when disguised", () => {
  for (const text of [
    "Only a retard would vote yes.",
    "You absolute b1tch, read the bill.",
    "kill yourself",
    "I will find you after the vote.",
    "I'll find you after the vote.",
    "I’ll find you after the vote.",
    "Hope you die before November.",
  ])
    assert.equal(isAbusive(text), true, text);
});

void test("calling the reader a name is refused, however it is typed", () => {
  for (const text of [
    "You’re a dumb idiot",
    "You're a dumb idiot",
    "you are so stupid",
    "ur a moron",
    "Read the bill, you absolute idiot.",
  ])
    assert.equal(isAbusive(text), true, text);
});

void test("harsh words about a claim, or an insult being quoted, pass", () => {
  for (const text of [
    "That is a stupid rule and here is why.",
    "You are not stupid, but this number is wrong.",
    "Calling you a moron doesn't answer the point.",
    "You are losing the argument on cost.",
    "You're right that the dumb part is the deadline.",
  ])
    assert.equal(isAbusive(text), false, text);
});

void test("policy words and plain swearing pass", () => {
  for (const text of [
    "The bill funds rape kit testing in every county.",
    "Sex education starts in grade 7 under this measure.",
    "This tax is a load of shit and the numbers prove it.",
    "Prop 40 kills jobs, says the analyst.",
    "The 1857 ruling called him a negro and denied him standing.",
    "Skills like these matter.",
  ])
    assert.equal(isAbusive(text), false, text);
});

void test("the first broken rule wins, private details before abuse", () => {
  assert.equal(
    contentProblem(["Call me at 415-555-0134 you retard"]),
    "PRIVATE_INFO",
  );
  // A dash a phone or a web page typed in place of the plain one.
  assert.equal(contentProblem(["Call me at 415–555–0134"]), "PRIVATE_INFO");
  assert.equal(contentProblem(["kys"]), "ABUSIVE");
  assert.equal(
    contentProblem([
      "See https://a.example, https://b.example and www.c-example.com",
    ]),
    "TOO_MANY_LINKS",
  );
  assert.equal(
    contentProblem(["It costs too much."], ["it costs   too much."]),
    "REPEATED",
  );
  assert.equal(
    contentProblem(["It costs too much.", "Two sources: https://lao.ca.gov"]),
    null,
  );
});

void test("write caps stop at the hour cap and at the day cap", () => {
  const cap = WRITE_LIMITS.argument;
  assert.equal(overLimit("argument", { hour: cap.hour - 1, day: 0 }), false);
  assert.equal(overLimit("argument", { hour: cap.hour, day: cap.hour }), true);
  assert.equal(overLimit("argument", { hour: 0, day: cap.day }), true);
});
