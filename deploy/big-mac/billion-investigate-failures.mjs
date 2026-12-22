#!/usr/bin/env node
// Turns a failing-job alert into an investigated one. The supervisor runs in
// Docker and cannot reach Claude Code, so for a job that starts failing it
// writes an incident file instead of emailing. launchd starts this script when
// that file appears. Claude Code reads the job's logs and the deployed source,
// read-only, and the email goes out with its findings above the original
// alert. The email is sent even when the investigation fails.
//
//   node billion-investigate-failures.mjs            # process pending incidents
//   node billion-investigate-failures.mjs --dry-run  # print emails, send nothing, keep incidents pending
import { spawn } from "node:child_process";
import {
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
const checkout =
  process.env.BILLION_SOURCE_CHECKOUT ??
  join(home, ".local/share/billion/autodeploy");
const claudeBin = process.env.CLAUDE_BIN ?? "/opt/homebrew/bin/claude";
const pendingDir = join(stateDir, "incidents/pending");
const doneDir = join(stateDir, "incidents/done");
const dryRun = process.argv.includes("--dry-run");
const INVESTIGATION_TIMEOUT_MS = 20 * 60_000;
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

async function exportDeployedSource(dir) {
  const image = parseEnvFile(
    readText(join(configDir, "deploy.env")) ?? "",
  ).SCRAPER_IMAGE;
  const sha = image?.split(":").at(-1);
  if (!sha || !/^[0-9a-f]{40}$/.test(sha)) return undefined;
  const { code } = await run("/bin/sh", [
    "-c",
    'git -C "$1" archive "$2" | tar -x -C "$3"',
    "sh",
    checkout,
    sha,
    dir,
  ]);
  return code === 0 ? sha : undefined;
}

export function investigationPrompt(incident, sha) {
  return `A Billion production scraper job just started failing. Find out why before its owner reads the alert.

You are on big-mac, the Mac that runs the scraper supervisor. You can read files and fetch public web pages. You cannot run commands, edit files, query the database, restart anything, or deploy. Do not try to work around that.

What is in your working directory:
- incident.json: the failure, including the alert email the owner will receive below your findings.
- logs/${incident.jobId}.output.log and logs/${incident.jobId}.errors.log: this job's last 600 lines from the supervisor's stdout and stderr. Older runs come first, so compare the failing run with the last good one.
- logs/supervisor-state.json: every job's last start, finish, exit code and consecutive failures. Other jobs failing at the same time point to a shared cause.
- ${sha ? `source/: the repository at the deployed commit ${sha}. Job definitions are in source/apps/supervisor/src/config.ts and the scrapers are in source/apps/scraper/src. Read source/apps/supervisor/README.md and source/docs/scraper.md when they help.` : "No source checkout was available this time."}

Work out:
1. The cause, traced to the first thing that went wrong, with the log line or code that shows it.
2. Whether it is ours (code, config, schema, environment) or upstream (a source site down, blocking us, or changed). Fetch the source URL if that settles it.
3. Whether it will clear up by itself on retry.
4. The fix: the file and change, or the command the owner should run.

Reply with the findings only, as plain text for an email. No preamble and no markdown headings. Lead with a one-sentence diagnosis, then the evidence and the fix in short paragraphs, under 250 words in all. Say how sure you are, and label anything you could not confirm as a guess.`;
}

async function investigate(incident, token) {
  if (!token)
    return "No investigation ran: the host has no Claude token (see deploy/big-mac/README.md).";
  const workdir = mkdtempSync(join(tmpdir(), `incident-${incident.jobId}-`));
  try {
    mkdirSync(join(workdir, "logs"));
    mkdirSync(join(workdir, "source"));
    writeFileSync(
      join(workdir, "incident.json"),
      JSON.stringify(incident, null, 2),
    );
    writeFileSync(
      join(workdir, "logs/supervisor-state.json"),
      readText(join(stateDir, "supervisor-state.json")) ?? "{}",
    );
    await writeLogExcerpts(incident.jobId, join(workdir, "logs"));
    const sha = await exportDeployedSource(join(workdir, "source"));

    const { HOME, PATH, USER, LANG } = process.env;
    const result = await run(
      claudeBin,
      [
        "-p",
        "--model",
        "opus",
        "--output-format",
        "text",
        "--allowedTools",
        "Read,Grep,Glob,WebFetch,WebSearch",
        "--disallowedTools",
        "Bash,Edit,Write,NotebookEdit",
      ],
      {
        cwd: workdir,
        env: { HOME, PATH, USER, LANG, CLAUDE_CODE_OAUTH_TOKEN: token },
        input: investigationPrompt(incident, sha),
        timeoutMs: INVESTIGATION_TIMEOUT_MS,
      },
    );
    const findings = result.stdout.trim();
    if (result.timedOut)
      return `The investigation ran past ${INVESTIGATION_TIMEOUT_MS / 60_000} minutes and was stopped.${findings ? `\n\nPartial findings:\n${findings}` : ""}`;
    if (result.code !== 0 || !findings)
      return `The investigation failed (exit ${result.code}): ${(result.stderr || result.stdout).trim().slice(-500)}`;
    return findings;
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
}

export function composeEmail(incident) {
  return {
    subject: incident.email.subject,
    text: `What the investigating agent found:\n\n${incident.findings}\n\n---- Original alert ----\n\n${incident.email.text}`,
  };
}

async function send(config, email) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: config.SUPERVISOR_ALERT_FROM_EMAIL,
      to: config.SUPERVISOR_ALERT_TO_EMAIL.split(",")
        .map((email) => email.trim())
        .filter(Boolean),
      subject: email.subject,
      text: email.text,
    }),
  });
  if (!response.ok)
    throw new Error(
      `Resend rejected the alert (${response.status}): ${await response.text()}`,
    );
}

async function main() {
  mkdirSync(pendingDir, { recursive: true });
  mkdirSync(doneDir, { recursive: true });
  const files = readdirSync(pendingDir)
    .filter((name) => !name.startsWith(".") && name.endsWith(".json"))
    .sort();
  if (files.length === 0) return;

  const config = parseEnvFile(readText(join(configDir, "scraper.env")) ?? "");
  const token = readText(join(configDir, "claude-oauth-token"))?.trim();

  for (const name of files) {
    const path = join(pendingDir, name);
    const incident = JSON.parse(readFileSync(path, "utf8"));
    if (!JOB_ID.test(incident.jobId ?? "")) {
      log(`Skipping ${name}: invalid job id`);
      renameSync(path, join(doneDir, name));
      continue;
    }
    if (!incident.findings) {
      log(`Investigating ${incident.jobId}`);
      incident.findings = await investigate(incident, token);
      // Kept with the incident, so a Resend failure retries the email without
      // paying for a second investigation.
      if (!dryRun) {
        writeFileSync(`${path}.tmp`, JSON.stringify(incident, null, 2));
        renameSync(`${path}.tmp`, path);
      }
    }
    const email = composeEmail(incident);
    if (dryRun) {
      console.log(`Subject: ${email.subject}\n\n${email.text}\n`);
      continue;
    }
    await send(config, email);
    renameSync(path, join(doneDir, name));
    log(`Emailed ${incident.jobId}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
