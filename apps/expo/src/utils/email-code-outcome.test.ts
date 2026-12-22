import assert from "node:assert/strict";
import test from "node:test";

import { cleanCode, emailCodeFailure } from "./email-code-outcome";

void test("every refused code reads the same, so no answer hints at an account", () => {
  for (const code of ["INVALID_OTP", "OTP_EXPIRED", "TOO_MANY_ATTEMPTS"]) {
    assert.equal(emailCodeFailure({ status: 400, code }), "wrongCode");
  }
});

void test("limits, stale sessions and bad addresses each get their own message", () => {
  assert.equal(
    emailCodeFailure({ status: 429, code: "TOO_MANY_CODES" }),
    "tooMany",
  );
  assert.equal(emailCodeFailure({ status: 429 }), "tooMany");
  assert.equal(
    emailCodeFailure({ status: 403, code: "SESSION_EXPIRED" }),
    "signInAgain",
  );
  assert.equal(
    emailCodeFailure({ status: 400, code: "INVALID_EMAIL" }),
    "invalidEmail",
  );
  assert.equal(emailCodeFailure({ status: 500 }), "unknown");
});

void test("a pasted code keeps only its six digits", () => {
  assert.equal(cleanCode("123 456"), "123456");
  assert.equal(cleanCode("12-34-56-7"), "123456");
});
