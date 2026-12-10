import assert from "node:assert/strict";
import test from "node:test";

import { DISPUTE_STATE_LABEL, disputeState } from "./dispute-state";
import { labels } from "./dom/reader-labels";

const label = (...args: Parameters<typeof disputeState>) => {
  const state = disputeState(...args);
  return state.kind === "unanswered"
    ? `${state.count} unanswered`
    : DISPUTE_STATE_LABEL[state.kind];
};

void test("a dispute's state says what is true of its arguments, never who leads", () => {
  assert.equal(label(["for", "against"], 2), "2 unanswered");
  assert.equal(label(["for", "against", "mixed"], 0), "Contested");
  assert.equal(
    label(["against", "against", "against", "against"], 0),
    "One side so far",
  );
  assert.equal(label(["for"], 0), "One side so far");
  assert.equal(label(["mixed", "mixed"], 0), "Neither side argued yet");
  assert.equal(label([], 0), "No arguments yet");
});

void test("every dispute state label is translated for the reader", () => {
  for (const key of Object.values(DISPUTE_STATE_LABEL))
    assert.ok(labels[key], `Missing reader translation: ${key}`);
});
