#!/usr/bin/env node
// Fixes failing scraper jobs, and emails the owner only when it cannot. The
// supervisor runs in Docker and cannot reach Claude Code, so for a job that
// starts failing it writes an incident file. launchd runs this script when one
// appears, and every 15 minutes to move open incidents along.
//
// Claude Code investigates in a fresh worktree of main. When it commits a fix,
// this script (not the agent, which never holds the GitHub token) opens the
// PR, merges it once CI passes, waits for autodeploy, and reruns the job. A fix
// counts only when that rerun succeeds. Anything else ends in one email with
// the agent's findings, and a second email when the job later recovers.
//
//   node billion-investigate-failures.mjs            # advance every open incident
//   node billion-investigate-failures.mjs --dry-run  # print emails, change nothing
import { execFileSync, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const home = homedir();
const stateDir =
  process.env.BILLION_STATE_DIR ?? join(home, ".local/state/billion");
const logDir =
  process.env.BILLION_LOG_DIR ?? join(home, "Library/Logs/billion");
const configDir =
  process.env.BILLION_CONFIG_DIR ?? join(home, ".config/billion");
const fixerRepo =
  process.env.BILLION_FIXER_REPO ?? join(home, ".local/share/billion/fixer");
const claudeBin = process.env.CLAUDE_BIN ?? "/opt/homebrew/bin/claude";
const pendingDir = join(stateDir, "incidents/pending");
const doneDir = join(stateDir, "incidents/done");
const REPO = "billion-app/billion";
const AGENT_TIMEOUT_MS = 45 * 60_000;
const HOUR = 60 * 60_000;
// An unattended agent merging to production is bounded: past this many merges
// in a day, a fix waits in its PR for the owner.
export const MAX_MERGES_PER_DAY = 3;
const JOB_ID = /^[a-z0-9][a-z0-9-]*$/;

function log(message) {
  console.log(`${new Date().toISOString()} ${message}`);
}

function readText(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
}

/** Values in scraper.env are shell-quoted; only plain KEY=VALUE lines matter here. */
export function parseEnvFile(text) {
  const values = {};
  for (const line of text.split("\n")) {
    const match = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line.trim());
    if (!match) continue;
    values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return values;
}

export function failingEmail(incident, reason) {
  return {
    subject: incident.email.subject,
    text: [
      `Claude could not fix this on its own${reason ? `: ${reason}` : "."}`,
      `What it found:\n\n${incident.findings ?? "No findings."}`,
      `---- Original alert ----\n\n${incident.email.text}`,
    ].join("\n\n"),
  };
}

function recoveredEmail(incident, job) {
  return {
    subject: `[Billion] ${incident.jobId} recovered`,
    text: `${incident.jobId} succeeded again in the run that finished at ${job.lastFinishedAt}.\n\n${incident.description}\n`,
  };
}

/**
 * One step of an incident's life. Returns the incident unchanged while it
 * waits on CI, a deploy, or a rerun; `main` calls it again on the next run.
 *
 *   new ─▶ awaiting-checks ─▶ awaiting-deploy ─▶ awaiting-rerun ─▶ closed (silent)
 *    │            └─────────────────┴──────────────────┴────────▶ escalated ─▶ closed
 *    └─ transient ─▶ awaiting-rerun                        (email)   (recovered email)
 */
export async function advance(incident, world) {
  const now = world.now();
  const age =
    now.getTime() - Date.parse(incident.stateSince ?? incident.failedAt);
  const to = (current, state, extra = {}) => ({
    ...current,
    ...extra,
    state,
    stateSince: now.toISOString(),
  });
  const escalate = async (current, reason) => {
    await world.send(failingEmail(current, reason));
    return to(current, "escalated", { escalation: reason ?? "cannot fix" });
  };

  switch (incident.state ?? "new") {
    case "new": {
      const verdict = await world.investigate(incident);
      const investigated = { ...incident, findings: verdict.summary };
      if (verdict.outcome === "transient") {
        world.requestRun(incident.jobId);
        return to(investigated, "awaiting-rerun", {
          rerunRequestedAt: now.toISOString(),
        });
      }
      if (verdict.outcome !== "fixed") return escalate(investigated);
      let pr;
      try {
        pr = await world.openPullRequest(investigated, verdict);
      } catch (error) {
        return escalate(
          investigated,
          `it committed a fix but could not open a PR (${String(error).slice(0, 300)})`,
        );
      }
      return to(investigated, "awaiting-checks", { pr });
    }

    case "awaiting-checks": {
      const checks = await world.checks(incident.pr);
      if (checks === "failed")
        return escalate(incident, `CI failed on its fix, ${incident.pr.url}`);
      if (checks === "pending")
        return age > 3 * HOUR
          ? escalate(
              incident,
              `CI never finished on its fix, ${incident.pr.url}`,
            )
          : incident;
      if (world.mergesInLastDay() >= MAX_MERGES_PER_DAY)
        return escalate(
          incident,
          `its fix passed CI but already ${MAX_MERGES_PER_DAY} fixes merged today, so this one waits for you: ${incident.pr.url}`,
        );
      const mergeSha = await world.merge(incident.pr);
      return to(incident, "awaiting-deploy", {
        mergeSha,
        mergedAt: now.toISOString(),
      });
    }

    case "awaiting-deploy": {
      if (await world.isDeployed(incident.mergeSha)) {
        world.requestRun(incident.jobId);
        return to(incident, "awaiting-rerun", {
          rerunRequestedAt: now.toISOString(),
        });
      }
      return age > 3 * HOUR
        ? escalate(
            incident,
            `its merged fix was not deployed within 3 hours, ${incident.pr.url}`,
          )
        : incident;
    }

    case "awaiting-rerun": {
      const job = world.job(incident.jobId);
      if (
        job?.lastFinishedAt &&
        job.lastFinishedAt > incident.rerunRequestedAt
      ) {
        if (job.lastExitCode === 0)
          return to(incident, "closed", { resolution: "fixed" });
        return escalate(
          incident,
          incident.pr
            ? `the job still fails after its fix was deployed, ${incident.pr.url}`
            : "it judged the failure a one-off, but the rerun failed too",
        );
      }
      return age > 18 * HOUR
        ? escalate(
            incident,
            "the rerun it asked for has not happened in 18 hours",
          )
        : incident;
    }

    case "escalated": {
      const job = world.job(incident.jobId);
      if (
        job?.consecutiveFailures === 0 &&
        job.lastFinishedAt > incident.stateSince
      ) {
        await world.send(recoveredEmail(incident, job));
        return to(incident, "closed", { resolution: "recovered" });
      }
      return incident;
    }

    default:
      return incident;
  }
}

function run(command, args, { cwd, env, input, timeoutMs } = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, env, stdio: "pipe" });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = timeoutMs
      ? setTimeout(() => {
          timedOut = true;
          child.kill("SIGTERM");
          setTimeout(() => child.kill("SIGKILL"), 10_000).unref();
        }, timeoutMs)
      : undefined;
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ code: null, stdout, stderr: String(error), timedOut });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });
    child.stdin.end(input ?? "");
  });
}

