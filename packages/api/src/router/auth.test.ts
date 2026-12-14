import assert from "node:assert/strict";
import test from "node:test";

import type { AuthProviderEnv } from "@acme/auth/providers";

import { createTRPCRouter } from "../trpc";
import { authRouter } from "./auth";

const KEYS = [
  "NODE_ENV",
  "AUTH_APPLE_BUNDLE_ID",
  "AUTH_DISCORD_ID",
  "AUTH_DISCORD_SECRET",
  "AUTH_DEV_PASSWORD_LOGIN",
] as const;

async function methodsWith(env: AuthProviderEnv) {
  const saved = KEYS.map((key) => [key, process.env[key]] as const);
  for (const key of KEYS) {
    const value = env[key];
    if (value === undefined) Reflect.deleteProperty(process.env, key);
    else process.env[key] = value;
  }
  try {
    const caller = createTRPCRouter(authRouter).createCaller({
      db: {} as never,
      session: null,
      authApi: {} as never,
    });
    return await caller.methods();
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) Reflect.deleteProperty(process.env, key);
      else process.env[key] = value;
    }
  }
}

void test("a server with no sign-in configured offers no buttons", async () => {
  assert.deepEqual(await methodsWith({ NODE_ENV: "production" }), []);
});

void test("Apple is offered only once its bundle id is set", async () => {
  assert.deepEqual(await methodsWith({ AUTH_APPLE_BUNDLE_ID: "" }), []);
  assert.deepEqual(
    await methodsWith({
      NODE_ENV: "production",
      AUTH_APPLE_BUNDLE_ID: "app.billion-news.billion",
    }),
    ["apple"],
  );
});

void test("Discord needs both its id and its secret", async () => {
  assert.deepEqual(await methodsWith({ AUTH_DISCORD_ID: "id" }), []);
  assert.deepEqual(
    await methodsWith({ AUTH_DISCORD_ID: "id", AUTH_DISCORD_SECRET: "secret" }),
    ["discord"],
  );
});

void test("dev email login needs the explicit flag and is refused in production", async () => {
  assert.deepEqual(await methodsWith({ NODE_ENV: "development" }), []);
  assert.deepEqual(
    await methodsWith({
      NODE_ENV: "development",
      AUTH_DEV_PASSWORD_LOGIN: "true",
    }),
    ["devPassword"],
  );
  const originalError = console.error;
  console.error = () => undefined;
  try {
    assert.deepEqual(
      await methodsWith({
        NODE_ENV: "production",
        AUTH_DEV_PASSWORD_LOGIN: "true",
      }),
      [],
    );
  } finally {
    console.error = originalError;
  }
});
