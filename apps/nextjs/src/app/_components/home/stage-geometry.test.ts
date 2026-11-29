import assert from "node:assert/strict";
import { test } from "node:test";

import { fieldAt, stageGround, stagePage, windowCut } from "./stage-geometry";

const view = { width: 1440, height: 860 };
const phone = { top: 80, left: 545, width: 350, height: 740 };

void test("the field fills the window on the first chapter", () => {
  const field = fieldAt(0, view, phone);
  assert.deepEqual(
    [field.top, field.side, field.bottom, field.radius, field.opacity],
    [0, 0, 0, 0, 1],
  );
});

void test("it draws in behind the phone and leaves no edge showing", () => {
  const leaving = fieldAt(0.5, view, phone);
  assert.ok(leaving.side > 0 && leaving.side < phone.left + 12);
  for (const t of [0.9, 1, 1.5, 2]) {
    assert.equal(fieldAt(t, view, phone).opacity, 0);
  }
});

void test("positions beyond the stage hold the end shapes", () => {
  assert.deepEqual(fieldAt(-3, view, phone), fieldAt(-1, view, phone));
  assert.equal(fieldAt(5, view, phone).side, fieldAt(1, view, phone).side);
});

void test("one chapter's screen gives way to the next at their shared edge", () => {
  const edge = 400;
  const leaving = windowCut({ top: edge - 860, bottom: edge }, phone);
  const arriving = windowCut({ top: edge, bottom: edge + 860 }, phone);
  const shown =
    phone.height * 2 -
    leaving.top -
    leaving.bottom -
    arriving.top -
    arriving.bottom;
  // Together they fill the phone, less the gap between them.
  assert.equal(shown, phone.height - 24);
});

void test("a chapter off the screen shows nothing", () => {
  assert.equal(windowCut({ top: 860, bottom: 1720 }, phone).hidden, true);
});

void test("the page and top bar agree with the chapter on screen", () => {
  assert.deepEqual([stagePage(0.6), stageGround(0)], ["cream", "accent"]);
  assert.deepEqual([stagePage(1), stageGround(1)], ["cream", "ivory"]);
  assert.deepEqual([stagePage(2), stageGround(2)], ["black", "black"]);
});
