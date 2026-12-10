/**
 * Ingest a discussion draft: bill text that its sponsors published for
 * feedback before introducing it. A draft has no bill number, no Congress.gov
 * record and no scraper that will ever find it, so it is added by hand from
 * the sponsor's own PDF.
 *
 * The row is keyed on (`--name`, the PDF's host). When the bill is introduced,
 * the Congress.gov scraper stores it as a separate row with a real number.
 *
 * Usage:
 *   tsx src/ingest-draft-bill.ts --pdf <url> --name "SAFE AI Act" \
 *     --title "<long title>" --sponsor "Rep. Sara Jacobs [D-CA-51]" \
 *     --released 2026-12-02 --chamber House [--dry]
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import { loadRepoEnv } from "@acme/env/load";

import { billIdentity, parseFlatText } from "./bill-text/index.js";
import { databaseTargetMessage } from "./env.js";
import { fetchWithRetry } from "./utils/fetch.js";
import { createNewItemLimiter } from "./utils/new-item-limit.js";

loadRepoEnv();

const argv = await yargs(hideBin(process.argv))
  .option("pdf", { type: "string", demandOption: true })
  .option("name", { type: "string", demandOption: true })
  .option("title", { type: "string", demandOption: true })
  .option("sponsor", { type: "string", demandOption: true })
  .option("released", {
    type: "string",
    demandOption: true,
    description: "Date the sponsors published the draft (YYYY-MM-DD)",
  })
  .option("chamber", { choices: ["House", "Senate"], demandOption: true })
  .option("dry", { type: "boolean", default: false })
  .strict()
  .parse();

// The bill-status classifier reads this text. It must not contain
// "introduced", or the badge reads "Introduced" for a bill that is not.
const STATUS = "Discussion draft";
const billNumber = `${argv.name} (discussion draft)`;
const sourceWebsite = new URL(argv.pdf).host;

/** PDF text without page-number lines and form feeds. */
function pdfText(bytes: ArrayBuffer): string {
  const dir = mkdtempSync(join(tmpdir(), "draft-bill-"));
  const pdf = join(dir, "draft.pdf");
  writeFileSync(pdf, Buffer.from(bytes));
  return execFileSync("pdftotext", ["-enc", "UTF-8", pdf, "-"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .replace(/\f/g, "\n")
    .replace(/^\s*\d{1,3}\s*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const response = await fetchWithRetry(argv.pdf);
const text = pdfText(await response.arrayBuffer());
const released = new Date(`${argv.released}T12:00:00Z`);
const source = parseFlatText(text, {
  bill: billIdentity(billNumber, null),
  version: {
    code: "draft",
    label: `Discussion draft, ${argv.released}`,
    date: argv.released,
    url: argv.pdf,
  },
});
console.log(
  `${billNumber}: ${text.length} chars from ${sourceWebsite}; ${databaseTargetMessage(process.env.POSTGRES_URL ?? "")}`,
);
if (argv.dry) process.exit(0);

// Imported after loadRepoEnv: the database client reads POSTGRES_URL on load.
const { upsertContent } = await import("./utils/db/operations.js");

const outcome = await upsertContent(
  {
    type: "bill",
    data: {
      billNumber,
      title: argv.title,
      description: undefined,
      sponsor: argv.sponsor,
      status: STATUS,
      introducedDate: undefined,
      congress: undefined,
      chamber: argv.chamber,
      summary: undefined,
      source,
      actions: [
        {
          date: argv.released,
          text: "Sponsors released the discussion draft for public feedback.",
        },
      ],
      lastActionAt: released,
      url: argv.pdf,
      sourceWebsite,
      sourceUpdatedAt: released,
    },
  },
  { newItemLimiter: createNewItemLimiter(1) },
);
console.log(
  `${billNumber}: ${outcome.status}${"reason" in outcome ? ` — ${outcome.reason}` : ""}`,
);
process.exit(0);
