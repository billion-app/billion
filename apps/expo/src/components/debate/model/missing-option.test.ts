import assert from "node:assert/strict";
import test from "node:test";

import { canSendMissing, missingOptionInput } from "./missing-option";

const device = { appVersion: "1.2.3", buildNumber: "45", platform: "ios" };

void test("the message says which list and which post it came from", () => {
  const input = missingOptionInput(
    "review",
    "post-9",
    "  Add a tone check ",
    device,
  );
  assert.equal(input.context, "missing-option:review:post-9");
  assert.equal(input.message, "Add a tone check");
  assert.equal(input.category, "content");
});

void test("each list names itself so Billion can tell them apart", () => {
  const a = missingOptionInput("framework", "d1", "something", device);
  const b = missingOptionInput("report", "d1", "something", device);
  assert.notEqual(a.context, b.context);
});

void test("Send waits for a message the server will accept", () => {
  assert.equal(canSendMissing("  hi  "), false);
  assert.equal(canSendMissing("hello"), true);
});
