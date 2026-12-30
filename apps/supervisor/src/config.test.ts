import assert from "node:assert/strict";
import test from "node:test";

import { findJob, jobs } from "./config.js";

void test("California reconciliation uses local discovery with bounded reviewed work", () => {
  const job = findJob("california-candidate-research-reconcile");
  assert.ok(job);
  assert.equal(job.env?.SCRAPER_SEARCH_PROVIDER, "searxng");
  assert.equal(job.env?.SCRAPER_TAVILY_MAX_SEARCHES_PER_RUN, undefined);
  assert.deepEqual(job.args, [
    "reconcile",
    "--snapshot",
    "latest",
    "--policy",
    "ca-california-candidate-research-2026-10-30-v2",
    "--include-pilot-races",
    "--apply",
    "--max-races",
    "48",
    "--max-candidates",
    "96",
    "--max-source-requests",
    "500",
    "--max-source-bytes",
    "250000000",
    "--max-model-calls",
    "192",
    "--max-input-tokens",
    "4000000",
    "--concurrency",
    "1",
  ]);
  assert.deepEqual(job.schedule, { kind: "manual" });
  assert.equal(job.env?.SCRAPER_FALLBACK_PRIORITY, "primary");
  assert.equal(job.env?.SCRAPER_FALLBACK_MODEL, "gpt-6-luna");
  assert.equal(job.env?.SCRAPER_FALLBACK_REASONING_EFFORT, "low");
  assert.equal(job.env?.CANDIDATE_RESEARCH_REVIEW_MODEL, "gpt-6-astra");
  assert.equal(job.idleTimeoutMinutes, 30);
  assert.equal(job.maxRuntimeHours, 12);
});

void test("job ids are unique", () => {
  const ids = jobs.map((job) => job.id);
  assert.equal(new Set(ids).size, ids.length);
});

void test("legacy pilot research cannot bypass ballot demand on a schedule", () => {
  for (const id of [
    "candidate-research-twice-daily",
    "candidate-research-lt-governor-twice-daily",
  ]) {
    assert.deepEqual(findJob(id)?.schedule, { kind: "manual" });
  }
});

void test("every job is reachable by id", () => {
  for (const job of jobs) {
    assert.equal(findJob(job.id)?.id, job.id);
  }
  assert.equal(findJob("no-such-job"), undefined);
});

void test("every supported state has an isolated daily refresh", () => {
  const stateCodes = ["ca", "ma", "nc", "tx"];
  for (const stateCode of stateCodes) {
    const job = findJob(`open-states-${stateCode}-daily`);
    assert.ok(job, `${stateCode} has no daily Open States job`);
    assert.deepEqual(job.args, [
      "open-states",
      "--recent",
      "100",
      "--retain",
      "50",
      "--retention-days",
      "90",
      "--concurrency",
      "4",
    ]);
    assert.equal(job.env?.OPEN_STATES_STATES, stateCode);
    assert.equal(job.schedule.kind, "daily");
  }
  assert.equal(findJob("open-states-mo-daily"), undefined);
});

void test("daily Congress refresh applies the editorial retention policy", () => {
  const job = findJob("congress-daily");
  assert.ok(job, "daily Congress job is missing");
  assert.deepEqual(job.args, [
    "congress",
    "--recent",
    "80",
    "--retain",
    "50",
    "--retention-days",
    "90",
    "--concurrency",
    "4",
  ]);
});

void test("bill interest scoring runs before source refreshes", () => {
  const job = findJob("bill-interest-daily");
  assert.ok(job, "daily bill-interest job is missing");
  assert.deepEqual(job.args, ["--limit", "1000", "--concurrency", "4"]);
  assert.deepEqual(job.schedule, { kind: "daily", hour: 2, minute: 0 });
  assert.equal(job.priority, 0);
});