function sh(command, args, options = {}) {
  return execFileSync(command, args, { encoding: "utf8", ...options }).trim();
}

/** The supervisor's two logs hold every job's output; give the agent just this job's recent lines. */
async function writeLogExcerpts(jobId, dir) {
  for (const [name, file] of [
    ["output", "supervisor.log"],
    ["errors", "supervisor.error.log"],
  ]) {
    const { stdout } = await run("/bin/sh", [
      "-c",
      'grep -F -e "[$1]" -e "\\"$1\\"" "$2" | tail -n 600',
      "sh",
      jobId,
      join(logDir, file),
    ]);
    writeFileSync(join(dir, `${jobId}.${name}.log`), stdout);
  }
}

function deployedSha() {
  const image = parseEnvFile(
    readText(join(configDir, "deploy.env")) ?? "",
  ).SCRAPER_IMAGE;
  const sha = image?.split(":").at(-1);
  return sha && /^[0-9a-f]{40}$/.test(sha) ? sha : undefined;
}

function worktreeFor(incident) {
  return join(fixerRepo, "..", "fixer-worktrees", incident.id);
}

function branchFor(incident) {
  return `auto-fix/${incident.id.toLowerCase()}`;
}

/** A fresh worktree of main with dependencies installed, so the agent can test its fix. */
async function prepareWorktree(incident) {
  if (!existsSync(join(fixerRepo, ".git"))) {
    mkdirSync(join(fixerRepo, ".."), { recursive: true });
    sh("git", [
      "clone",
      "--quiet",
      `https://github.com/${REPO}.git`,
      fixerRepo,
    ]);
  }
  sh("git", ["-C", fixerRepo, "fetch", "--quiet", "origin", "main"]);
  const worktree = worktreeFor(incident);
  rmSync(worktree, { recursive: true, force: true });
  sh("git", ["-C", fixerRepo, "worktree", "prune"]);
  sh("git", [
    "-C",
    fixerRepo,
    "worktree",
    "add",
    "--quiet",
    "-B",
    branchFor(incident),
    worktree,
    "origin/main",
  ]);
  await run("pnpm", ["install", "--frozen-lockfile", "--prefer-offline"], {
    cwd: worktree,
  });
  return worktree;
}

