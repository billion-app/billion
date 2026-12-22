import assert from "node:assert/strict";
import test from "node:test";

import { offeredMethods, shownEmail } from "./sign-in-methods";

void test("a passkey comes first, whatever order the server sends", () => {
  assert.deepEqual(
    offeredMethods(["devPassword", "email", "apple", "passkey"], {
      apple: true,
      passkey: true,
    }),
    ["passkey", "apple", "email", "devPassword"],
  );
});

void test("only methods both the server and this device can do", () => {
  assert.deepEqual(
    offeredMethods(["passkey", "apple", "email"], {
      apple: false,
      passkey: false,
    }),
    ["email"],
  );
  assert.deepEqual(offeredMethods(["apple"], { apple: true, passkey: true }), [
    "apple",
  ]);
  assert.deepEqual(
    offeredMethods(["passkey", "somethingNew"], { apple: true, passkey: true }),
    ["passkey"],
  );
});

void test("a passkey-only account's placeholder email stays hidden", () => {
  assert.equal(shownEmail("x1y2@passkey.invalid"), null);
  assert.equal(shownEmail("priya@example.com"), "priya@example.com");
  assert.equal(shownEmail(undefined), null);
});
