/**
 * Backfill structured briefs for bills that have none, whose brief is stale
 * relative to the bill's current contentHash, or whose brief predates the
 * current brief version or section analysis.
 *
 * Every brief is written from the bill's complete text. A congress.gov bill
 * stored before sectioned text is re-fetched first, because its stored
 * `full_text` may be the old 1,000-word cut. See `sourceForStoredBill`.
 */
import pLimit from "p-limit";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import { and, desc, eq, isNotNull, isNull, ne, or, sql } from "@acme/db";
import { db } from "@acme/db/client";
import { Bill, ContentBrief } from "@acme/db/schema";
import { BILL_ANALYSIS_VERSION, BILL_BRIEF_VERSION } from "@acme/validators";

import type { StoredBill } from "./bill-text/index.js";
import type { BriefBill } from "./utils/ai/bill-brief.js";
import {
  createCallBudget,
  DEFAULT_CALL_BUDGET,
  describeBillPlan,
  planBill,
  sourceForStoredBill,
} from "./bill-text/index.js";
import { AIRateLimitError } from "./utils/ai/text-generation.js";
import {
  billAnalysisCache,
  understandBillText,
  upsertBillBrief,
} from "./utils/db/operations.js";
import { createLogger } from "./utils/log.js";

const logger = createLogger("brief-backfill");

interface BriefCandidate extends StoredBill, BriefBill {
  contentHash: string;
}

async function findBills(limit: number): Promise<BriefCandidate[]> {
  return db
    .select({
      id: Bill.id,
      contentHash: Bill.contentHash,
      title: Bill.title,
      billNumber: Bill.billNumber,
      congress: Bill.congress,
      sourceWebsite: Bill.sourceWebsite,
      url: Bill.url,
      fullText: Bill.fullText,
      officialSummary: Bill.summary,
      status: Bill.status,
      actions: Bill.actions,
    })
    .from(Bill)
    .leftJoin(
      ContentBrief,
      and(
        eq(ContentBrief.contentType, "bill"),
        eq(ContentBrief.contentId, Bill.id),
      ),
    )
    .where(
      and(
        isNotNull(Bill.fullText),
        or(
          isNull(ContentBrief.id),
          ne(ContentBrief.contentHash, Bill.contentHash),
          // The same test as `isCurrentBillBrief`, in SQL.
          sql`${ContentBrief.brief}->>'version' is distinct from ${String(BILL_BRIEF_VERSION)}`,
          sql`${ContentBrief.brief}->'source'->>'analysisVersion' is distinct from ${String(BILL_ANALYSIS_VERSION)}`,
          sql`coalesce(jsonb_array_length(${ContentBrief.brief}->'source'->'unanalysed'), 0) > 0`,
        ),
      ),
    )
    .orderBy(desc(Bill.createdAt))
    .limit(limit);
}

const argv = await yargs(hideBin(process.argv))
  .option("limit", {
    alias: "l",
    type: "number",
    default: 10,
    describe: "Maximum missing/stale briefs to process",
  })
  .option("dry-run", {
    alias: "d",
    type: "boolean",
    default: false,
    describe: "List candidates without generating briefs",
  })
  .option("plan", {
    type: "boolean",
    default: false,
    describe:
      "Print what each bill's analysis would cost, from the cache alone. No model call, no write.",
  })
  .option("max-calls", {
    type: "number",
    default: DEFAULT_CALL_BUDGET,
    describe: "Section-analysis calls this run may make across all its bills",
  })
  .option("concurrency", {
    alias: "c",
    type: "number",
    default: 1,
    describe: "Briefs to generate in parallel",
  })
  .check((args) =>
    Number.isInteger(args.limit) && args.limit > 0
      ? true
      : "--limit must be a positive integer",
  )
  .check((args) =>
    Number.isInteger(args["max-calls"]) && args["max-calls"] >= 0
      ? true
      : "--max-calls must be a non-negative integer",
  )
  .check((args) =>
    Number.isInteger(args.concurrency) && args.concurrency > 0
      ? true
      : "--concurrency must be a positive integer",
  )
  .strict()
  .help()
  .parse();

const candidates = await findBills(argv.limit);
logger.info(`Found ${candidates.length} missing/stale bill brief candidate(s)`);

let processed = 0;
let deferred = 0;
let failed = 0;
// A rate limit means every remaining candidate would fail the same way, so the
// sequential version broke out of the loop. Concurrently there is no loop to
// break: in-flight work has to finish and anything not yet started is skipped.
let rateLimited = false;

const limit = pLimit(argv.concurrency);
const budget = createCallBudget(argv["max-calls"]);

await Promise.all(
  candidates.map((candidate) =>
    limit(async () => {
      if (argv.dryRun) {
        logger.info(`[dry run] ${candidate.billNumber}: ${candidate.title}`);
        return;
      }
      if (rateLimited) return;

      try {
        const source = await sourceForStoredBill(candidate, {
          store: !argv.plan,
        });
        if (!source) {
          failed++;
          logger.warn(`${candidate.billNumber}: no bill text is published`);
          return;
        }
        if (argv.plan) {
          const plan = await planBill(source, billAnalysisCache());
          logger.info(`${candidate.billNumber}: ${describeBillPlan(plan)}`);
          return;
        }

        const outcome = await upsertBillBrief({
          contentId: candidate.id,
          contentHash: candidate.contentHash,
          bill: candidate,
          understand: () =>
            understandBillText(source, {
              budget,
              label: candidate.billNumber,
            }),
        });
        if (outcome.status === "ready") processed++;
        else if (outcome.status === "deferred") deferred++;
        else failed++;
      } catch (error) {
        if (error instanceof AIRateLimitError) {
          if (!rateLimited) {
            logger.warn("LLM rate limit hit — skipping remaining candidates");
          }
          rateLimited = true;
          return;
        }
        failed++;
        logger.error(`Failed brief for ${candidate.billNumber}`, error);
      }
    }),
  ),
);

logger.info(
  argv.dryRun || argv.plan
    ? `Brief backfill ${argv.plan ? "plan" : "dry run"} completed`
    : `Brief backfill completed: ${processed} processed, ${deferred} deferred to a later run (${budget.used} analysis calls used), ${failed} failed`,
);

if (failed > 0) process.exitCode = 1;
