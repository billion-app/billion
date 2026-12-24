import { envSchemas, validateEnvironment } from "@acme/env";

import type { Logger } from "./utils/log.js";
import type { Scraper } from "./utils/types.js";

const LOCAL_DATABASE_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "[::1]",
]);

export type DatabaseTarget = "local" | "production";

export function databaseTarget(databaseUrl: string): {
  target: DatabaseTarget;
  host: string;
} {
  const host = new URL(databaseUrl).hostname;
  return {
    target: LOCAL_DATABASE_HOSTS.has(host) ? "local" : "production",
    host,
  };
}

export function databaseTargetMessage(databaseUrl: string): string {
  const { target, host } = databaseTarget(databaseUrl);
  return target === "local"
    ? `This job writes to a local host database (${host}).`
    : `This job writes to the PRODUCTION database (${host}).`;
}

/** The yargs options `confirmDatabaseWrite` reads. */
export const writeOptions = {
  apply: {
    type: "boolean",
    default: false,
    description: "Write the change; without this flag the command is read-only",
  },
  yes: {
    type: "boolean",
    default: false,
    description: "Acknowledge a write to the production database",
  },
} as const;

/**
 * For a command that writes only with `--apply`. Returns whether it may write;
 * a production database also needs `--yes`.
 */
export function confirmDatabaseWrite(
  args: { apply: boolean; yes: boolean },
  logger: Logger,
): boolean {
  const databaseUrl = process.env.POSTGRES_URL;
  if (!databaseUrl) throw new Error("POSTGRES_URL is required");
  const { target } = databaseTarget(databaseUrl);
  if (args.apply && target === "production" && !args.yes)
    throw new Error("Production writes require both --apply and --yes");
  logger[target === "production" ? "warn" : "info"](
    databaseTargetMessage(databaseUrl),
  );
  if (!args.apply) logger.info("Dry run. Pass --apply to write.");
  return args.apply;
}

export function validateScraperEnv(
  scrapers: readonly Scraper[],
  environment: NodeJS.ProcessEnv = process.env,
): void {
  for (const scraper of scrapers) {
    for (const requirement of [
      "required",
      "recommended",
      "optional",
    ] as const) {
      for (const key of scraper.environment[requirement] ?? []) {
        if (!envSchemas[key]) {
          throw new Error(
            `Scraper "${scraper.id}" declares unknown environment variable ${key}`,
          );
        }
      }
    }
    for (const keys of scraper.environment.requiredAny ?? []) {
      for (const key of keys) {
        if (!envSchemas[key]) {
          throw new Error(
            `Scraper "${scraper.id}" declares unknown environment variable ${key}`,
          );
        }
      }
    }
  }
  const result = validateEnvironment({
    environment,
    surface: "scraper",
    scrapers: scrapers.map((scraper) => scraper.id),
    scraperContracts: scrapers,
  });
  if (!result.success) {
    throw new Error(
      `Invalid scraper environment:\n- ${result.issues
        .map((issue) => `${issue.key}: ${issue.message}`)
        .join("\n- ")}`,
    );
  }
}
