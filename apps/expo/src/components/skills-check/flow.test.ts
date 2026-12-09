import assert from "node:assert/strict";
import test from "node:test";

import type { FlowEvent, FlowState, Notes, Question, Sitting } from "./flow";
import {
  answeredCount,
  canContinue,
  flowReducer,
  initialFlow,
  lengthGuide,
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

void test("a saved choice moves forward; the last saved answer finishes the sitting", () => {
  let state = inSitting([choice("q1"), choice("q2")]);
  state = run(
    [
      { type: "pick", questionId: "q1", choiceId: "a" },
      { type: "sending" },
      { type: "saved", questionId: "q1" },
    ],
    state,
  );
  assert.deepEqual(state.step, { kind: "question", index: 1 });
  assert.equal(state.direction, 1);
  state = run(
    [
      { type: "pick", questionId: "q2", choiceId: "b" },
      { type: "sending" },
      { type: "pick", questionId: "q2", choiceId: "a" },
      { type: "saved", questionId: "q2" },
    ],
    state,
  );
  assert.equal(state.saved.q2?.choiceId, "b", "picks are frozen while sending");
  assert.deepEqual(
    state.step,
    { kind: "finishing", from: { kind: "question", index: 1 } },
    "the screen Finish was pressed on stays while the verdict loads",
  );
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
