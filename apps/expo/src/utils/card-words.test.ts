import assert from "node:assert/strict";
import test from "node:test";

import { cardWords, headingTitle, sharedWords } from "./card-words";
import { subjectFor } from "./subject-art";

void test("a heading drops a stray full stop but keeps abbreviations", () => {
  assert.equal(headingTitle("Wildfire."), "Wildfire");
  assert.equal(headingTitle("Trade with the U.S."), "Trade with the U.S.");
});

void test("the plain line leads and the official title stays", () => {
  assert.deepEqual(
    cardWords({
      title: "An Act relative to the board of water commissioners",
      description: "Would change how Dalton’s water board is chosen.",
      enacted: false,
    }),
    {
      headline: "Would change how Dalton’s water board is chosen.",
      official: "An Act relative to the board of water commissioners",
    },
  );
});

void test("an outdated or missing plain line gives way to the title", () => {
  assert.deepEqual(
    cardWords({
      title: "An Act amending the city charter",
      description: "The bill would amend the charter.",
      enacted: true,
    }),
    { headline: "An Act amending the city charter" },
  );
  assert.deepEqual(cardWords({ title: "Wildfire.", enacted: false }), {
    headline: "Wildfire",
  });
  assert.equal(
    cardWords({
      title: "Roads",
      description: "x".repeat(141),
      enacted: false,
    }).headline,
    "Roads",
  );
});

void test("a brief's drawing wins and a case is never guessed", () => {
  assert.equal(subjectFor({ visual: "water", title: "Roads" }), "water");
  assert.equal(subjectFor({ visual: "rocket", title: "Roads" }), "transport");
  assert.equal(
    subjectFor({ title: "United States v. Prison", type: "court_case" }),
    null,
  );
});

void test("records that share a plain line are told apart", () => {
  assert.deepEqual(
    [
      ...sharedWords([
        { id: "a", description: "Would speed up permits." },
        { id: "b", description: "Would fund schools." },
        { id: "c", description: "would speed up permits. " },
        { id: "d" },
        { id: "e", description: "" },
      ]),
    ],
    ["a", "c"],
  );
});

void test("a generated headline leads ahead of the description", () => {
  assert.deepEqual(
    cardWords({
      title:
        "Relating to the admission to public schools of children unlawfully present in the United States",
      headline: "Schools could turn away children without legal status",
      description:
        "Would let Texas public schools refuse to enroll children who are in the country without",
      enacted: false,
    }),
    {
      headline: "Schools could turn away children without legal status",
      official:
        "Relating to the admission to public schools of children unlawfully present in the United States",
    },
  );
});

void test("without a usable headline the description still leads", () => {
  assert.equal(
    cardWords({
      title: "An Act relative to water",
      headline: null,
      description: "Would change how Dalton’s water board is chosen.",
      enacted: false,
    }).headline,
    "Would change how Dalton’s water board is chosen.",
  );
  assert.equal(
    cardWords({
      title: "An Act relative to water",
      headline: "Would change how Dalton picks its water board",
      description: "Would change how Dalton’s water board is chosen.",
      enacted: true,
    }).headline,
    "An Act relative to water",
  );
});

void test("rows that share a headline are twins even with different descriptions", () => {
  const twins = sharedWords([
    { id: "a", headline: "Same words", description: "One" },
    { id: "b", headline: "Same words", description: "Two" },
    { id: "c", description: "Same words" },
  ]);
  assert.deepEqual([...twins].sort(), ["a", "b", "c"]);
});
