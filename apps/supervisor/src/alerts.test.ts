import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import type { RunResult } from "./run.js";
import {
  alertConfigFrom,
  alertFor,
  composeAlert,
  queueInvestigation,
} from "./alerts.js";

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

void test("the host investigator emails a queued incident it cannot fix, with its findings above the alert", async () => {
  const stateDir = mkdtempSync(join(tmpdir(), "incident-test-"));
  const email = composeAlert("failing", job, failed, 0);
  await queueInvestigation(join(stateDir, "incidents"), {
    jobId: job.id,
    description: job.description,
    failedAt: "2026-12-22T15:00:00.000Z",
    email,
  });

  const investigator = fileURLToPath(
    new URL(
      "../../../deploy/big-mac/billion-investigate-failures.mjs",
      import.meta.url,
    ),
  );
  const printed = execFileSync("node", [investigator, "--dry-run"], {
    encoding: "utf8",
    env: {
      PATH: process.env.PATH,
      BILLION_STATE_DIR: stateDir,
      BILLION_LOG_DIR: stateDir,
      BILLION_CONFIG_DIR: stateDir,
    },
  });

  assert.match(
    printed,
    /^Subject: \[Billion\] open-states-ca-daily is failing$/m,
  );
  assert.match(printed, /Claude could not fix this on its own/);
  assert.match(printed, /No agent ran: the host has no Claude token/);
  assert.ok(printed.indexOf("Original alert") < printed.indexOf("25 deferred"));
  assert.equal(readdirSync(join(stateDir, "incidents/pending")).length, 1);
});
