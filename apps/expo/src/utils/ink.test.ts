import assert from "node:assert/strict";
import test from "node:test";

import { inkBlob, inkLine, inkNoise, inkStroke, inkTilt } from "./ink";

void test("a record's lines are drawn the same way every time", () => {
  const draw = (seed: string) => {
    const noise = inkNoise(seed);
    return [
      inkStroke({ x: 0, y: 0 }, { x: 20, y: 0 }, noise),
      inkBlob({ x: 8, y: 8 }, 6, noise),
      inkLine(360, 3, noise),
    ].join("|");
  };
  assert.equal(draw("bill-1"), draw("bill-1"));
  assert.notEqual(draw("bill-1"), draw("bill-2"));
});

void test("noise stays in range and every path is made of numbers", () => {
  const noise = inkNoise("range");
  for (let i = 0; i < 500; i += 1) {
    const value = noise();
    assert.ok(value >= -1 && value <= 1);
  }
  assert.doesNotMatch(inkLine(10, 3, noise), /NaN|undefined/);
  assert.match(inkLine(360, 3, noise), /^M1 .*Q.* 359 /);
});

void test("pictures lean a little, one way or the other", () => {
  const tilts = Array.from({ length: 40 }, (_, i) => inkTilt(`card-${i}`));
  assert.ok(tilts.every((t) => Math.abs(t) >= 1.4 && Math.abs(t) <= 2.4));
  assert.ok(tilts.some((t) => t < 0) && tilts.some((t) => t > 0));
});
