import assert from "node:assert/strict";
import test from "node:test";

import { optionToken } from "./sitting";

void test("option tokens refuse to sign in production without the auth secret", () => {
  const env = process.env as Record<string, string | undefined>;
  const saved = { secret: env.BETTER_AUTH_SECRET, mode: env.NODE_ENV };
  try {
    delete env.BETTER_AUTH_SECRET;
    env.NODE_ENV = "production";
    assert.throws(() => optionToken("attempt", "option"), /BETTER_AUTH_SECRET/);
  } finally {
    env.BETTER_AUTH_SECRET = saved.secret;
    env.NODE_ENV = saved.mode;
    if (saved.secret === undefined) delete env.BETTER_AUTH_SECRET;
    if (saved.mode === undefined) delete env.NODE_ENV;
  }
});
