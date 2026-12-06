// Gives bills a current headline: rows that never had one, and rows whose
// source changed after theirs was written. Every run is bounded by one source
// and an item count, because each bill costs a model call and the result is
// shown to readers. Ingestion writes headlines for new and changed bills; this
// command covers the archive and any generation that failed.

import pLimit from "p-limit";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import { and, desc, eq, isNotNull, sql } from "@acme/db";
import { db } from "@acme/db/client";
import { Bill } from "@acme/db/schema";

import { databaseTarget, databaseTargetMessage } from "./env.js";
import {
  AIRateLimitError,
  generateBillHeadline,
} from "./utils/ai/text-generation.js";
import { getCostSummary, resetCosts } from "./utils/costs.js";
import {
  createLogger,
  printFooter,
  printHeader,
  printKeyValue,
} from "./utils/log.js";

const logger = createLogger("bill-headlines");

export const HEADLINE_BACKFILL_SOURCES = [
  "congress.gov",
  "openstates.org",
] as const;
export const MAX_HEADLINE_BACKFILL_ROWS = 500;

const argv = await yargs(hideBin(process.argv))
  .option("source", {
    choices: HEADLINE_BACKFILL_SOURCES,
    demandOption: true,
    description: "Only bills from this source",
  })
  .option("limit", {
    alias: "l",
    type: "number",
    demandOption: true,
    description: `Maximum bills to process (1-${MAX_HEADLINE_BACKFILL_ROWS})`,
  })
  .option("concurrency", {
    alias: "c",
    type: "number",
    default: 3,
    description: "Concurrent jobs (1-5)",
  })
  .option("apply", {
    type: "boolean",
    default: false,
    description: "Write headlines; without this flag the command is read-only",
  })
  .option("yes", {
    type: "boolean",
    default: false,
    description: "Acknowledge production writes",
  })
  .check((args) => {
    if (
      !Number.isInteger(args.limit) ||
      args.limit < 1 ||
      args.limit > MAX_HEADLINE_BACKFILL_ROWS
    ) {
      throw new Error(
        `--limit must be an integer from 1 to ${MAX_HEADLINE_BACKFILL_ROWS}`,
      );
    }
    if (
      !Number.isInteger(args.concurrency) ||
      args.concurrency < 1 ||
      args.concurrency > 5
    ) {
      throw new Error("--concurrency must be an integer from 1 to 5");
    }
    return true;
  })
  .strict()
  .help()
  .parse();

const sourceText = sql<string>`coalesce(nullif(trim(${Bill.summary}), ''), nullif(trim(${Bill.fullText}), ''))`;

async function loadCandidates() {
  return (
    db
      .select({
        id: Bill.id,
        billNumber: Bill.billNumber,
        title: Bill.title,
        contentHash: Bill.contentHash,
        status: Bill.status,
        actions: Bill.actions,
        source: sourceText,
      })
      .from(Bill)
      .where(
        and(
          eq(Bill.sourceWebsite, argv.source),
          isNotNull(sourceText),
          sql`${Bill.headlineContentHash} is distinct from ${Bill.contentHash}`,
        ),
      )
      // Bills readers are most likely to see first.
      .orderBy(desc(Bill.lastActionAt), desc(Bill.id))
      .limit(argv.limit)
  );
}

async function main(): Promise<void> {
  const databaseUrl = process.env.POSTGRES_URL;
  if (!databaseUrl) throw new Error("POSTGRES_URL is required");

  const target = databaseTarget(databaseUrl);
  if (argv.apply && target.target === "production" && !argv.yes) {
    throw new Error("Production writes require both --apply and --yes");
  }
  logger[target.target === "production" ? "warn" : "info"](
    databaseTargetMessage(databaseUrl),
  );

  const candidates = await loadCandidates();
  printHeader("Inventory");
  printKeyValue("Source", argv.source);
  printKeyValue(
    "Bills without a current headline (bounded)",
    candidates.length,
  );
  printKeyValue("Writes", argv.apply ? "enabled" : "disabled (dry run)");
  printFooter();

  if (!argv.apply || candidates.length === 0) return;

  resetCosts();
  const limit = pLimit(argv.concurrency);
  const outcomes = await Promise.all(
    candidates.map((bill) =>
      limit(async (): Promise<"written" | "stale" | "failed"> => {
        try {
          const headline = await generateBillHeadline(bill.title, bill.source, {
            billNumber: bill.billNumber,
            status: bill.status,
            actions: bill.actions,
          });
          // The hash guard drops a headline whose source changed mid-run.
          const written = await db
            .update(Bill)
            .set({ headline, headlineContentHash: bill.contentHash })
            .where(
              and(eq(Bill.id, bill.id), eq(Bill.contentHash, bill.contentHash)),
            )
            .returning({ id: Bill.id });
          if (written.length === 0) {
            logger.warn(`${bill.billNumber} changed during the run, skipped`);
            return "stale";
          }
          logger.success(`${bill.billNumber}: ${headline}`);
          return "written";
        } catch (error) {
          if (error instanceof AIRateLimitError) throw error;
          const message =
            error instanceof Error ? error.message : String(error);
          logger.error(`${bill.billNumber} failed: ${message}`);
          return "failed";
        }
      }),
    ),
  );

  const count = (outcome: string) =>
    outcomes.filter((o) => o === outcome).length;
  printHeader("Result");
  printKeyValue("Headlines written", count("written"));
  printKeyValue("Skipped (source changed)", count("stale"));
  printKeyValue("Failed", count("failed"));
  printKeyValue(
    "Estimated API cost",
    `$${getCostSummary().totalCost.toFixed(4)}`,
  );
  printFooter();

  if (count("failed") > 0) process.exitCode = 1;
}

await main();
