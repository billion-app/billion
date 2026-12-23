import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { RunResult } from "./run.js";
import type { JobDefinition } from "./types.js";

const RESEND_EMAILS_URL = "https://api.resend.com/emails";

export type AlertKind = "failing" | "recovered";

/**
 * Email on the edges, not on every failed attempt: a job in backoff retries for
 * hours, and one message per retry would train the reader to ignore them.
 */
export function alertFor(
  previousConsecutiveFailures: number,
  succeeded: boolean,
): AlertKind | undefined {
  if (!succeeded && previousConsecutiveFailures === 0) return "failing";
  if (succeeded && previousConsecutiveFailures > 0) return "recovered";
  return undefined;
}

export interface AlertConfig {
  readonly apiKey: string;
  readonly from: string;
  readonly to: readonly string[];
}

export function alertConfigFrom(
  env: NodeJS.ProcessEnv,
): AlertConfig | undefined {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.SUPERVISOR_ALERT_FROM_EMAIL?.trim();
  const to = (env.SUPERVISOR_ALERT_TO_EMAIL ?? "")
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
  if (!apiKey || !from || to.length === 0) return undefined;
  return { apiKey, from, to };
}

export interface AlertEmail {
  readonly subject: string;
  readonly text: string;
}

export function composeAlert(
  kind: AlertKind,
  job: Pick<JobDefinition, "id" | "description">,
  result: RunResult,
  consecutiveFailures: number,
): AlertEmail {
  const minutes = (result.durationMs / 60_000).toFixed(1);
  if (kind === "recovered") {
    return {
      subject: `[Billion] ${job.id} recovered`,
      text:
        `${job.id} succeeded in ${minutes}m after ` +
        `${consecutiveFailures} failed run(s).\n\n${job.description}\n`,
    };
  }
  const how = result.timedOut
    ? "was stopped for running too long or going silent"
    : `exited with code ${result.exitCode}`;
  return {
    subject: `[Billion] ${job.id} is failing`,
    text: [
      `${job.id} ${how} after ${minutes}m.`,
      job.description,
      "You will get one more email when it next succeeds.",
      `Last ${result.outputTail.length} line(s) of output:`,
      result.outputTail.join("\n"),
    ].join("\n\n"),
  };
}

export async function sendAlert(
  config: AlertConfig,
  email: AlertEmail,
): Promise<void> {
  const response = await fetch(RESEND_EMAILS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: config.from,
      to: config.to,
      subject: email.subject,
      text: email.text,
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => response.statusText);
    throw new Error(
      `Resend rejected the alert (${response.status}): ${detail}`,
    );
  }
}

/**
 * What the host's failure investigator reads (deploy/big-mac/billion-investigate-failures.mjs).
 * It emails `email` once an agent has added its findings above it.
 */
export interface FailureIncident {
  readonly jobId: string;
  readonly description: string;
  readonly failedAt: string;
  readonly email: AlertEmail;
}

export async function queueInvestigation(
  incidentsDir: string,
  incident: FailureIncident,
): Promise<void> {
  const pending = join(incidentsDir, "pending");
  await mkdir(pending, { recursive: true });
  const name = `${incident.failedAt.replace(/[:.]/g, "-")}-${incident.jobId}.json`;
  // Written under a name the investigator ignores, then renamed, so it never
  // reads a half-written incident.
  await writeFile(join(pending, `.${name}`), JSON.stringify(incident, null, 2));
  await rename(join(pending, `.${name}`), join(pending, name));
}
