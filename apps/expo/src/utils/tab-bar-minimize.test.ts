import assert from "node:assert/strict";
import test from "node:test";

import { SCROLL_START, trackScroll } from "./tab-bar-minimize";

/** Scrolls a long page through each position and reports the bar after each. */
function run(...positions: number[]) {
  let track = SCROLL_START;
  let minimized = false;
  return positions.map((y) => {
    ({ track, minimized } = trackScroll(track, minimized, {
      y,
      contentHeight: 2000,
      viewHeight: 800,
    }));
    return minimized;
  });
}

void test("scrolling down shrinks the bar, scrolling up restores it", () => {
  assert.deepEqual(run(20, 80, 200, 190, 150), [
    false,
    true,
    true,
    true,
    false,
  ]);
});

void test("a small wobble changes nothing", () => {
  assert.deepEqual(run(200, 190, 200, 188), [true, true, true, true]);
});

void test("the top of the page always shows the whole bar", () => {
  assert.deepEqual(run(300, 10), [true, false]);
});

void test("bouncing past the end does not bring the bar back", () => {
  // 1200 is the end of this page; the rest is the rubber band returning.
  assert.deepEqual(run(1200, 1290, 1240, 1200), [true, true, true, true]);
});

void test("a page too short to scroll keeps the bar whole", () => {
  const result = trackScroll(SCROLL_START, true, {
    y: 60,
    contentHeight: 500,
    viewHeight: 800,
  });

  assert.equal(result.minimized, false);
});
