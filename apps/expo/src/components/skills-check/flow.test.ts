import assert from "node:assert/strict";
import test from "node:test";

import type { FlowEvent, FlowState, Notes, Question, Sitting } from "./flow";
import {
  answeredCount,
  canContinue,
  flowReducer,
  initialFlow,
  isSaving,
  lengthGuide,
  MAX_SAVE_TRIES,
  nextSave,
  retryDelay,
  stepsOf,
} from "./flow";

const choice = (id: string, answered = false): Question => ({
  id,
  skill: "answer_the_point",
  type: "choice",
  prompt: `Prompt ${id}`,
  options: [
    { id: "a", text: "A" },
    { id: "b", text: "B" },
  ],
  answered,
});

const written = (id: string, answered = false): Question => ({
  id,
  skill: "facts_or_values",
  type: "written",
  prompt: `Prompt ${id}`,
  frameworks: [{ id: "consequences", name: "Consequences" }],
  answered,
});

const sitting = (questions: Question[], attemptId = "attempt-1"): Sitting => ({
  attemptId,
  mode: "full",
  questions,
});

const notes = (holds: boolean): Notes => ({
  holdsTogether: { ok: holds, note: "Each step leads to the next." },
  clear: { ok: true, note: "Easy to follow." },
  short: { ok: true, note: "No extra words." },
});

const run = (events: FlowEvent[], from: FlowState = initialFlow) =>
  events.reduce(flowReducer, from);

const inSitting = (questions: Question[]) =>
  run([
    { type: "start", mode: "full" },
    { type: "sittingLoaded", sitting: sitting(questions) },
  ]);

void test("lessons run in order, reveal feedback only after Check, then start the sitting", () => {
  let state = run([
    {
      type: "learn",
      lessonIds: ["answer_the_point", "right_and_wrong"],
      then: "full",
    },
  ]);
  assert.deepEqual(
    {
      kind: state.step.kind,
      index: state.step.kind === "lesson" && state.step.index,
    },
    { kind: "lesson", index: 0 },
  );
  state = run([{ type: "checkPractice" }], state);
  assert.equal(
    state.step.kind === "lesson" && state.step.checked,
    false,
    "can't check before picking",
  );
  state = run(
    [
      { type: "pickPractice", optionId: "job" },
      { type: "checkPractice" },
      { type: "pickPractice", optionId: "half" },
    ],
    state,
  );
  assert.equal(
    state.step.kind === "lesson" && state.step.pick,
    "job",
    "a checked pick is final",
  );
  state = run([{ type: "nextLesson" }, { type: "nextLesson" }], state);
  assert.deepEqual(state.step, { kind: "starting", mode: "full" });
});

void test("a lesson can show its list first, then its practice, and go back", () => {
  let state = run([
    { type: "learn", lessonIds: ["right_and_wrong", "x"], then: "full" },
    { type: "pickPractice", optionId: "same" },
  ]);
  const before = state;
  assert.equal(
    run([{ type: "reread" }], state),
    before,
    "nothing to go back to",
  );
  state = run([{ type: "practise" }], state);
  assert.equal(state.step.kind === "lesson" && state.step.practising, true);
  assert.equal(state.direction, 1);
  state = run([{ type: "reread" }], state);
  assert.deepEqual(
    state.step.kind === "lesson" && {
      practising: state.step.practising,
      pick: state.step.pick,
    },
    { practising: false, pick: "same" },
    "going back keeps the pick",
  );
  assert.equal(state.direction, -1);
  state = run(
    [{ type: "practise" }, { type: "checkPractice" }, { type: "nextLesson" }],
    state,
  );
  assert.deepEqual(
    state.step.kind === "lesson" && {
      index: state.step.index,
      practising: state.step.practising,
    },
    { index: 1, practising: false },
    "the next lesson opens on its teaching",
  );
});

void test("skipping lessons with an empty run goes straight to the sitting", () => {
  const state = run([{ type: "learn", lessonIds: [], then: "retry" }]);
  assert.deepEqual(state.step, { kind: "starting", mode: "retry" });
});

void test("a resumed sitting opens at its first unanswered question", () => {
  const state = inSitting([
    choice("q1", true),
    choice("q2", true),
    choice("q3"),
  ]);
  assert.deepEqual(state.step, { kind: "question", index: 2 });
  assert.equal(answeredCount(state), 2);
});

