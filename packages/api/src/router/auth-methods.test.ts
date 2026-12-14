import assert from "node:assert/strict";
import test from "node:test";

import { resolveAuthProviders, signInMethods } from "@acme/auth/providers";

void test("passkeys come first when the server has a relying party", () => {
  const providers = resolveAuthProviders({
    AUTH_PASSKEY_RP_ID: "billion-news.app",
    AUTH_APPLE_BUNDLE_ID: "app.billion-news.billion",
    AUTH_DEV_PASSWORD_LOGIN: "true",
  });
  assert.deepEqual(signInMethods(providers), [
    "passkey",
    "apple",
    "devPassword",
  ]);
  assert.deepEqual(providers.passkey, {
    rpID: "billion-news.app",
    origins: ["https://billion-news.app", "https://www.billion-news.app"],
  });
});

void test("no relying party, no passkey button", () => {
  assert.deepEqual(
    signInMethods(resolveAuthProviders({ AUTH_APPLE_BUNDLE_ID: "x" })),
    ["apple"],
  );
});

void test("listed origins replace the defaults and must fit the rpID", () => {
  const local = resolveAuthProviders({
    AUTH_PASSKEY_RP_ID: "localhost",
    AUTH_PASSKEY_ORIGINS: "http://localhost:3000, http://localhost:3109",
  });
  assert.deepEqual(local.passkey?.origins, [
    "http://localhost:3000",
    "http://localhost:3109",
  ]);

  const errors: unknown[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => errors.push(args);
  try {
    for (const origins of [
      "https://evil.example",
      "http://billion-news.app",
      "https://notbillion-news.app",
    ]) {
      const providers = resolveAuthProviders({
        AUTH_PASSKEY_RP_ID: "billion-news.app",
        AUTH_PASSKEY_ORIGINS: origins,
      });
      assert.equal(providers.passkey, null, origins);
    }
  } finally {
    console.error = original;
  }
  assert.equal(errors.length, 3);
});
