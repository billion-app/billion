import assert from "node:assert/strict";
import test from "node:test";

import { bandAt, labelPath, pointAt, pulledBy, ringFor } from "./ring-geometry";

const ring = ringFor(380);

void test("a touch on a band finds that band, clockwise from the top", () => {
  for (const [index, degrees] of [45, 135, 225, 315].entries()) {
    const { x, y } = pointAt(ring, degrees);
    assert.equal(bandAt(ring, x, y, 4), index);
  }
});

void test("a pulled band can still be touched, the picture cannot", () => {
  const far = pointAt(ring, 45, ring.radius + ring.pull);

  assert.equal(bandAt(ring, far.x, far.y, 4), 0);
  assert.equal(bandAt(ring, ring.size / 2, ring.size / 2, 4), null);
  assert.equal(bandAt(ring, 0, 0, 4), null);
});

void test("only dragging away from the centre pulls a band out", () => {
  // The first band points up and to the right.
  assert.ok(pulledBy(ring, 0, { x: 20, y: -20 }, 0, 4) > 20);
  assert.equal(pulledBy(ring, 0, { x: -20, y: 20 }, 0, 4), 0);
  assert.equal(pulledBy(ring, 0, { x: 20, y: 20 }, 0, 4), 0);
});

void test("a band gives a little past its travel and then holds", () => {
  const far = pulledBy(ring, 0, { x: 900, y: -900 }, 0, 4);

  assert.ok(far > ring.pull);
  assert.ok(far <= ring.pull * 1.25);
  assert.ok(pulledBy(ring, ring.pull, { x: -900, y: 900 }, 0, 4) === 0);
});

void test("names under the ring run left to right", () => {
  const start = (index: number) =>
    Number(/^M([\d.]+)/u.exec(labelPath(ring, index, 4, 14))?.[1]);

  // Upper bands start on their anticlockwise end, lower ones on the other.
  assert.ok(start(0) < ring.size / 2 + 1);
  assert.ok(start(1) < start(0) + 1);
  assert.ok(start(2) < ring.size / 2);
});
