import assert from "node:assert/strict";
import test from "node:test";

import { topicName } from "./topic-name";

void test("an official title is cut to its subject", () => {
  assert.equal(topicName("Wildfire."), "Wildfire");
  assert.equal(
    topicName("Hazardous materials: metal shredding facilities."),
    "Hazardous materials",
  );
});

void test("a title without a subject line is kept whole", () => {
  assert.equal(
    topicName("Heat Workforce Standards Act of 2025"),
    "Heat Workforce Standards",
  );
  assert.equal(topicName("PROTOCOL Act"), "PROTOCOL");
  assert.equal(topicName(": untitled"), ": untitled");
});