void test("the floor watcher runs every 15 minutes ahead of the daily refreshes, on a small budget", () => {
  const job = findJob("congress-floor");
  assert.ok(job, "congress-floor job is missing");
  assert.equal(job.script, "main.js");
  assert.deepEqual(job.args, ["congress-floor"]);
  assert.deepEqual(job.schedule, { kind: "interval", everyMinutes: 15 });
  assert.equal(job.priority, 0);
  assert.deepEqual(job.env, { SCRAPER_MAX_NEW_ITEMS_PER_RUN: "3" });
});

void test("image jobs keep suitability review enabled", () => {
  for (const id of [
    "content-images-daily",
    "court-image-smoke",
    "backfill-content-images",
  ]) {
    const job = findJob(id);
    assert.ok(job, `${id} is missing`);
    assert.ok(
      !job.args.includes("--skip-review"),
      `${id} bypasses image review`,
    );
  }
});

void test("court image smoke test is real, reviewed, and bounded", () => {
  const job = findJob("court-image-smoke");
  assert.ok(job, "court image smoke job is missing");
  assert.deepEqual(job.args, [
    "--type",
    "court_case",
    "--bill-limit",
    "0",
    "--other-limit",
    "1",
    "--concurrency",
    "1",
  ]);
  assert.deepEqual(job.schedule, { kind: "manual" });
  assert.ok(!job.args.includes("--dry-run"));
  assert.ok(!job.args.includes("--skip-review"));
});

void test("court brief backfill is manual, bounded, and brief-only", () => {
  const job = findJob("backfill-court-briefs");
  assert.ok(job, "court brief backfill job is missing");
  assert.deepEqual(job.args, [
    "--type",
    "court_case",
    "--mode",
    "missing",
    "--limit",
    "1000",
    "--assets",
    "briefs",
    "--concurrency",
    "2",
    "--apply",
    "--yes",
  ]);
  assert.deepEqual(job.schedule, { kind: "manual" });
});

void test("executive actions refresh daily", () => {
  const whiteHouseJob = findJob("whitehouse-daily");
  assert.ok(whiteHouseJob, "daily White House job is missing");
  assert.deepEqual(whiteHouseJob.args, ["whitehouse", "--concurrency", "2"]);
  assert.deepEqual(whiteHouseJob.schedule, {
    kind: "daily",
    hour: 1,
    minute: 0,
  });

  const job = findJob("federalregister-daily");
  assert.ok(job, "daily Federal Register job is missing");
  assert.deepEqual(job.args, ["federalregister", "--concurrency", "2"]);
  assert.deepEqual(job.schedule, { kind: "daily", hour: 1, minute: 30 });
  assert.ok(whiteHouseJob.priority < job.priority);
});

void test("Supreme Court rulings refresh daily with bounded source work and generation", () => {
  const job = findJob("scotus-daily");
  assert.ok(job, "daily Supreme Court job is missing");
  assert.deepEqual(job.args, [
    "scotus",
    "--max-items",
    "20",
    "--concurrency",
    "1",
  ]);
  assert.equal(job.schedule.kind, "daily");
  assert.equal(job.env?.SCRAPER_MAX_NEW_ITEMS_PER_RUN, "5");
});

void test("federal court feeds are read every hour, inside their 20-hour window", () => {
  const job = findJob("federal-courts-hourly");
  assert.ok(job, "hourly federal court job is missing");
  assert.deepEqual(job.args, ["federal-courts"]);
  assert.deepEqual(job.schedule, { kind: "interval", everyMinutes: 60 });
  // Nothing is generated, so the job carries no generation budget.
  assert.equal(job.env, undefined);
});

void test("the court watch scout runs once a day, after the overnight feed reads, and may write", () => {
  const job = findJob("court-watch-scout-daily");
  assert.ok(job, "daily court watch scout job is missing");
  assert.equal(job.script, "court-watch-scout.js");
  assert.deepEqual(job.args, ["--apply", "--yes"]);
  assert.deepEqual(job.schedule, { kind: "daily", hour: 6, minute: 30 });
});

void test("news leads are collected twice a day and may write", () => {
  const job = findJob("court-news-leads");
  assert.ok(job, "court news leads job is missing");
  assert.equal(job.script, "court-news-leads.js");
  assert.deepEqual(job.args, ["--apply", "--yes"]);
  assert.deepEqual(job.schedule, { kind: "interval", everyMinutes: 720 });
});