void test("an answered question can be passed over without sending again", () => {
  const state = run(
    [{ type: "back" }],
    inSitting([choice("q1", true), choice("q2")]),
  );
  assert.deepEqual(state.step, { kind: "question", index: 0 });
  assert.equal(state.direction, -1);
  const question = state.sitting?.questions[0];
  assert.ok(question && canContinue(state, question));
  assert.deepEqual(run([{ type: "next" }], state).step, {
    kind: "question",
    index: 1,
  });
});

void test("Next is closed until something is picked or written", () => {
  const state = inSitting([choice("q1"), written("q2")]);
  const [q1, q2] = state.sitting?.questions ?? [];
  assert.ok(q1 && q2);
  assert.equal(canContinue(state, q1), false);
  const picked = run(
    [{ type: "pick", questionId: "q1", choiceId: "b" }],
    state,
  );
  assert.equal(canContinue(picked, q1), true);
  const blank = run([{ type: "write", questionId: "q2", text: "   " }], state);
  assert.equal(canContinue(blank, q2), false);
});

void test("a picked choice moves on at once and saves in the background", () => {
  let state = inSitting([choice("q1"), choice("q2")]);
  state = run(
    [
      { type: "pick", questionId: "q1", choiceId: "a" },
      { type: "queue", questionId: "q1" },
    ],
    state,
  );
  assert.deepEqual(state.step, { kind: "question", index: 1 });
  assert.equal(state.direction, 1);
  assert.equal(answeredCount(state), 1, "counted the moment it's answered");
  assert.equal(state.sending, false, "nothing waits on the server");
  assert.deepEqual(nextSave(state), {
    questionId: "q1",
    choiceId: "a",
    tries: 0,
  });
  state = run(
    [{ type: "choiceSaved", questionId: "q1", choiceId: "a" }],
    state,
  );
  assert.equal(nextSave(state), null);
  assert.equal(answeredCount(state), 1);
});

void test("the last choice keeps its screen and finishing waits for every save", () => {
  let state = run(
    [
      { type: "pick", questionId: "q1", choiceId: "b" },
      { type: "queue", questionId: "q1" },
    ],
    inSitting([choice("q1")]),
  );
  assert.deepEqual(
    state.step,
    { kind: "finishing", from: { kind: "question", index: 0 } },
    "the screen Finish was pressed on stays while the verdict loads",
  );
  assert.equal(isSaving(state), true, "the verdict waits for the save");
  state = run(
    [{ type: "choiceSaved", questionId: "q1", choiceId: "b" }],
    state,
  );
  assert.equal(isSaving(state), false);
  assert.equal(state.step.kind, "finishing");
});

void test("a re-picked choice saves the new pick, and the old save's result is ignored", () => {
  let state = run(
    [
      { type: "pick", questionId: "q1", choiceId: "a" },
      { type: "queue", questionId: "q1" },
      { type: "back" },
      { type: "pick", questionId: "q1", choiceId: "b" },
      { type: "queue", questionId: "q1" },
    ],
    inSitting([choice("q1"), choice("q2")]),
  );
  assert.deepEqual(nextSave(state), {
    questionId: "q1",
    choiceId: "b",
    tries: 0,
  });
  state = run(
    [
      {
        type: "choiceFailed",
        questionId: "q1",
        choiceId: "a",
        tries: 0,
        problem: "unknown",
      },
      { type: "choiceSaved", questionId: "q1", choiceId: "a" },
    ],
    state,
  );
  assert.equal(nextSave(state)?.choiceId, "b", "b still needs saving");
  assert.equal(nextSave(state)?.tries, 0);
  state = run(
    [{ type: "choiceSaved", questionId: "q1", choiceId: "b" }],
    state,
  );
  assert.equal(state.saved.q1?.choiceId, "b");
  assert.equal(isSaving(state), false);
});

