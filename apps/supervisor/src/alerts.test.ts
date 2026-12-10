import assert from "node:assert/strict";
import test from "node:test";

import type { RunResult } from "./run.js";
import { alertConfigFrom, alertFor, composeAlert } from "./alerts.js";

const job = { id: "open-states-ca-daily", description: "Refresh CA measures" };
const failed: RunResult = {
  exitCode: 1,
  timedOut: false,
  durationMs: 90_000,
  outputTail: ["CA: wrote 0 bills; 25 deferred: no usable bill text yet"],
};

void test("emails once when a healthy job starts failing, not on every retry", () => {
  assert.equal(alertFor(0, false), "failing");
  assert.equal(alertFor(1, false), undefined);
  assert.equal(alertFor(7, false), undefined);
});

void test("emails once when a failing job recovers, and never for routine success", () => {
  assert.equal(alertFor(3, true), "recovered");
  assert.equal(alertFor(0, true), undefined);
});

void test("alerts stay off until the sender, recipients and key are all set", () => {
  assert.equal(alertConfigFrom({}), undefined);
  assert.equal(
    alertConfigFrom({
      RESEND_API_KEY: "key",
      SUPERVISOR_ALERT_FROM_EMAIL: "alerts@example.com",
    }),
    undefined,
  );
  assert.deepEqual(
    alertConfigFrom({
      RESEND_API_KEY: "key",
      SUPERVISOR_ALERT_FROM_EMAIL: "alerts@example.com",
      SUPERVISOR_ALERT_TO_EMAIL: "a@example.com, b@example.com",
    }),
    {
      apiKey: "key",
      from: "alerts@example.com",
      to: ["a@example.com", "b@example.com"],
    },
  );
});

void test("a failure email names the job and carries the output that explains it", () => {
  const email = composeAlert("failing", job, failed, 0);
  assert.match(email.subject, /open-states-ca-daily is failing/);
  assert.match(email.text, /exited with code 1/);
  assert.match(email.text, /no usable bill text yet/);
});

void test("a timed-out run is described as stopped, not as an exit code", () => {
  const email = composeAlert("failing", job, { ...failed, timedOut: true }, 0);
  assert.match(email.text, /was stopped/);
});
