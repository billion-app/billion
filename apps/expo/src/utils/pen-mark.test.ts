import assert from "node:assert/strict";
import test from "node:test";

import { penMark, penUndone } from "./pen-mark";

const points = (place: number) =>
  penMark(place, 24, 14, 13)
    .slice(1)
    .split("L")
    .map((pair) => pair.split(" ").map(Number) as [number, number]);

const span = (values: number[]) => ({
  from: Math.min(...values),
  to: Math.max(...values),
});

void test("at rest the stroke loops round its dot", () => {
  for (const place of [0, 1, 4]) {
    const x = span(points(place).map(([px]) => px));
    const dot = 14 + place * 24;
    assert.equal(penUndone(place), 0);
    assert.ok(x.from < dot - 6 && x.to > dot + 6);
    assert.ok(x.to - x.from < 24);
  }
});

void test("between two dots it pulls out and reaches across", () => {
  const x = span(points(1.5).map(([px]) => px));
  assert.equal(penUndone(1.5), 1);
  assert.ok(x.from < 14 + 24 + 6 && x.to > 14 + 48 - 6);
});

void test("the stroke never jumps as the row moves", () => {
  let last = points(0);
  for (let step = 1; step <= 400; step += 1) {
    const next = points(step / 100);
    next.forEach(([x, y], i) => {
      const [wasX = 0, wasY = 0] = last[i] ?? [];
      assert.ok(Math.hypot(x - wasX, y - wasY) < 4, `at ${step / 100}`);
    });
    last = next;
  }
});

void test("the drawing stays inside its box", () => {
  for (let step = 0; step <= 500; step += 5) {
    for (const [x, y] of points(step / 100)) {
      assert.ok(x >= 1 && x <= 14 * 2 + 5 * 24 - 1, `x ${x}`);
      assert.ok(y >= 2 && y <= 24, `y ${y}`);
    }
  }
});
