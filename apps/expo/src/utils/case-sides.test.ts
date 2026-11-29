import assert from "node:assert/strict";
import test from "node:test";

import { caseSides, sideInitial } from "./case-sides";

void test("a caption splits into its two named sides", () => {
  assert.deepEqual(caseSides("Novotny v. Moore"), ["Novotny", "Moore"]);
  assert.deepEqual(caseSides("Mullin v. Friends of the Ruidosa Church"), [
    "Mullin",
    "Friends of the Ruidosa Church",
  ]);
});

void test("a caption without an opponent never gains one", () => {
  assert.equal(caseSides("In re Gault"), null);
  assert.equal(caseSides("Verdict"), null);
});

void test("initials skip a leading article", () => {
  assert.equal(sideInitial("The Ruidosa Church"), "R");
  assert.equal(sideInitial("moore"), "M");
});
