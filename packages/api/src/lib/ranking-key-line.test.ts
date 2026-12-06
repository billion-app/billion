import assert from "node:assert/strict";
import test from "node:test";

import { keyLine } from "./ranking-key-line";

void test("picks the first sentence that carries a marked phrase", () => {
  assert.equal(
    keyLine(
      "The bill would limit corporate purchases. It caps owners at **10 single-family homes**. It also adds a **public database**.",
    ),
    "It caps owners at **10 single-family homes**.",
  );
});

void test("returns nothing when the hook marks no phrase", () => {
  assert.equal(keyLine("A plain sentence. Another one."), undefined);
  assert.equal(keyLine(null), undefined);
});
