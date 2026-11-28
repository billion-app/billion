import assert from "node:assert/strict";
import test from "node:test";

import { hemicycle } from "./hemicycle";

const centre = { x: 100, y: 130 };

for (const [seats, rows] of [
  [435, 11],
  [100, 4],
] as const) {
  void test(`a chamber of ${seats} draws exactly ${seats} seats`, () => {
    const drawn = hemicycle({ seats, rows, inner: 38, outer: 88, centre });

    assert.equal(drawn.length, seats);
    for (const seat of drawn) {
      assert.ok(seat.y <= centre.y + 0.001);
      assert.ok(Math.hypot(seat.x - 100, seat.y - 130) <= 88.001);
    }
    // Listed from one side of the room to the other.
    assert.ok((drawn[0]?.x ?? 100) < 100);
    assert.ok((drawn.at(-1)?.x ?? 100) > 100);
  });
}
