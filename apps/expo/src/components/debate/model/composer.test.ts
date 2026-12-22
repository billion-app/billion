import assert from "node:assert/strict";
import test from "node:test";

import type { ComposerAction, ComposerState } from "./composer";
import {
  argumentInput,
  canPost,
  composerReducer,
  currentFlag,
  draftOf,
  hasDraft,
  initialComposer,
  respondInput,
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
    flag: null,
    moveToStepId: STEP,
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
const FLAG = {
  fallacy: "hasty_generalization" as const,
  line: "one county in one year can't show what most cities do.",
};
const flagged = () => {
  const drafted = run(
    response(),
    { type: "typed", body: COUNTY },
    { type: "quoted", quote: { start: 0, end: 4 } },
  );
  return run(drafted, {
    type: "checked",
    verdict: { forDraft: draftOf(drafted), flag: FLAG, moveToStepId: null },
  });
};

void test("a flagged draft can't post until the writer gives a reason", () => {
  const state = flagged();
  assert.equal(canPost(state), false);
  const opened = run(state, { type: "reasonOpened" });
  assert.equal(
    canPost(run(opened, { type: "reasonTyped", reason: "No." })),
    false,
  );
  const answered = run(opened, {
    type: "reasonTyped",
    reason: "  It is the biggest county in the state.  ",
  });
  assert.equal(canPost(answered), true);
  assert.deepEqual(respondInput(answered, TARGET, null)?.flagReason, {
    fallacy: "hasty_generalization",
    reason: "It is the biggest county in the state.",
  });
});

void test("an edit lifts the flag until Billion checks the new words", () => {
  const edited = run(
    flagged(),
    { type: "reasonOpened" },
    { type: "reasonTyped", reason: "It is the biggest county in the state." },
    { type: "typed", body: "Statewide, most passed with over two-thirds." },
  );
  assert.equal(canPost(edited), true, "the server checks it on Post");
  assert.equal(
    respondInput(edited, TARGET, null)?.flagReason,
    undefined,
    "a reason for the old words is not sent with the new ones",
  );
  const cleared = run(edited, {
    type: "checked",
    verdict: { forDraft: draftOf(edited), flag: null, moveToStepId: null },
  });
  assert.equal(cleared.flag, null);
  assert.equal(canPost(cleared), true);
});

void test("a verdict for other quoted words or another kind is not this draft's", () => {
  const state = flagged();
  const requoted = run(state, {
    type: "quoted",
    quote: { start: 0, end: 9 },
  });
  assert.equal(currentFlag(requoted), null, "the old flag waits on a re-check");
  assert.equal(canPost(requoted), true);
  const before = run(response(), { type: "typed", body: COUNTY });
  const late = run(run(before, { type: "verbChosen", verb: "back_up" }), {
    type: "checked",
    verdict: { forDraft: draftOf(before), flag: FLAG, moveToStepId: null },
  });
  assert.equal(late.flag, null, "a check sent for the challenge is dropped");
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
      verdict: { forDraft: draftOf(drafted), flag: null, moveToStepId: STEP },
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
