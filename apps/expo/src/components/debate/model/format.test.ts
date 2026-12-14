import assert from "node:assert/strict";
import test from "node:test";

import { spoken } from "./format";

void test("a sentence that ends in a full stop gets no second one", () => {
  assert.equal(
    spoken("Step 2", "It cuts care for veterans.", "No responses yet"),
    "Step 2. It cuts care for veterans. No responses yet.",
  );
});

void test("spaces collapse and empty parts drop out", () => {
  assert.equal(
    spoken("Devon K.  challenges", "", null, "Is it fair?"),
    "Devon K. challenges. Is it fair?",
  );
});

void test("a closing quote after the stop counts as an ending", () => {
  assert.equal(
    spoken("“Under Prop. 43, many would fail.”"),
    "“Under Prop. 43, many would fail.”",
  );
});
