/**
 * The operator's lever on one federal bill's text.
 *
 *   --plan  Fetch the newest official text and print what reading it would
 *           cost, from the analysis cache alone. No model call, no write.
 *   --run   Fetch the bill and put it through the ingestion path: store the
 *           bill and its sections, read it within --max-calls analysis calls,
 *           and write its brief. Prints the brief.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import { and, eq } from "@acme/db";
import { db } from "@acme/db/client";
import { Bill, ContentBrief } from "@acme/db/schema";
import { parseBillBriefRecord } from "@acme/validators";

import { databaseTargetMessage } from "../env.js";
import { fetchBill, parseBillIdentifier } from "../scrapers/congress.js";
import { getCostSummary, resetCosts } from "../utils/costs.js";
import { billAnalysisCache, upsertContent } from "../utils/db/operations.js";
import { createNewItemLimiter } from "../utils/new-item-limit.js";
import { DEFAULT_CALL_BUDGET } from "./plan.js";
import { createCallBudget, describeBillPlan, planBill } from "./understand.js";

const argv = await yargs(hideBin(process.argv))
  .option("bill", {
    type: "string",
    demandOption: true,
    describe: 'The bill, as congress.gov writes it: "H.R. 8800", "S.J.Res. 5"',
  })
  .option("congress", { type: "number", default: 119 })
  .option("plan", {
    type: "boolean",
    default: false,
    describe: "Print the analysis plan. No model call, no write.",
  })
  .option("run", {
    type: "boolean",
    default: false,
    describe: "Store the bill, read it and write its brief",
  })
  .option("max-calls", {
    type: "number",
    default: DEFAULT_CALL_BUDGET,
    describe: "Section-analysis calls --run may make",
  })
  .option("out", {
    type: "string",
    describe: "With --run, also save the stored brief as JSON to this path",
  })
  .check((args) =>
    args.plan !== args.run ? true : "Pass exactly one of --plan or --run",
  )
  .strict()
  .help()
  .parse();

const say = (line: string) => process.stdout.write(`${line}\n`);

const databaseUrl = process.env.POSTGRES_URL;
if (!databaseUrl) throw new Error("POSTGRES_URL is required");
say(databaseTargetMessage(databaseUrl).replace("writes to", "uses"));

const id = parseBillIdentifier(argv.bill);
if (!id) throw new Error(`Unrecognized bill identifier "${argv.bill}"`);

const startedAt = Date.now();
const data = await fetchBill(argv.congress, id.billType, id.billNumber);
const { source } = data;
if (!source) {
  throw new Error(`${data.billNumber}: congress.gov lists no readable text`);
}
say(
  `${data.billNumber} — ${data.title}\n${source.version.label} (${source.version.code}${source.version.date ? `, ${source.version.date}` : ""}), ${source.structure}, ${source.sections.length.toLocaleString("en-US")} units, ${source.charCount.toLocaleString("en-US")} chars`,
);

if (argv.plan) {
  say(describeBillPlan(await planBill(source, billAnalysisCache())));
} else {
  resetCosts();
  const analysisCalls = createCallBudget(argv["max-calls"]);
  const outcome = await upsertContent(
    { type: "bill", data },
    { newItemLimiter: createNewItemLimiter(1, analysisCalls) },
  );
  const costs = getCostSummary();
  say(
    `${outcome.status}${"reason" in outcome ? `: ${outcome.reason}` : ""} · ${analysisCalls.used} analysis calls · ${(costs.llmInputTokens + costs.llmOutputTokens).toLocaleString("en-US")} tokens (${costs.llmInputTokens.toLocaleString("en-US")} in, ${costs.llmOutputTokens.toLocaleString("en-US")} out) · ${((Date.now() - startedAt) / 1000).toFixed(1)}s`,
  );

  const [row] = await db
    .select({ brief: ContentBrief.brief })
    .from(ContentBrief)
    .innerJoin(Bill, eq(Bill.id, ContentBrief.contentId))
    .where(
      and(
        eq(ContentBrief.contentType, "bill"),
        eq(Bill.billNumber, data.billNumber),
        eq(Bill.sourceWebsite, "congress.gov"),
      ),
    );
  const brief = parseBillBriefRecord(row?.brief);
  if (!brief) {
    say("No brief is stored for this bill.");
    process.exitCode = 1;
  } else {
    if (argv.out) {
      await mkdir(dirname(argv.out), { recursive: true });
      await writeFile(argv.out, `${JSON.stringify(brief, null, 2)}\n`);
    }
    const quoted = [...brief.facts, ...brief.changes].flatMap((item) =>
      item.quote ? [item.quote] : [],
    );
    say(
      [
        "",
        `Headline: ${brief.headline ?? "(none)"}`,
        `Summary: ${brief.summary}`,
        `Mode: ${brief.source?.mode ?? "unknown"} · version ${brief.version} · ${brief.verifiedQuotes} located quote(s)`,
        `Not analysed: ${brief.source?.unanalysed.join("; ") || "nothing"}`,
        "Changes:",
        ...brief.changes.map(
          (change) => `  - [${change.kind}] ${change.title}`,
        ),
        "Quotes:",
        ...quoted.map(
          (quote) =>
            `  - ${quote.locator ?? "?"} [${quote.sectionKey ?? "?"}]: “${quote.text}”`,
        ),
      ].join("\n"),
    );
  }
}

await (db as unknown as { $client: { end(): Promise<void> } }).$client.end();
