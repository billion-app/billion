import assert from "node:assert/strict";
import test from "node:test";

import type { ComposerAction, ComposerState } from "./composer";
import {
  argumentInput,
  canPost,
  composerReducer,
  draftOf,
  hasDraft,
  initialComposer,
  openCard,
  openProblems,
  respondInput,
  shownProblems,
} from "./composer";
import { defaultQuote } from "./quote-words";

const TARGET =
  "Only if courts keep that date. Prop 42 bans retroactive taxes and could move it.";
const DEBATE = "7d1c8c2e-1111-4a8b-9c3d-000000000001";
const POST = "7d1c8c2e-1111-4a8b-9c3d-000000000002";
const STEP = "7d1c8c2e-1111-4a8b-9c3d-000000000003";

const run = (state: ComposerState, ...actions: ComposerAction[]) =>
  actions.reduce(composerReducer, state);

const response = () =>
  initialComposer(
    { mode: "response", debateId: DEBATE, postId: POST, stepId: null },
    "challenge",
  );

void test("a response can be posted once it quotes words and says something", () => {
  let state = run(response(), {
    type: "typed",
    body: "Courts rarely move it.",
  });
  assert.equal(canPost(state), false, "no quote yet");
  state = run(state, { type: "quoted", quote: defaultQuote(TARGET) });
  assert.equal(canPost(state), true);
  assert.deepEqual(respondInput(state, TARGET, null), {
    targetPostId: POST,
    verb: "challenge",
    quote: { start: 0, end: 30, text: "Only if courts keep that date." },
    body: "Courts rarely move it.",
  });
  assert.equal(canPost(run(state, { type: "typed", body: " " })), false);
});

void test("sending locks the draft until it lands or fails", () => {
  const ready = run(
    response(),
    { type: "typed", body: "Courts rarely move it." },
    { type: "quoted", quote: defaultQuote(TARGET) },
    { type: "sendStarted" },
  );
  assert.equal(ready.send.status, "sending");
  assert.equal(canPost(ready), false, "no double post");
  assert.equal(run(ready, { type: "typed", body: "changed" }).body, ready.body);
  const failed = run(ready, {
    type: "sendFailed",
    problem: { kind: "rule", code: "QUOTE_MISMATCH" },
  });
  assert.equal(failed.send.status, "failed");
  assert.equal(
    run(failed, { type: "typed", body: "Fixed." }).send.status,
    "editing",
  );
  const sent = run(ready, { type: "sent" });
  assert.equal(hasDraft(sent), false, "nothing to lose once posted");
  assert.equal(canPost(sent), false);
});

void test("a closed step suggestion stays closed, and a stale one never shows", () => {
  const typed = run(response(), {
    type: "typed",
    body: "Sam just wants to dodge it",
  });
  const verdict = (forDraft: string) => ({
    forDraft,
    problems: [],
    moveToStepId: STEP,
    seal: null,
  });
  const stale = run(typed, {
    type: "checked",
    verdict: verdict(draftOf(run(typed, { type: "typed", body: "Sam just" }))),
  });
  assert.equal(stale.suggestion, null);
  const shown = run(typed, {
    type: "checked",
    verdict: verdict(draftOf(typed)),
  });
  assert.deepEqual(shown.suggestion, { moveToStepId: STEP });
  const closed = run(shown, { type: "suggestionClosed" });
  assert.equal(closed.suggestion, null);
  const again = run(closed, {
    type: "checked",
    verdict: verdict(draftOf(closed)),
  });
  assert.equal(again.suggestion, null);
  assert.equal(
    run(shown, { type: "verbChosen", verb: "back_up" }).suggestion,
    null,
  );
});

const COUNTY =
  "Last year most local tax measures in my county passed with over 60%.";
const HASTY = {
  fallacy: "hasty_generalization" as const,
  words: "in my county",
  line: "One county in one year doesn't show what most places do.",
};
const OFF_POINT = {
  fallacy: "missing_the_point" as const,
  words: "over 60%",
  line: "60% is inside Devon's 55–66% range, so it supports Devon's point.",
};
const COUNTY_SEAL = "sealed-by-the-server";
const COUNTY_REASON = "My county's votes were a statewide sample.";
const RANGE_REASON = "I'm showing they pass. Devon says they'd fail.";

