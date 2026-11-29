import assert from "node:assert/strict";
import { test } from "node:test";

import { alertStep, alertView, LAST_STEP } from "./alert-steps";

void test("alerts arrive one at a time, then quiet hours", () => {
  assert.deepEqual([0, 0.1, 0.3, 0.5, 0.9].map(alertStep), [0, 1, 2, 3, 4]);
  assert.deepEqual(alertView(2, {}, false).showing, ["follow", "orders"]);
});

void test("quiet hours hold every alert", () => {
  const view = alertView(LAST_STEP, {}, false);
  assert.equal(view.night, true);
  assert.deepEqual(view.showing, []);
});

void test("the reader's choice outranks the scroll", () => {
  assert.deepEqual(alertView(3, { orders: false }, false).showing, [
    "follow",
    "bills",
  ]);
  assert.equal(alertView(LAST_STEP, { quiet: false }, false).night, false);
  assert.equal(alertView(1, { quiet: true }, false).night, true);
});

void test("a still screen shows every chosen alert by day", () => {
  const view = alertView(0, {}, true);
  assert.deepEqual(view.showing, ["follow", "orders", "bills"]);
  assert.equal(view.night, false);
});