export function agentPrompt(incident, { inputs, deployed }) {
  return `A Billion production scraper job just started failing. Fix it if you can, so its owner never has to hear about it.

You are on big-mac, the Mac that runs the scraper supervisor. Your working directory is a fresh git worktree of origin/main on branch ${branchFor(incident)}, with dependencies installed. Production runs commit ${deployed ?? "(unknown)"}; main may be ahead of it.

Inputs in ${inputs}:
- incident.json: the failure and the alert email the owner gets if you cannot fix it.
- ${incident.jobId}.output.log and ${incident.jobId}.errors.log: this job's last 600 lines of supervisor stdout and stderr, oldest first.
- supervisor-state.json: every job's last start, finish, exit code and consecutive failures. Other jobs failing together point to a shared cause.

Job definitions are in apps/supervisor/src/config.ts and the scrapers in apps/scraper/src. Read AGENTS.md first and follow it.

How a fix ships: you commit in this worktree and stop. The host then pushes your branch, opens a PR, merges it when CI passes, waits for autodeploy, and reruns the job. Your fix counts only if that rerun succeeds; otherwise the owner is emailed.

Rules:
- Edit code and config here, run the affected package's tests and typecheck with pnpm, and commit. Never push.
- Do not read ~/.config, query or write the production database, restart services, deploy, or run scrapers against production.
- Never edit an applied migration under packages/db/drizzle.
- Fix the root cause. Do not hide the failure: no making the job manual, deleting it, swallowing its error, or loosening a check, unless the state the check rejects is genuinely normal (for example, no election is scheduled).
- If the cause is outside this repository (a source site down or blocking us, an expired key, a migration not applied to production, the host itself), commit nothing and report cannot-fix with what the owner must do.
- If it is a one-off (a network blip or a timeout) likely to pass on a rerun, commit nothing and report transient.

Finish by writing ${join(inputs, "verdict.json")}:
{"outcome": "fixed" | "transient" | "cannot-fix", "title": "conventional-commit PR title under 70 characters (fixed only)", "summary": "..."}
The summary is plain text for the owner and, for fixed, the PR description. Lead with a one-sentence diagnosis, then the evidence and what you changed or what the owner must do, in under 250 words. Say how sure you are, and label anything unconfirmed as a guess.`;
}

