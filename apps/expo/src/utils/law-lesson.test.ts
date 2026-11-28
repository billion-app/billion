import assert from "node:assert/strict";
import test from "node:test";

import {
  followRing,
  fractionAt,
  restingStep,
  stepsReached,
} from "./law-lesson";

void test("a finger position is read clockwise from the top", () => {
  assert.equal(fractionAt(100, 50, 0), 0);
  assert.equal(fractionAt(100, 100, 50), 0.25);
  assert.equal(fractionAt(100, 50, 100), 0.5);
  assert.equal(fractionAt(100, 0, 50), 0.75);
});

void test("the dot follows a nearby finger in either direction", () => {
  assert.equal(followRing(0.2, 0.3), 0.3);
  assert.equal(followRing(0.3, 0.2), 0.2);
});

void test("a touch across the ring cannot skip steps", () => {
  assert.equal(followRing(0.1, 0.6), 0.1);
  assert.equal(followRing(0, 0.5), 0);
});

void test("the top of the ring means whichever end the dot is near", () => {
  assert.equal(followRing(0.9, 0.02), 1);
  assert.equal(followRing(0.05, 0.97), 0);
});

void test("a step counts once its quarter is complete", () => {
  assert.equal(stepsReached(0.2), 0);
  assert.equal(stepsReached(0.25), 1);
  assert.equal(stepsReached(0.74), 2);
  assert.equal(stepsReached(1), 4);
  assert.equal(restingStep(0.4), 2);
  assert.equal(restingStep(0.1), 0);
});
