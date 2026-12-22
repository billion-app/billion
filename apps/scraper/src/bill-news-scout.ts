import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import {
  allGroupsFailed,
  billScoutSettings,
  defaultDeps,
  ingestGroups,
  ingestPicks,
  localModels,
  scoutBills,
} from "./bill-news/run.js";
import { confirmDatabaseWrite, writeOptions } from "./env.js";
import { setConcurrency } from "./utils/concurrency.js";
import {
  createLogger,
  printFooter,
  printHeader,
  printKeyValue,
} from "./utils/log.js";

const logger = createLogger("bill-news-scout");

const args = await yargs(hideBin(process.argv))
  .scriptName("bill-news-scout")
  .usage(
    "Find bills the news is talking about that Billion does not hold, and add them",
  )
  .options(writeOptions)
  .option("dry-run", {
    type: "boolean",
    description:
      "Say so explicitly: search, read and print, write nothing (the default)",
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
const settings = billScoutSettings();
// The local model is shared with the production jobs, so ingestion is gentle.
setConcurrency(2);

printHeader("Bill news scout");
const result = await scoutBills(defaultDeps(localModels()), { settings });
printKeyValue("Headlines found", result.articles);
printKeyValue("Stories", result.stories);
printKeyValue("Stories about one bill", result.mentions);
for (const bill of result.picks)
  printKeyValue(
    `PICK ${bill.billNumber}`,
    `${bill.title}\n    ${bill.stories.length} stories; ${bill.stories
      .map((story) => `${story.outlet}: ${story.headline}`)
      .join("\n    ")}`,
  );
for (const skip of result.skips) {
  if (skip.reason === "other state")
    printKeyValue("SKIP other state", skip.story.headline);
  else if (skip.reason === "unresolved")
    printKeyValue("SKIP unresolved", `${skip.story.headline} (${skip.detail})`);
  else
    printKeyValue(
      `SKIP ${skip.reason}`,
      `${skip.bill.billNumber} ${skip.bill.title}`,
    );
}
printKeyValue(`Bills ${write ? "" : "would be "}added`, result.picks.length);

let failed = false;
if (write) {
  const results = await ingestPicks(ingestGroups(result.picks));
  for (const group of results)
    printKeyValue(
      group.error ? `FAILED ${group.label}` : `ADDED ${group.label}`,
      group.error ?? `${group.bills} bills`,
    );
  failed = allGroupsFailed(results);
} else logger.info("Nothing was written.");
printFooter();

// The database pool would otherwise keep the process alive.
process.exit(failed ? 1 : 0);
