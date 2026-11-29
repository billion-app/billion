import assert from "node:assert/strict";
import test from "node:test";

import {
  ballotScore,
  closestQuestion,
  leadingSide,
  questionSubject,
  sharePercent,
} from "./ballot-score";

const counted = (standing: string, totalVotes = 10) => ({
  kind: "official",
  result: { totalVotes, yes: { standing } },
});

void test("a side leads only when votes have been counted", () => {
  assert.equal(leadingSide(counted("leading")), "yes");
  assert.equal(leadingSide(counted("trailing")), "no");
  assert.equal(leadingSide(counted("tied")), "tied");
  assert.equal(leadingSide(counted("leading", 0)), undefined);
  assert.equal(leadingSide({ kind: "poll" }), undefined);
  assert.equal(leadingSide(undefined), undefined);
});

void test("the score counts what is known and keeps the rest", () => {
  assert.deepEqual(ballotScore(["yes", "yes", "no", "tied", undefined]), {
    yes: 2,
    no: 1,
    tied: 1,
    counted: 4,
    total: 5,
  });
});

void test("the closest counted question comes first", () => {
  assert.equal(closestQuestion([61, undefined, 49.8, 18]), 2);
  assert.equal(closestQuestion([undefined]), 0);
});

void test("a narrow lead never reads as half", () => {
  assert.equal(sharePercent(61.2), "61%");
  assert.equal(sharePercent(50.18), "50.2%");
  assert.equal(sharePercent(49.82), "49.8%");
  assert.equal(sharePercent(50), "50%");
});

void test("a question is pictured by its subject before its money", () => {
  const subject = (title: string) => questionSubject(title);
  assert.equal(
    subject("AUTHORIZES BONDS FOR HOUSING AFFORDABILITY PROGRAMS"),
    "housing",
  );
  assert.equal(
    subject("FUNDING FOR SCHOOLS AND HEALTH CARE BY EXTENDING EXISTING TAX"),
    "schools",
  );
  assert.equal(subject("INCREASES STATE’S RAINY DAY FUND"), "money");
  assert.equal(subject("SOMETHING NEW"), "voting");
});
