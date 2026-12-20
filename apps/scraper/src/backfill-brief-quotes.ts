/**
 * Add source quotes to stored bill briefs whose changes have none.
 *
 * The writer left most quotes out until generation began asking for them in a
 * separate step (`attachChangeQuotes`). This runs that step on briefs already
 * stored, so their explanations stay as readers saw them and only gain the
 * bill's own words. Every quote is still looked up in the bill, and a brief is
 * only updated if it has not changed since it was read.
 */
import pLimit from "p-limit";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import { and, eq, sql } from "@acme/db";
import { db } from "@acme/db/client";
import { Bill, ContentBrief } from "@acme/db/schema";
import { BILL_BRIEF_VERSION, BillBriefRecordSchema } from "@acme/validators";

import {
  composeWriterInput,
  createCallBudget,
  DEFAULT_CALL_BUDGET,
  sourceForStoredBill,
} from "./bill-text/index.js";
import { attachChangeQuotes } from "./utils/ai/bill-brief.js";
import { isRateLimitError } from "./utils/ai/text-generation.js";
import { understandBillText } from "./utils/db/operations.js";
import { createLogger } from "./utils/log.js";

const logger = createLogger("brief-quotes");

const argv = await yargs(hideBin(process.argv))
  .option("limit", {
    alias: "l",
    type: "number",
    default: 10,
    describe: "Maximum briefs to look up quotes for",
  })
  .option("bill", {
    type: "string",
    describe: 'Only this bill number, such as "S. 2807"',
  })
  .option("apply", {
    type: "boolean",
    default: false,
    describe: "Store the quotes found. Without it, only report them.",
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
    describe: "Briefs to work on in parallel",
  })
  .check((args) =>
    Number.isInteger(args.limit) && args.limit > 0
      ? true
      : "--limit must be a positive integer",
  )
  .check((args) =>
    Number.isInteger(args.concurrency) && args.concurrency > 0
      ? true
      : "--concurrency must be a positive integer",
  )
  .strict()
  .help()
  .parse();

const candidates = await db
  .select({
    briefId: ContentBrief.id,
    brief: ContentBrief.brief,
    id: Bill.id,
    billNumber: Bill.billNumber,
    congress: Bill.congress,
    sourceWebsite: Bill.sourceWebsite,
    url: Bill.url,
    fullText: Bill.fullText,
  })
  .from(ContentBrief)
  .innerJoin(Bill, eq(Bill.id, ContentBrief.contentId))
  .where(
    and(
      eq(ContentBrief.contentType, "bill"),
      eq(ContentBrief.contentHash, Bill.contentHash),
      sql`${ContentBrief.brief}->>'version' = ${String(BILL_BRIEF_VERSION)}`,
      sql`not jsonb_path_exists(${ContentBrief.brief}, '$.changes[*].quote')`,
      ...(argv.bill ? [eq(Bill.billNumber, argv.bill)] : []),
    ),
  )
  .orderBy(sql`${Bill.lastActionAt} desc nulls last`)
  .limit(argv.limit);

logger.info(
  `${candidates.length} brief(s) with no quote on any change${argv.apply ? "" : " (report only; pass --apply to store)"}`,
);

const budget = createCallBudget(argv["max-calls"]);
const limit = pLimit(argv.concurrency);
let quoted = 0;
let added = 0;
let failed = 0;
let rateLimited = false;

await Promise.all(
  candidates.map((candidate) =>
    limit(async () => {
      if (rateLimited) return;
      const label = candidate.billNumber;
      try {
        const record = BillBriefRecordSchema.parse(candidate.brief);
        const source = await sourceForStoredBill(candidate, { store: false });
        if (!source) {
          logger.warn(`${label}: no bill text`);
          failed++;
          return;
        }
        const understanding = await understandBillText(source, {
          budget,
          label,
        });
        if (understanding.status !== "complete") {
          logger.warn(`${label}: bill analysis incomplete, skipped`);
          failed++;
          return;
        }
        const result = await attachChangeQuotes({
          brief: record,
          billNumber: label,
          sourceBlock: composeWriterInput(understanding).text,
          mode: understanding.mode,
          sections: source.sections,
        });
        logger.info(
          `${label}: ${result.added} of ${record.changes.length} change(s) quoted`,
        );
        if (result.added === 0) return;
        quoted++;
        added += result.added;
        if (!argv.apply) {
          for (const change of result.brief.changes) {
            if (!change.quote) continue;
            logger.info(
              `  ${change.title.replaceAll("**", "")} ← ${change.quote.locator ?? ""} "${change.quote.text.replace(/\s+/g, " ").slice(0, 220)}"`,
            );
          }
          return;
        }

        const updated = BillBriefRecordSchema.parse({
          ...record,
          changes: result.brief.changes,
          verifiedQuotes: record.verifiedQuotes + result.added,
        });
        const written = await db
          .update(ContentBrief)
          .set({ brief: updated, updatedAt: new Date() })
          .where(
            and(
              eq(ContentBrief.id, candidate.briefId),
              sql`${ContentBrief.brief} = ${JSON.stringify(candidate.brief)}::jsonb`,
            ),
          )
          .returning({ id: ContentBrief.id });
        if (written.length === 0) {
          logger.warn(`${label}: brief changed while quoting, left as is`);
        }
      } catch (error) {
        if (isRateLimitError(error)) {
          rateLimited = true;
          process.exitCode = 1;
          logger.warn("LLM rate limit hit, stopping");
          return;
        }
        failed++;
        logger.error(`${label}: quote lookup failed`, error);
      }
    }),
  ),
);

logger.info(
  `Quoted ${quoted} of ${candidates.length} brief(s), ${added} quote(s)${argv.apply ? " stored" : " found (not stored)"}, ${failed} failed`,
);
if (failed > 0) process.exitCode = 1;