void test("a failing save retries with a growing wait, then sends the person back to it", () => {
  let state = run(
    [
      { type: "pick", questionId: "q1", choiceId: "a" },
      { type: "queue", questionId: "q1" },
    ],
    inSitting([choice("q1"), choice("q2")]),
  );
  const fail = (tries: number): FlowEvent => ({
    type: "choiceFailed",
    questionId: "q1",
    choiceId: "a",
    tries,
    problem: "unknown",
  });
  for (let tries = 0; tries < MAX_SAVE_TRIES - 1; tries++) {
    state = run([fail(tries)], state);
    assert.equal(nextSave(state)?.tries, tries + 1);
    assert.deepEqual(state.step, { kind: "question", index: 1 });
  }
  assert.ok(retryDelay(1) < retryDelay(2), "each retry waits longer");
  assert.equal(retryDelay(0), 0, "the first try goes at once");
  assert.equal(retryDelay(20), 5000, "the wait is capped");
  state = run([fail(MAX_SAVE_TRIES - 1)], state);
  assert.equal(isSaving(state), false);
  assert.deepEqual(state.step, { kind: "question", index: 0 });
  assert.equal(state.problem, "unknown");
  const [q1] = state.sitting?.questions ?? [];
  assert.ok(q1);
  assert.equal(canContinue(state, q1), true, "the pick is kept to resend");
});

void test("offline saves never give up, and a finished attempt goes to the verdict", () => {
  let state = run(
    [
      { type: "pick", questionId: "q1", choiceId: "a" },
      { type: "queue", questionId: "q1" },
    ],
    inSitting([choice("q1"), choice("q2")]),
  );
  for (let tries = 0; tries < MAX_SAVE_TRIES + 2; tries++) {
    state = run(
      [
        {
          type: "choiceFailed",
          questionId: "q1",
          choiceId: "a",
          tries,
          problem: "offline",
        },
      ],
      state,
    );
  }
  assert.equal(nextSave(state)?.tries, MAX_SAVE_TRIES + 2);
  assert.deepEqual(state.step, { kind: "question", index: 1 });
  state = run(
    [
      {
        type: "choiceFailed",
        questionId: "q1",
        choiceId: "a",
        tries: MAX_SAVE_TRIES + 2,
        problem: "attempt_finished",
      },
    ],
    state,
  );
  assert.deepEqual(state.step, { kind: "finishing" });
  assert.equal(isSaving(state), false);
});

void test("written answers still wait for grading", () => {
  const state = run(
    [
      { type: "write", questionId: "q1", text: "Reasons." },
      { type: "queue", questionId: "q1" },
    ],
    inSitting([written("q1")]),
  );
  assert.deepEqual(state.step, { kind: "question", index: 0 });
  assert.equal(isSaving(state), false);
});

void test("a written answer shows its notes, and Try again returns to the same question", () => {
  let state = inSitting([written("q1")]);
  state = run(
    [
      { type: "write", questionId: "q1", text: "Because it hurts people." },
      { type: "sending" },
      { type: "saved", questionId: "q1", notes: notes(false) },
    ],
    state,
  );
  assert.equal(state.step.kind, "notes");
  state = run([{ type: "rewrite" }], state);
  assert.deepEqual(state.step, { kind: "question", index: 0 });
  assert.equal(state.direction, -1);
  assert.equal(state.drafts.q1?.text, "Because it hurts people.");
});

void test("going on from notes skips back to an unanswered question before finishing", () => {
  let state = inSitting([choice("q1"), written("q2")]);
  state = run(
    [
      { type: "next" },
      { type: "write", questionId: "q2", text: "Reasons." },
      { type: "sending" },
      { type: "saved", questionId: "q2", notes: notes(true) },
      { type: "next" },
    ],
    state,
  );
  assert.deepEqual(state.step, { kind: "question", index: 0 });
});

void test("grading problems stay on the question; a finished attempt goes to the verdict", () => {
  const writing = run(
    [
      { type: "write", questionId: "q1", text: "Reasons." },
      { type: "sending" },
    ],
    inSitting([written("q1")]),
  );
  const limited = run(
    [{ type: "answerFailed", problem: "grading_limit" }],
    writing,
  );
  assert.equal(limited.problem, "grading_limit");
  assert.equal(limited.sending, false);
  assert.deepEqual(limited.step, { kind: "question", index: 0 });
  const done = run(
    [{ type: "answerFailed", problem: "attempt_finished" }],
    writing,
  );
  assert.deepEqual(done.step, { kind: "finishing" });
});

void test("the verdict is the server's: passed, or one skill to practise", () => {
  const finishing = run([{ type: "next" }], inSitting([choice("q1", true)]));
  assert.equal(finishing.step.kind, "finishing");
  const passed = run(
    [{ type: "finished", verdict: { passed: true, skillsPassed: [] } }],
    finishing,
  );
  assert.equal(passed.step.kind, "passed");
  const notYet = run(
    [
      {
        type: "finished",
        verdict: {
          passed: false,
          skillsPassed: ["answer_the_point"],
          practise: { skill: "facts_or_values" },
        },
      },
    ],
    finishing,
  );
  assert.deepEqual(notYet.step, {
    kind: "notYet",
    skill: "facts_or_values",
    skillsPassed: ["answer_the_point"],
  });
});

