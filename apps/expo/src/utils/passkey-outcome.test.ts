import assert from "node:assert/strict";
import test from "node:test";

import { fromNativeError, fromServerError } from "./passkey-outcome";

void test("closing the passkey sheet is a cancel, not an error", () => {
  assert.deepEqual(fromNativeError({ error: "UserCancelled", message: "" }), {
    kind: "cancelled",
  });
  assert.deepEqual(fromNativeError({ error: "Aborted", message: "" }), {
    kind: "cancelled",
  });
});

void test("native failures say what went wrong", () => {
  const reason = (error: unknown) => {
    const outcome = fromNativeError(error);
    return outcome.kind === "failed" ? outcome.reason : outcome.kind;
  };
  assert.equal(reason({ error: "NotSupported" }), "unsupported");
  assert.equal(reason({ error: "NoCredentials" }), "noPasskey");
  assert.equal(reason({ error: "CredentialAlreadyExists" }), "alreadyAdded");
  assert.equal(reason({ error: "BadConfiguration" }), "unknown");
  assert.equal(reason(new Error("boom")), "unknown");
  assert.equal(reason(null), "unknown");
});

void test("server refusals map to what the person can do next", () => {
  const reason = (status: number, code?: string) =>
    fromServerError({ status, code }).reason;
  assert.equal(reason(429), "tooMany");
  assert.equal(reason(403, "SESSION_EXPIRED"), "signInAgain");
  assert.equal(reason(400, "LAST_SIGN_IN_METHOD"), "lastMethod");
  assert.equal(reason(401, "PASSKEY_NOT_FOUND"), "noPasskey");
  assert.equal(reason(400, "FAILED_TO_VERIFY_REGISTRATION"), "unknown");
  assert.equal(reason(500), "unknown");
});