void test("the bill news scout runs on Tuesday mornings and may write", () => {
  const job = findJob("bill-news-scout");
  assert.ok(job, "bill news scout job is missing");
  assert.equal(job.script, "bill-news-scout.js");
  assert.deepEqual(job.args, ["--apply", "--yes"]);
  assert.deepEqual(job.schedule, {
    kind: "weekly",
    weekday: 2,
    hour: 9,
    minute: 0,
  });
});

void test("San Jose decisions refresh daily through the Legistar scraper", () => {
  const job = findJob("legistar-daily");
  assert.ok(job, "daily Legistar job is missing");
  assert.deepEqual(job.args, ["legistar", "--concurrency", "2"]);
  assert.deepEqual(job.schedule, { kind: "daily", hour: 3, minute: 45 });
});

void test("limits are generous enough not to kill healthy work", () => {
  // The first version of this config used wall-clock timeouts picked by guess,
  // and one of them (12h for a 15.4h backfill) would have killed a healthy run
  // at 78% complete. The idle limit is the safeguard now, so it has to be long
  // enough that ordinary slowness — a large-context generation, a retried
  // image — never looks like a hang.
  for (const job of jobs) {
    assert.ok(
      job.idleTimeoutMinutes >= 30,
      `${job.id}: idle limit ${job.idleTimeoutMinutes}m is short enough to kill slow but healthy work`,
    );
    assert.ok(
      job.maxRuntimeHours >= 12,
      `${job.id}: absolute limit ${job.maxRuntimeHours}h is not a backstop, it is a deadline`,
    );
    // The backstop must not be able to fire before the idle limit does.
    assert.ok(
      job.maxRuntimeHours * 60 > job.idleTimeoutMinutes,
      `${job.id}: absolute limit fires before the idle limit could`,
    );
  }
});

void test("scheduled jobs outrank the manual backfills", () => {
  const scheduled = jobs.filter((job) => job.schedule.kind !== "manual");
  const manual = jobs.filter((job) => job.schedule.kind === "manual");
  const worstScheduled = Math.max(...scheduled.map((job) => job.priority));
  const bestManual = Math.min(...manual.map((job) => job.priority));

  // A multi-hour archive drain must never be able to queue ahead of the day's
  // legislation.
  assert.ok(
    worstScheduled < bestManual,
    "a manual backfill can outrank a scheduled run",
  );
});

void test("Trillion debates refresh daily, before the guide fingerprints their sources", () => {
  const trillion = findJob("trillion-propositions-daily");
  const guide = findJob("ca-official-guide-daily");
  assert.ok(trillion, "daily Trillion job is missing");
  assert.ok(guide, "daily guide job is missing");
  assert.equal(trillion.script, "trillion-propositions.js");
  assert.deepEqual(trillion.args, ["--max-model-calls", "48"]);
  assert.equal(trillion.env?.SCRAPER_FALLBACK_MODEL, "gpt-6.1-sol");
  // gpt-6.1-sol rejects the host's default reasoning effort ("none").
  assert.equal(trillion.env?.SCRAPER_FALLBACK_REASONING_EFFORT, "medium");
  assert.equal(trillion.schedule.kind, "daily");
  assert.equal(guide.schedule.kind, "daily");
  if (trillion.schedule.kind === "daily" && guide.schedule.kind === "daily")
    assert.ok(
      trillion.schedule.hour * 60 + trillion.schedule.minute <
        guide.schedule.hour * 60 + guide.schedule.minute,
    );
});

void test("daily bill refreshes never turn away a bill they fetched", () => {
  for (const id of [
    "congress-daily",
    ...["ca", "ma", "nc", "tx"].map((state) => `open-states-${state}-daily`),
  ]) {
    const job = findJob(id)!;
    const window = Number(job.args[job.args.indexOf("--recent") + 1]);
    assert.ok(window > 0);
    assert.ok(Number(job.env?.SCRAPER_MAX_NEW_ITEMS_PER_RUN) >= window, id);
  }
});
