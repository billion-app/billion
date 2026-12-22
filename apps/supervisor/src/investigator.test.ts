import assert from "node:assert/strict";
import test from "node:test";

interface Incident {
  readonly jobId: string;
  readonly state?: string;
  readonly pr?: { url: string; number: number };
  readonly [key: string]: unknown;
}
interface Email {
  subject: string;
  text: string;
}
interface Investigator {
  advance(incident: Incident, world: unknown): Promise<Incident>;
  MAX_MERGES_PER_DAY: number;
}

const { advance, MAX_MERGES_PER_DAY } = (await import(
  new URL(
    "../../../deploy/big-mac/billion-investigate-failures.mjs",
    import.meta.url,
  ).href
)) as Investigator;

const pr = { url: "https://github.com/billion-app/billion/pull/9", number: 9 };

function world(overrides: Record<string, unknown> = {}) {
  let clock = Date.parse("2026-12-22T16:00:00Z");
  const sent: Email[] = [];
  const runs: string[] = [];
  const merged: number[] = [];
  let job: Record<string, unknown> | undefined;
  return {
    sent,
    runs,
    merged,
    finishJob(exitCode: number) {
      clock += 60_000;
      job = {
        lastFinishedAt: new Date(clock).toISOString(),
        lastExitCode: exitCode,
        consecutiveFailures: exitCode === 0 ? 0 : 2,
      };
    },
    api: {
      now: () => new Date((clock += 1000)),
      investigate: () =>
        Promise.resolve({
          outcome: "fixed",
          summary: "Fixed the parser.",
          title: "fix: parser",
        }),
      openPullRequest: () => Promise.resolve(pr),
      checks: () => Promise.resolve("passed"),
      merge: (p: { number: number }) => {
        merged.push(p.number);
        return Promise.resolve("a".repeat(40));
      },
      isDeployed: () => Promise.resolve(true),
      requestRun: (jobId: string) => runs.push(jobId),
      job: () => job,
      mergesInLastDay: () => 0,
      send: (email: Email) => {
        sent.push(email);
        return Promise.resolve();
      },
      ...overrides,
    },
  };
}

const incident: Incident = {
  jobId: "content-images-daily",
  description: "Generate header art",
  failedAt: "2026-12-22T15:00:00.000Z",
  email: {
    subject: "[Billion] content-images-daily is failing",
    text: "exit 1",
  },
};

async function settle(start: Incident, api: unknown): Promise<Incident> {
  let current = start;
  for (;;) {
    const next = await advance(current, api);
    if (next === current) return current;
    current = next;
  }
}

void test("a fix that merges, deploys and reruns green closes without emailing the owner", async () => {
  const w = world();
  const waiting = await settle(incident, w.api);
  assert.equal(waiting.state, "awaiting-rerun");
  assert.deepEqual(w.merged, [9]);
  assert.deepEqual(w.runs, ["content-images-daily"]);

  w.finishJob(0);
  const closed = await settle(waiting, w.api);
  assert.equal(closed.state, "closed");
  assert.equal(w.sent.length, 0);
});

void test("a failure the agent cannot fix emails the owner once, and again when it recovers", async () => {
  const w = world({
    investigate: () =>
      Promise.resolve({ outcome: "cannot-fix", summary: "The site is down." }),
  });
  const escalated = await settle(incident, w.api);
  assert.equal(escalated.state, "escalated");
  assert.equal(w.sent.length, 1);
  assert.match(
    w.sent[0]!.text,
    /could not fix this on its own[\s\S]*The site is down/,
  );

  w.finishJob(1);
  assert.equal((await settle(escalated, w.api)).state, "escalated");
  w.finishJob(0);
  assert.equal((await settle(escalated, w.api)).state, "closed");
  assert.equal(w.sent.length, 2);
  assert.match(w.sent[1]!.subject, /recovered/);
});

void test("a deployed fix that still fails emails the owner with the PR", async () => {
  const w = world();
  const waiting = await settle(incident, w.api);
  w.finishJob(1);
  const escalated = await settle(waiting, w.api);
  assert.equal(escalated.state, "escalated");
  assert.match(
    w.sent[0]!.text,
    /still fails after its fix was deployed, https:\/\/github.com\/billion-app\/billion\/pull\/9/,
  );
});

void test("red CI never merges", async () => {
  const w = world({ checks: () => Promise.resolve("failed") });
  const escalated = await settle(incident, w.api);
  assert.equal(escalated.state, "escalated");
  assert.deepEqual(w.merged, []);
  assert.match(w.sent[0]!.text, /CI failed/);
});

void test("past the daily merge budget, a passing fix waits in its PR for the owner", async () => {
  const w = world({ mergesInLastDay: () => MAX_MERGES_PER_DAY });
  const escalated = await settle(incident, w.api);
  assert.equal(escalated.state, "escalated");
  assert.deepEqual(w.merged, []);
  assert.match(w.sent[0]!.text, /waits for you: https/);
});

void test("a one-off failure is rerun, and only a second failure reaches the owner", async () => {
  const w = world({
    investigate: () =>
      Promise.resolve({ outcome: "transient", summary: "Network blip." }),
  });
  const waiting = await settle(incident, w.api);
  assert.equal(waiting.state, "awaiting-rerun");
  assert.equal(w.sent.length, 0);
  w.finishJob(1);
  assert.equal((await settle(waiting, w.api)).state, "escalated");
  assert.match(w.sent[0]!.text, /rerun failed too/);
});
