import assert from "node:assert/strict";
import test from "node:test";

import type { PuzzleEvent, PuzzlePlay } from "@acme/validators";
import {
  outcomeSquares,
  playPuzzle,
  PUZZLE_START,
  puzzleOutcome,
  puzzleTry,
  restorePuzzlePlay,
} from "@acme/validators";

const TRIES = 3;
const run = (events: PuzzleEvent[], from: PuzzlePlay = PUZZLE_START) =>
  events.reduce((state, event) => playPuzzle(state, event, TRIES), from);

const guess = (
  choiceId: string,
  result: Omit<Extract<PuzzleEvent, { type: "checked" }>, "type">,
): PuzzleEvent[] => [
  { type: "pick", choiceId },
  { type: "submit" },
  { type: "checked", ...result },
];

void test("solving on the second try", () => {
  const state = run([
    ...guess("a", { correct: false }),
    ...guess("b", { correct: true, why: "It links the two." }),
  ]);
  assert.equal(state.phase, "solved");
  assert.deepEqual(puzzleOutcome(state), { solved: true, tries: 2 });
  assert.deepEqual(outcomeSquares({ solved: true, tries: 2 }, TRIES), [
    "wrong",
    "solved",
    "unused",
  ]);
});

void test("the third wrong try reveals the answer", () => {
  const state = run([
    ...guess("a", { correct: false }),
    ...guess("b", { correct: false }),
    ...guess("c", { correct: false, answerId: "d", why: "Because." }),
  ]);
  assert.deepEqual(state, {
    phase: "missed",
    wrong: ["a", "b", "c"],
    answerId: "d",
    why: "Because.",
    notes: [],
  });
  assert.deepEqual(outcomeSquares({ solved: false }, TRIES), [
    "wrong",
    "wrong",
    "wrong",
  ]);
});

void test("a ruled-out step can't be picked again", () => {
  const state = run([
    ...guess("a", { correct: false }),
    { type: "pick", choiceId: "a" },
  ]);
  assert.equal(state.phase === "choosing" && state.picked, null);
  assert.equal(puzzleTry(state), 2);
});

void test("a check that never arrived doesn't spend a try", () => {
  const state = run([
    { type: "pick", choiceId: "a" },
    { type: "submit" },
    { type: "failed" },
  ]);
  assert.deepEqual(state, { phase: "choosing", wrong: [], picked: "a" });
  assert.equal(puzzleTry(state), 1);
});

void test("nothing changes once the day is over", () => {
  const solved = run(guess("a", { correct: true }));
  assert.equal(
    run([{ type: "pick", choiceId: "b" }, { type: "submit" }], solved),
    solved,
  );
});

void test("a saved day comes back; anything else starts fresh", () => {
  const missed = run([
    ...guess("a", { correct: false }),
    ...guess("b", { correct: false }),
    ...guess("c", { correct: false, answerId: "d" }),
  ]);
  assert.deepEqual(
    restorePuzzlePlay(JSON.parse(JSON.stringify(missed))),
    missed,
  );
  assert.equal(restorePuzzlePlay({ phase: "choosing", wrong: [] }), null);
  assert.equal(restorePuzzlePlay("solved"), null);
  assert.equal(
    restorePuzzlePlay({ phase: "solved", wrong: [1], answerId: "a" }),
    null,
  );
});
