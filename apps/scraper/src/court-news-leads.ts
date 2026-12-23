import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import {
  collectLeads,
  matchLeads,
  newsLeadSettings,
} from "./court-news/run.js";
import { confirmDatabaseWrite, writeOptions } from "./env.js";
import {
  createLogger,
  printFooter,
  printHeader,
  printKeyValue,
} from "./utils/log.js";

const logger = createLogger("court-news-leads");

const args = await yargs(hideBin(process.argv))
  .scriptName("court-news-leads")
  .usage(
    "Find federal lawsuits in the news, then watch each one the stored court feed shows",
  )
  .options(writeOptions)
  .option("dry-run", {
    type: "boolean",
    description:
      "Say so explicitly: search, read and print, write nothing (the default)",
  })
  .option("match-only", {
    type: "boolean",
    default: false,
    description: "Skip the news search and only match the stored leads",
  })
  .check((args) =>
    args.apply && args.dryRun
      ? "--dry-run and --apply cannot be combined"
      : true,
  )
  .strict()
  .help()
  .parseAsync();

const write = confirmDatabaseWrite(args, logger);
const settings = newsLeadSettings();
const verb = write ? "" : "would be ";

printHeader("Court news leads");
if (!args.matchOnly) {
  const collected = await collectLeads({ apply: write });
  printKeyValue("Headlines found", collected.articles);
  printKeyValue("Stories", collected.stories);
  printKeyValue("Stories not seen before", collected.fresh);
  for (const { story, topic } of collected.leads)
    printKeyValue(`LEAD ${story.outlet}`, `${story.headline} — ${topic}`);
  printKeyValue(`Leads ${verb}stored`, collected.leads.length);
}

const matched = await matchLeads({ apply: write, settings });
printKeyValue("Leads waiting for a case", matched.unmatched);
printKeyValue("New watches left today", matched.slots);
for (const { lead, feedCase, newWatch } of matched.matched)
  printKeyValue(
    `${newWatch ? "WATCH" : "MATCH"} ${feedCase.courtCode} ${feedCase.caseNumber}`,
    `${feedCase.caption} — ${lead.headline}`,
  );
for (const { lead, cases } of matched.declined)
  printKeyValue(
    "Not a match",
    `${lead.headline} — ${cases.map((feedCase) => feedCase.caption).join(" | ")}`,
  );
printKeyValue(`Leads ${verb}matched`, matched.matched.length);
printKeyValue("Leads expired", matched.expired);
printFooter();

if (!write) logger.info("Nothing was written.");

// The database pool would otherwise keep the process alive.
process.exit(0);
