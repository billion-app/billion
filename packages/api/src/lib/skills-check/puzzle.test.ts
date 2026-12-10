import assert from "node:assert/strict";
import test from "node:test";

import { puzzleNumber } from "@acme/validators";

import { CHECK_LANGUAGES } from "./bank";
import { checkPuzzle, publicPuzzle, PUZZLE_TRIES, puzzleFor } from "./puzzle";
import { PUZZLES } from "./puzzles";

void test("the pool covers a month without a repeat", () => {
  assert.ok(PUZZLES.length >= 30, `only ${PUZZLES.length} puzzles`);
  const ids = PUZZLES.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, "ids are unique");

  const month = Array.from(
    { length: 31 },
    (_, day) => puzzleFor(`2027-01-${String(day + 1).padStart(2, "0")}`).id,
  );
  assert.equal(new Set(month).size, 31);
});

void test("each puzzle has four steps, one right, and a note on every step", () => {
  for (const puzzle of PUZZLES) {
    // Three options and two tries would let a blind guess win two times in three.
    assert.equal(puzzle.options.length, 4, `${puzzle.id} has four options`);
    const ids = puzzle.options.map((o) => o.id);
    assert.equal(new Set(ids).size, ids.length, `${puzzle.id} option ids`);
    assert.equal(
      ids.filter((id) => id === puzzle.answerId).length,
      1,
      `${puzzle.id} has exactly one correct option`,
    );
    for (const option of puzzle.options)
      for (const language of CHECK_LANGUAGES)
        assert.ok(
          option.feedback[language].trim(),
          `${puzzle.id}/${option.id} has ${language} feedback`,
        );
  }
});

void test("a pick is graded right only when it is the answer", () => {
  for (const puzzle of PUZZLES) {
    const date = "2026-12-09";
    const dayPuzzle = puzzleFor(date);
    if (dayPuzzle.id !== puzzle.id) continue;
    for (const option of puzzle.options)
      assert.equal(
        checkPuzzle(date, option.id, 1, "en").correct,
        option.id === puzzle.answerId,
      );
  }
});

void test("a finished day explains every option; an open one explains none", () => {
  const date = "2026-12-09";
  const puzzle = puzzleFor(date);
  const wrong = puzzle.options.find((o) => o.id !== puzzle.answerId)?.id ?? "";
  assert.equal(checkPuzzle(date, wrong, 1, "en").notes, undefined);
  const notes = checkPuzzle(date, wrong, PUZZLE_TRIES, "es").notes ?? [];
  assert.deepEqual(
    notes.map((n) => n.id).sort(),
    puzzle.options.map((o) => o.id).sort(),
  );
});

void test("the daily number counts from the first day", () => {
  assert.equal(publicPuzzle("2026-12-09", "en").number, 1);
  assert.equal(puzzleNumber("2026-12-10"), 2);
});
