import assert from "node:assert/strict";
import test from "node:test";

import { splitAround } from "../utils/split-around";
import { translateApp } from "./app-strings";

void test("the Terms say where to email about a moderation decision", () => {
  for (const language of ["en", "es", "zh"] as const)
    assert.ok(
      translateApp(language, "terms.tDebateBody", {
        email: "help@example.com",
      }).includes("help@example.com"),
      language,
    );
});

void test("an address is cut out of its paragraph so it can be a link", () => {
  assert.deepEqual(splitAround("Write to a@b.co, please.", "a@b.co"), [
    "Write to ",
    "a@b.co",
    ", please.",
  ]);
  assert.deepEqual(splitAround("No address here.", "a@b.co"), [
    "No address here.",
  ]);
});
