/**
 * Re-read stored Texas, Massachusetts and North Carolina bill text with the
 * fixed extraction in `open-states.ts`.
 *
 * Texas text was stored with its hex entities still encoded, and Massachusetts
 * and North Carolina text with every line's margin number between the words.
 * Either one keeps a quote from being found in the bill. This writes a clean
 * text version for each bill. It calls no model and leaves briefs alone;
 * `backfill-brief-quotes` then reads the clean text.
 */
import pLimit from "p-limit";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import { eq, sql } from "@acme/db";
import { db } from "@acme/db/client";
import { Bill, BillTextVersion } from "@acme/db/schema";

import type { BillSource } from "./bill-text/index.js";
import {
  billIdentity,
  parseFlatText,
  writeBillText,
} from "./bill-text/index.js";
import {
  decodeEntities,
  extractPdfText,
  stripHtml,
} from "./scrapers/open-states.js";
import { fetchWithRetry } from "./utils/fetch.js";
import { createLogger } from "./utils/log.js";

const logger = createLogger("state-text");

const argv = await yargs(hideBin(process.argv))
  .option("state", {
    type: "string",
    choices: ["TX", "MA", "NC"] as const,
    demandOption: true,
  })
  .option("limit", { alias: "l", type: "number", default: 10 })
  .option("concurrency", { alias: "c", type: "number", default: 3 })
  .option("apply", {
    type: "boolean",
    default: false,
    describe:
      "Store the clean text. Without it, only report what would change.",
  })
  .strict()
  .help()
  .parse();

const bills = await db
  .select({
    id: Bill.id,
    billNumber: Bill.billNumber,
    fullText: Bill.fullText,
    url: Bill.url,
    versionUrl: BillTextVersion.url,
    versionLabel: BillTextVersion.label,
  })
  .from(Bill)
  .leftJoin(BillTextVersion, eq(BillTextVersion.id, Bill.textVersionId))
  .where(sql`${Bill.billNumber} like ${`${argv.state} %`}`)
  .limit(argv.limit);

/** "MA S 2383 (194th)" is published at malegislature.gov/Bills/194/S2383.pdf. */
function massachusettsPdf(billNumber: string): string | null {
  const match = /^MA ([A-Z]+) (\d+) \((\d+)th\)$/.exec(billNumber);
  return match
    ? `https://malegislature.gov/Bills/${match[3]}/${match[1]}${match[2]}.pdf`
    : null;
}

async function cleanText(bill: (typeof bills)[number]): Promise<{
  text: string;
  url: string;
} | null> {
  const guessed = bill.versionUrl
    ? null
    : argv.state === "MA"
      ? massachusettsPdf(bill.billNumber)
      : null;
  const url = bill.versionUrl ?? guessed;
  if (!url) {
    // Texas text stored without a version is the page's text with its
    // entities left encoded; decoding it is all the fixed extraction adds.
    return argv.state === "TX" && bill.fullText
      ? { text: decodeEntities(bill.fullText), url: bill.url }
      : null;
  }
  const res = await fetchWithRetry(url);
  const isPdf = res.headers
    .get("content-type")
    ?.toLowerCase()
    .includes("application/pdf");
  // A guessed address that answers with a web page is not the bill.
  if (guessed && !isPdf) return null;
  const text = isPdf
    ? await extractPdfText(new Uint8Array(await res.arrayBuffer()))
    : stripHtml(await res.text());
  return text.trim() ? { text, url } : null;
}

const limit = pLimit(argv.concurrency);
let changed = 0;
let unchanged = 0;
let failed = 0;

await Promise.all(
  bills.map((bill) =>
    limit(async () => {
      try {
        const clean = await cleanText(bill);
        if (!clean) {
          logger.warn(`${bill.billNumber}: no text to re-read`);
          failed++;
          return;
        }
        const source: BillSource = parseFlatText(clean.text, {
          bill: billIdentity(bill.billNumber, null),
          version: {
            code: "stored",
            label: bill.versionLabel ?? "Bill text",
            date: null,
            url: clean.url,
          },
        });
        if (!argv.apply) {
          const before = bill.fullText?.length ?? 0;
          logger.info(
            `${bill.billNumber}: ${before} → ${source.charCount} characters`,
          );
          changed++;
          return;
        }
        const result = await writeBillText(db, bill.id, source);
        if (result.changed) changed++;
        else unchanged++;
      } catch (error) {
        failed++;
        logger.error(`${bill.billNumber}: could not re-read text`, error);
      }
    }),
  ),
);

logger.info(
  `${argv.state}: ${changed} ${argv.apply ? "rewritten" : "to rewrite"}, ${unchanged} already clean, ${failed} failed`,
);
if (failed > 0) process.exitCode = 1;
