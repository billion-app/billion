import assert from "node:assert/strict";
import test from "node:test";

import { scrollToClear } from "./toast-clear";

const view = { scrollY: 100, viewport: 800, cover: 90 };
// The toast covers content from 810 to 900.

void test("buttons under the toast scroll up to sit just above it", () => {
  assert.equal(
    scrollToClear({ ...view, targets: [{ top: 820, bottom: 860 }] }),
    58,
  );
});

void test("buttons already clear of the toast don't scroll", () => {
  assert.equal(
    scrollToClear({ ...view, targets: [{ top: 700, bottom: 740 }] }),
    0,
  );
});

void test("buttons below the screen are left for the reader to scroll to", () => {
  assert.equal(
    scrollToClear({ ...view, targets: [{ top: 950, bottom: 990 }] }),
    0,
  );
});

void test("buttons cut by the screen's bottom edge come fully into view", () => {
  assert.equal(
    scrollToClear({ ...view, targets: [{ top: 880, bottom: 920 }] }),
    118,
  );
});

void test("no toast, no scroll", () => {
  assert.equal(
    scrollToClear({ ...view, cover: 0, targets: [{ top: 820, bottom: 860 }] }),
    0,
  );
});