const flagged = () => {
  const drafted = run(
    response(),
    { type: "typed", body: COUNTY },
    { type: "quoted", quote: { start: 0, end: 4 } },
  );
  return run(drafted, {
    type: "checked",
    verdict: {
      forDraft: draftOf(drafted),
      problems: [HASTY, OFF_POINT],
      moveToStepId: null,
      seal: COUNTY_SEAL,
    },
  });
};

const answer = (key: string, text: string): ComposerAction[] => [
  { type: "answerOpened", key },
  { type: "answerTyped", answer: text },
  { type: "answerNext" },
];

void test("each problem points at its words, and Post waits on an answer to every one", () => {
  const state = flagged();
  const shown = shownProblems(state);
  assert.deepEqual(
    shown.map((p) => COUNTY.slice(p.bodyRange?.start, p.bodyRange?.end)),
    ["in my county", "over 60%"],
  );
  assert.equal(canPost(state), false);
  assert.equal(openProblems(state).length, 2);

  const [hasty, offPoint] = shown.map((p) => p.key);
  assert.ok(hasty && offPoint);
  const one = run(state, ...answer(hasty, COUNTY_REASON));
  assert.equal(openProblems(one).length, 1, "an answered note leaves the list");
  assert.equal(canPost(one), false);
  assert.equal(
    openProblems(run(one, ...answer(offPoint, "No."))).length,
    1,
    "a few letters are not an answer",
  );

  const both = run(one, ...answer(offPoint, `  ${RANGE_REASON}  `));
  assert.equal(canPost(both), true);
  assert.deepEqual(respondInput(both, TARGET, null)?.flagAnswers, [
    { ...pick(HASTY), reason: COUNTY_REASON },
    { ...pick(OFF_POINT), reason: RANGE_REASON },
  ]);
  assert.deepEqual(
    respondInput(both, TARGET, null)?.verdict,
    { problems: [HASTY, OFF_POINT], seal: COUNTY_SEAL },
    "the post carries the verdict the writer answered",
  );
});

const pick = ({ fallacy, words }: typeof HASTY | typeof OFF_POINT) => ({
  fallacy,
  words,
});

void test("the Answer card steps to the next open problem, and Cancel puts the answer back", () => {
  const state = flagged();
  const [hasty, offPoint] = shownProblems(state).map((p) => p.key);
  assert.ok(hasty && offPoint);
  const opened = run(state, { type: "answerOpened", key: hasty });
  assert.deepEqual(
    (({ index, total, next }) => ({ index, total, next: next?.key }))(
      openCard(opened) ?? { index: -1, total: 0, next: null },
    ),
    { index: 0, total: 2, next: offPoint },
  );

  const stepped = run(
    opened,
    { type: "answerTyped", answer: COUNTY_REASON },
    { type: "answerNext" },
  );
  assert.equal(openCard(stepped)?.problem.key, offPoint);
  assert.equal(openCard(stepped)?.next, null, "nothing open after the last");

  const cancelled = run(
    stepped,
    { type: "answerTyped", answer: RANGE_REASON },
    { type: "answerCancelled" },
  );
  assert.equal(cancelled.card, null, "Cancel goes back to the notes");
  assert.equal(openProblems(cancelled).length, 1, "and drops what it typed");

  const reopened = run(cancelled, { type: "answerOpened", key: hasty });
  assert.equal(openCard(reopened)?.answer, COUNTY_REASON);
  assert.equal(
    run(
      reopened,
      { type: "answerTyped", answer: "" },
      { type: "answerCancelled" },
    ).answers[hasty],
    COUNTY_REASON,
    "Cancel keeps the answer the card opened with",
  );
});

