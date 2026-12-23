import assert from "node:assert/strict";
import test from "node:test";

import { standing } from "./standing";

const post = {
  waitingOnYou: 0,
  openChallenges: 0,
  closed: false,
  official: false,
};

void test("what waits on the reader outranks an unanswered challenge", () => {
  assert.deepEqual(standing({ ...post, waitingOnYou: 2, openChallenges: 1 }), {
    tone: "owed",
    count: 2,
  });
});

void test("an unanswered challenge shows when nothing waits on the reader", () => {
  assert.deepEqual(standing({ ...post, openChallenges: 1 }), {
    tone: "unanswered",
    count: 1,
  });
});

void test("an official guide is never marked as owing an answer", () => {
  assert.equal(standing({ ...post, official: true, openChallenges: 3 }), null);
});

void test("a conceded post says nothing at the end of its row", () => {
  assert.equal(standing({ ...post, closed: true, waitingOnYou: 1 }), null);
});
