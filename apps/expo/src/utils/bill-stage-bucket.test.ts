import assert from "node:assert/strict";
import test from "node:test";

import { billProgressFromStatus, billWasVetoed } from "./bill-progress";
import { stageBucket } from "./bill-stage-bucket";

void test("each status lands in the furthest bucket it establishes", () => {
  const bucket = (status: string) =>
    stageBucket(billProgressFromStatus(status));

  assert.equal(bucket("Introduced"), "early");
  assert.equal(bucket("Passed Committee"), "committee");
  assert.equal(bucket("Passed House"), "oneChamber");
  assert.equal(bucket("Passed Senate"), "oneChamber");
  assert.equal(bucket("Agreed to by both chambers"), "both");
  assert.equal(bucket("Enacted"), "decided");
  assert.equal(bucket("Vetoed"), "decided");
});

void test("only a veto marks the path as stopped", () => {
  assert.equal(billWasVetoed("Vetoed"), true);
  assert.equal(billWasVetoed("Enacted"), false);
  assert.equal(billWasVetoed(undefined), false);
});
