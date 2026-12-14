import assert from "node:assert/strict";
import test from "node:test";

import { withMindChanged } from "./mind-count";

const post = (mindChanged: boolean, mindChanges: number) => ({
  id: "p1",
  signals: { mindChanges, wellArgued: { yes: 1, of: 2 } },
  viewer: { mindChanged, owes: false },
});

void test("a first mind change marks the post and counts once", () => {
  const changed = withMindChanged(post(false, 2));
  assert.equal(changed.viewer.mindChanged, true);
  assert.equal(changed.signals.mindChanges, 3);
  assert.deepEqual(changed.signals.wellArgued, { yes: 1, of: 2 });
  assert.equal(changed.viewer.owes, false);
});

void test("changing your mind again leaves the count alone", () => {
  const again = post(true, 3);
  assert.equal(withMindChanged(again), again);
});