async function investigate(incident) {
  const token = readText(join(configDir, "claude-oauth-token"))?.trim();
  if (!token)
    return {
      outcome: "cannot-fix",
      summary:
        "No agent ran: the host has no Claude token (see deploy/big-mac/README.md).",
    };
  const inputs = mkdtempSync(join(tmpdir(), `incident-${incident.jobId}-`));
  try {
    writeFileSync(
      join(inputs, "incident.json"),
      JSON.stringify(incident, null, 2),
    );
    writeFileSync(
      join(inputs, "supervisor-state.json"),
      readText(join(stateDir, "supervisor-state.json")) ?? "{}",
    );
    await writeLogExcerpts(incident.jobId, inputs);
    let worktree;
    try {
      worktree = await prepareWorktree(incident);
    } catch (error) {
      return {
        outcome: "cannot-fix",
        summary: `No agent ran: preparing a worktree failed (${String(error).slice(0, 300)}).`,
      };
    }

    const { HOME, PATH, USER, LANG } = process.env;
    const result = await run(
      claudeBin,
      [
        "-p",
        "--model",
        "opus",
        "--output-format",
        "text",
        "--add-dir",
        inputs,
        "--allowedTools",
        [
          "Read",
          "Grep",
          "Glob",
          "Edit",
          "Write",
          "WebFetch",
          "WebSearch",
          "Bash(pnpm:*)",
          "Bash(git status:*)",
          "Bash(git diff:*)",
          "Bash(git log:*)",
          "Bash(git show:*)",
          "Bash(git add:*)",
          "Bash(git commit:*)",
        ].join(","),
        "--disallowedTools",
        "Bash(git push:*)",
      ],
      {
        cwd: worktree,
        env: { HOME, PATH, USER, LANG, CLAUDE_CODE_OAUTH_TOKEN: token },
        input: agentPrompt(incident, { inputs, deployed: deployedSha() }),
        timeoutMs: AGENT_TIMEOUT_MS,
      },
    );
    const verdict = parseVerdict(readText(join(inputs, "verdict.json")));
    if (!verdict) {
      const detail = result.timedOut
        ? `ran past ${AGENT_TIMEOUT_MS / 60_000} minutes and was stopped`
        : `ended without a verdict (exit ${result.code}): ${(result.stderr || result.stdout).trim().slice(-500)}`;
      return { outcome: "cannot-fix", summary: `The agent ${detail}` };
    }
    if (verdict.outcome === "fixed") {
      const ahead = Number(
        sh("git", ["-C", worktree, "rev-list", "--count", "origin/main..HEAD"]),
      );
      if (ahead === 0)
        return {
          outcome: "cannot-fix",
          summary: `${verdict.summary}\n\n(The agent reported a fix but committed nothing.)`,
        };
    }
    return verdict;
  } finally {
    rmSync(inputs, { recursive: true, force: true });
  }
}

export function parseVerdict(text) {
  try {
    const verdict = JSON.parse(text ?? "");
    if (
      ["fixed", "transient", "cannot-fix"].includes(verdict.outcome) &&
      typeof verdict.summary === "string" &&
      verdict.summary.trim()
    )
      return {
        outcome: verdict.outcome,
        summary: verdict.summary.trim(),
        title:
          typeof verdict.title === "string" && verdict.title.trim()
            ? verdict.title.trim().slice(0, 100)
            : undefined,
      };
  } catch {
    // Falls through to "no verdict".
  }
  return undefined;
}

function githubEnv() {
  const token = readText(join(configDir, "github-token"))?.trim();
  if (!token)
    throw new Error(
      "the host has no GitHub token (~/.config/billion/github-token)",
    );
  return { ...process.env, GH_TOKEN: token };
}