void test("a failed request can be retried by re-entering its step", () => {
  const starting = run([{ type: "start", mode: "retry" }]);
  const failed = run([{ type: "requestFailed", problem: "offline" }], starting);
  assert.equal(failed.step.kind === "failed" && failed.step.problem, "offline");
  assert.deepEqual(run([{ type: "retry" }], failed).step, {
    kind: "starting",
    mode: "retry",
  });
  const passed = run(
    [{ type: "requestFailed", problem: "all_skills_passed" }],
    starting,
  );
  assert.equal(passed.step.kind, "passed");
});

void test("a start refused for no skips returns to the intro, which lists the lessons", () => {
  const starting = run([{ type: "start", mode: "retry" }]);
  const refused = run(
    [{ type: "requestFailed", problem: "no_skips" }],
    starting,
  );
  assert.deepEqual(refused.step, { kind: "intro" });
});

void test("the frameworks refresher returns to the question it left", () => {
  const state = run([{ type: "openRefresher" }], inSitting([written("q1")]));
  assert.deepEqual(state.step, { kind: "refresher", index: 0 });
  assert.deepEqual(run([{ type: "closeRefresher" }], state).step, {
    kind: "question",
    index: 0,
  });
});

void test("missing-step contexts become numbered steps in every language", () => {
  assert.deepEqual(
    stepsOf(
      "1. Bike lanes make streets safer.\n2. ?\nSo: Main Street should change.",
    ),
    [
      { label: "1", text: "Bike lanes make streets safer." },
      { label: "2", text: "?" },
      { label: "So", text: "Main Street should change." },
    ],
  );
  assert.deepEqual(
    stepsOf("1. 自行车道让街道更安全。\n2. ？\n所以：主街应该改。")?.[2],
    {
      label: "所以",
      text: "主街应该改。",
    },
  );
  assert.equal(
    stepsOf("“Main Street should get bike lanes. Fewer cars would help.”"),
    null,
  );
});

void test("the length guide stays quiet for short answers and nudges only near the limit", () => {
  assert.equal(lengthGuide(120, 1200), "none");
  assert.equal(lengthGuide(500, 1200), "count");
  assert.equal(lengthGuide(1000, 1200), "long");
});

void test("a resumed sitting shows what was saved, and written notes can be reopened", () => {
  const resumed = sitting([
    { ...choice("q1", true), saved: { type: "choice", choiceId: "b" } },
    {
      ...written("q2", true),
      saved: {
        type: "written",
        text: "Each step follows.",
        framework: "consequences",
        notes: notes(true),
      },
    },
    choice("q3"),
  ]);
  let state = run([
    { type: "start", mode: "full" },
    { type: "sittingLoaded", sitting: resumed },
  ]);
  assert.deepEqual(state.step, { kind: "question", index: 2 });
  assert.equal(state.drafts.q1?.choiceId, "b");
  assert.deepEqual(state.drafts.q2, {
    text: "Each step follows.",
    framework: "consequences",
  });
  const [, savedWritten] = resumed.questions;
  assert.ok(savedWritten);
  assert.equal(
    canContinue(state, savedWritten),
    true,
    "a saved answer needs no resend",
  );
  state = run([{ type: "back" }, { type: "showNotes" }], state);
  assert.ok(state.step.kind === "notes");
  assert.deepEqual(state.step.notes, notes(true));
});

void test("showNotes does nothing without saved notes", () => {
  const state = run(
    [{ type: "showNotes" }],
    inSitting([choice("q1"), written("q2")]),
  );
  assert.equal(state.step.kind, "question");
});

void test("lessons pick up where the person left off, and the count stays out of all of them", () => {
  const lessonIds = ["answer_the_point", "check_the_source", "missing_step"];
  const at = (from: number) => {
    const state = run([{ type: "learn", lessonIds, then: "full", from }]);
    return state.step.kind === "lesson" ? state.step.index : null;
  };
  assert.equal(at(1), 1);
  assert.equal(at(9), 2, "never past the last lesson");
});