void test("an edit keeps waiting problems whose words survive, and answers carry over by words", () => {
  const [hasty] = shownProblems(flagged()).map((p) => p.key);
  assert.ok(hasty);
  const edited = run(flagged(), ...answer(hasty, COUNTY_REASON), {
    type: "typed",
    body: "Last year most local tax measures in my county passed with more than two-thirds.",
  });
  assert.deepEqual(
    shownProblems(edited).map((p) => [p.fallacy, p.stale]),
    [["hasty_generalization", true]],
    "the 60% problem went with its words",
  );
  assert.equal(
    canPost(edited),
    true,
    "the server checks the new words on Post",
  );
  assert.deepEqual(respondInput(edited, TARGET, null)?.flagAnswers, [
    { ...pick(HASTY), reason: COUNTY_REASON },
  ]);
  assert.equal(
    respondInput(edited, TARGET, null)?.verdict,
    undefined,
    "a verdict for the old words is not sent",
  );

  const rechecked = run(edited, {
    type: "checked",
    verdict: {
      forDraft: draftOf(edited),
      problems: [HASTY],
      moveToStepId: null,
      seal: null,
    },
  });
  assert.deepEqual(
    shownProblems(rechecked).map((p) => [p.stale, p.answered]),
    [[false, true]],
    "the same problem keeps its answer after the re-check",
  );

  const cleared = run(rechecked, {
    type: "checked",
    verdict: {
      forDraft: draftOf(rechecked),
      problems: [],
      moveToStepId: null,
      seal: null,
    },
  });
  assert.deepEqual(shownProblems(cleared), []);
  assert.equal(
    respondInput(cleared, TARGET, null)?.flagAnswers,
    undefined,
    "a fixed problem sends no answer",
  );
});

void test("a verdict for other quoted words or another kind is not this draft's", () => {
  const requoted = run(flagged(), {
    type: "quoted",
    quote: { start: 0, end: 9 },
  });
  assert.ok(
    shownProblems(requoted).every((p) => p.stale),
    "the old problems wait on a re-check",
  );
  const before = run(response(), { type: "typed", body: COUNTY });
  const late = run(run(before, { type: "verbChosen", verb: "back_up" }), {
    type: "checked",
    verdict: {
      forDraft: draftOf(before),
      problems: [HASTY],
      moveToStepId: null,
      seal: null,
    },
  });
  assert.deepEqual(
    shownProblems(late),
    [],
    "a check sent for the challenge is dropped",
  );
});

void test("moving to a step retargets the draft and keeps what was written", () => {
  const drafted = run(
    response(),
    { type: "typed", body: "A fetus at 15 weeks isn't a person yet." },
    { type: "quoted", quote: { start: 0, end: 4 } },
  );
  const moved = run(
    drafted,
    {
      type: "checked",
      verdict: {
        forDraft: draftOf(drafted),
        problems: [],
        moveToStepId: STEP,
        seal: null,
      },
    },
    { type: "movedToStep", stepId: STEP, quote: { start: 0, end: 8 } },
  );
  assert.equal(moved.target.mode === "response" && moved.target.stepId, STEP);
  assert.deepEqual(moved.quote, { start: 0, end: 8 });
  assert.equal(moved.suggestion, null);
  assert.equal(moved.body, "A fetus at 15 weeks isn't a person yet.");
  assert.equal(
    respondInput(moved, "Abortion ends a human life.", null)?.targetStepId,
    STEP,
  );
});

void test("a new argument carries its side, steps and framework, and waits for every step", () => {
  let state = run(
    initialComposer({ mode: "argument", debateId: DEBATE }),
    { type: "typed", body: "The money helps millions of people." },
    { type: "sideChosen", side: "yes" },
    { type: "frameworkChosen", framework: "consequences" },
    {
      type: "stepAdded",
      step: { type: "debate", debateId: STEP, question: "Q?", reason: "" },
    },
  );
  assert.equal(canPost(state), false, "a used debate needs its reason");
  assert.equal(hasDraft(state), true);
  state = run(
    state,
    { type: "stepRemoved", index: 0 },
    {
      type: "stepAdded",
      step: { type: "text", text: "The money would help millions." },
    },
  );
  assert.equal(canPost(state), true);
  assert.deepEqual(argumentInput(state, null), {
    debateId: DEBATE,
    side: "yes",
    body: "The money helps millions of people.",
    steps: [{ type: "text", text: "The money would help millions." }],
    framework: "consequences",
  });
});

void test("a proof answers the ask and cannot change its verb", () => {
  const proof = initialComposer({
    mode: "proof",
    debateId: DEBATE,
    postId: POST,
  });
  assert.equal(proof.verb, "proof");
  assert.equal(
    run(proof, { type: "verbChosen", verb: "challenge" }).verb,
    "proof",
  );
});