function hostWorld(config, dryRun) {
  return {
    now: () => new Date(),
    investigate,
    async openPullRequest(incident, verdict) {
      const env = githubEnv();
      const worktree = worktreeFor(incident);
      sh(
        "git",
        [
          "-C",
          worktree,
          "-c",
          "credential.helper=",
          "-c",
          "credential.helper=!gh auth git-credential",
          "push",
          "--quiet",
          "--force",
          "origin",
          `HEAD:refs/heads/${branchFor(incident)}`,
        ],
        { env },
      );
      const url = sh(
        "gh",
        [
          "pr",
          "create",
          "--repo",
          REPO,
          "--base",
          "main",
          "--head",
          branchFor(incident),
          "--title",
          verdict.title ?? `fix(${incident.jobId}): repair the failing job`,
          "--body",
          `${verdict.summary}\n\nOpened by the failure investigator on big-mac for \`${incident.jobId}\`. It merges once CI passes, then reruns the job.`,
        ],
        { env },
      );
      return { url, number: Number(url.split("/").at(-1)) };
    },
    async checks(pr) {
      let buckets;
      try {
        buckets = JSON.parse(
          sh(
            "gh",
            [
              "pr",
              "checks",
              String(pr.number),
              "--repo",
              REPO,
              "--json",
              "bucket",
            ],
            {
              env: githubEnv(),
            },
          ),
        ).map((check) => check.bucket);
      } catch {
        return "pending";
      }
      if (buckets.some((bucket) => bucket === "fail" || bucket === "cancel"))
        return "failed";
      if (
        buckets.length > 0 &&
        buckets.every((bucket) => bucket === "pass" || bucket === "skipping")
      )
        return "passed";
      return "pending";
    },
    async merge(pr) {
      const env = githubEnv();
      sh(
        "gh",
        [
          "pr",
          "merge",
          String(pr.number),
          "--repo",
          REPO,
          "--squash",
          "--delete-branch",
        ],
        { env },
      );
      return sh(
        "gh",
        [
          "pr",
          "view",
          String(pr.number),
          "--repo",
          REPO,
          "--json",
          "mergeCommit",
          "-q",
          ".mergeCommit.oid",
        ],
        { env },
      );
    },
    async isDeployed(sha) {
      const deployed = deployedSha();
      if (!deployed) return false;
      try {
        sh("git", ["-C", fixerRepo, "fetch", "--quiet", "origin", "main"]);
        sh("git", [
          "-C",
          fixerRepo,
          "merge-base",
          "--is-ancestor",
          sha,
          deployed,
        ]);
        return true;
      } catch {
        return false;
      }
    },
    requestRun(jobId) {
      if (dryRun) return;
      mkdirSync(join(stateDir, "requests"), { recursive: true });
      writeFileSync(join(stateDir, "requests", jobId), "");
    },
    job(jobId) {
      const state = JSON.parse(
        readText(join(stateDir, "supervisor-state.json")) ?? "{}",
      );
      return state.jobs?.[jobId];
    },
    mergesInLastDay() {
      const since = Date.now() - 24 * HOUR;
      return [pendingDir, doneDir]
        .flatMap((dir) =>
          readdirSync(dir)
            .filter((name) => name.endsWith(".json"))
            .map((name) => JSON.parse(readText(join(dir, name)) ?? "{}")),
        )
        .filter(
          (incident) =>
            incident.mergedAt && Date.parse(incident.mergedAt) > since,
        ).length;
    },
    async send(email) {
      if (dryRun) {
        console.log(`Subject: ${email.subject}\n\n${email.text}\n`);
        return;
      }
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: config.SUPERVISOR_ALERT_FROM_EMAIL,
          to: (config.SUPERVISOR_ALERT_TO_EMAIL ?? "")
            .split(",")
            .map((address) => address.trim())
            .filter(Boolean),
          subject: email.subject,
          text: email.text,
        }),
      });
      if (!response.ok)
        throw new Error(
          `Resend rejected the email (${response.status}): ${await response.text()}`,
        );
    },
  };
}

function save(path, incident) {
  writeFileSync(`${path}.tmp`, JSON.stringify(incident, null, 2));
  renameSync(`${path}.tmp`, path);
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  mkdirSync(pendingDir, { recursive: true });
  mkdirSync(doneDir, { recursive: true });
  const config = parseEnvFile(readText(join(configDir, "scraper.env")) ?? "");
  const world = hostWorld(config, dryRun);

  const names = readdirSync(pendingDir)
    .filter((name) => !name.startsWith(".") && name.endsWith(".json"))
    .sort();
  for (const name of names) {
    const path = join(pendingDir, name);
    let incident = {
      id: name.slice(0, -".json".length),
      ...JSON.parse(readFileSync(path, "utf8")),
    };
    if (!JOB_ID.test(incident.jobId ?? "")) {
      log(`Skipping ${name}: invalid job id`);
      renameSync(path, join(doneDir, name));
      continue;
    }
    try {
      // Saved after every step, so a crash or a Resend failure resumes where it
      // stopped instead of investigating or emailing twice.
      for (;;) {
        const next = await advance(incident, world);
        if (next === incident) break;
        log(`${incident.jobId}: ${incident.state ?? "new"} → ${next.state}`);
        incident = next;
        if (!dryRun) save(path, incident);
        if (incident.state === "closed") break;
      }
    } catch (error) {
      log(`${incident.jobId}: ${String(error)}`);
      continue;
    }
    if (!dryRun && incident.state === "closed") {
      renameSync(path, join(doneDir, name));
      rmSync(worktreeFor(incident), { recursive: true, force: true });
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
