import assert from "node:assert/strict";
import { test } from "node:test";

import { land, scatter, span, typed } from "./motion";

void test("a scene starts still and finishes settled", () => {
  for (const ease of [span, land]) {
    assert.ok(Math.abs(ease(0, 0.2, 0.4)) < 1e-9);
    assert.equal(ease(1, 0.2, 0.4), 1);
  }
  assert.equal(span(0.3, 0.2, 0.4).toFixed(3), "0.500");
});

void test("scattered places repeat and stay in range", () => {
  for (let index = 0; index < 60; index++) {
    const place = scatter(index, 1);
    assert.equal(place, scatter(index, 1));
    assert.ok(place >= 0 && place < 1);
  }
});

void test("the search box types one search, then replaces it", () => {
  const searches = [
    { text: "signs", from: 0.1, to: 0.2 },
    { text: "parking", from: 0.4, to: 0.5 },
  ];
  assert.equal(typed(0, searches), "");
  assert.equal(typed(0.3, searches), "signs");
  assert.equal(typed(0.4, searches), "");
  assert.equal(typed(1, searches), "parking");
});
