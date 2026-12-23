import assert from "node:assert/strict";
import test from "node:test";

import type { ResponseAttempt } from "./rules";
import { askProofLeft, hasPrivateInfo, isOwed, responseProblem } from "./rules";

void test("phone numbers, email addresses and street addresses are blocked", () => {
  for (const text of [
    "Call me at (415) 555-0134 to talk.",
    "Text 415.555.0134",
    "Call 415-555-0134, any time after six.",
    "Write to priya@example.com",
    "Come to 1234 Elm Street tonight",
    "They live at 22 N Mission Blvd",
  ])
    assert.equal(hasPrivateInfo(text), true, text);
});

void test("numbers and names that only look like private details pass", () => {
  for (const text of [
    "It raises $100 billion over 5 years.",
    "Prop 40 Supreme Court ruling",
    "Section 50306 Lane rules do not apply", // a code section, not a house number
    "Only 200 California billionaires pay it.",
    "About 19,000,000 taxpayers are not billionaires.",
    "The 2026 Medi-Cal cuts hit 1,000,000 people.",
    "It moved 4155550134,000 dollars.",
  ])
    assert.equal(hasPrivateInfo(text), false, text);
});

const attempt = (over: Partial<ResponseAttempt> = {}): ResponseAttempt => ({
  verb: "challenge",
  responderId: "me",
  checkPassed: true,
  recentAsks: 0,
  ...over,
  target: {
    kind: "argument",
    authorId: "them",
    removed: false,
    closed: false,
    parentAuthorId: null,
    ...over.target,
  },
});

void test("challenge, back up and add a condition need the check; asking for proof does not", () => {
  for (const verb of ["challenge", "back_up", "condition"] as const)
    assert.equal(
      responseProblem(attempt({ verb, checkPassed: false })),
      "CHECK_REQUIRED",
    );
  assert.equal(
    responseProblem(attempt({ verb: "ask_proof", checkPassed: false })),
    null,
  );
});

void test("before the check, the fourth ask for proof in a day is refused", () => {
  const ask = (recentAsks: number) =>
    responseProblem(
      attempt({ verb: "ask_proof", checkPassed: false, recentAsks }),
    );
  assert.equal(ask(2), null);
  assert.equal(ask(3), "ASK_PROOF_CAP");
  assert.equal(askProofLeft(false, 1), 2);
  assert.equal(askProofLeft(true, 9), null);
  assert.equal(
    responseProblem(
      attempt({ verb: "ask_proof", checkPassed: true, recentAsks: 9 }),
    ),
    null,
  );
});

void test("nobody challenges, backs up, conditions or asks proof of their own post", () => {
  for (const verb of [
    "challenge",
    "back_up",
    "condition",
    "ask_proof",
  ] as const)
    assert.equal(
      responseProblem(attempt({ verb, target: { authorId: "me" } as never })),
      "OWN_POST",
    );
});

void test("proof answers an ask, and only from the author who was asked", () => {
  const proof = (kind: "ask_proof" | "challenge", parentAuthorId: string) =>
    responseProblem(
      attempt({
        verb: "proof",
        checkPassed: false,
        target: {
          kind,
          authorId: "asker",
          removed: false,
          closed: false,
          parentAuthorId,
        },
      }),
    );
  assert.equal(proof("ask_proof", "me"), null);
  assert.equal(proof("ask_proof", "someone"), "PROOF_NOT_YOURS");
  assert.equal(proof("challenge", "me"), "PROOF_NOT_YOURS");
});

void test("a removed post takes no responses", () => {
  assert.equal(
    responseProblem(attempt({ target: { removed: true } as never })),
    "TARGET_REMOVED",
  );
});

void test("a conceded post and its replies take no responses", () => {
  const base = attempt();
  for (const verb of [
    "challenge",
    "back_up",
    "condition",
    "ask_proof",
  ] as const)
    assert.equal(
      responseProblem({
        ...base,
        verb,
        target: { ...base.target, closed: true },
      }),
      "CONCEDED",
    );
});

void test("a request is owed only by a person, until answered", () => {
  const request = {
    kind: "challenge" as const,
    resolution: null,
    removed: false,
    authorId: "b",
  };
  const mine = { authorId: "a", removed: false };
  assert.equal(isOwed(request, mine), true);
  assert.equal(isOwed({ ...request, kind: "back_up" }, mine), false);
  assert.equal(isOwed({ ...request, resolution: "conceded" }, mine), false);
  assert.equal(isOwed({ ...request, resolution: "closed" }, mine), false);
  assert.equal(isOwed(request, { authorId: null, removed: false }), false);
  assert.equal(isOwed(request, { ...mine, removed: true }), false);
});
