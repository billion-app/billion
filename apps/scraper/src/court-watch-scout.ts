import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import {
  runScout,
  scoringMostlyFailed,
  scoutSettings,
} from "./court-scout/run.js";
import { confirmDatabaseWrite, writeOptions } from "./env.js";
import {
  createLogger,
  printFooter,
  printHeader,
  printKeyValue,
} from "./utils/log.js";

const logger = createLogger("court-watch-scout");
const SHOWN = 25;

const args = await yargs(hideBin(process.argv))
  .scriptName("court-watch-scout")
  .usage(
    "Pick the federal cases in the stored feed that readers would want to follow and watch them",
  )
  .options(writeOptions)
  .option("dry-run", {
    type: "boolean",
    description:
      "Say so explicitly: score and print, write nothing (the default)",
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
const settings = scoutSettings();
const result = await runScout({ apply: write, settings });
const verb = write ? "" : "would be ";

printHeader("Court watch scout");
printKeyValue("Minimum score", settings.minScore);
printKeyValue("New watches left today", result.slots);
printKeyValue("Cases with recent notices", result.candidates);
printKeyValue("Sent to the model", result.passedPrefilter);
printKeyValue(
  "Batches the models failed",
  `${result.failedBatches} of ${result.batches}`,
);
for (const watch of result.closed) {
  printKeyValue(
    `Closed (quiet) ${watch.courtCode} ${watch.caseNumber}`,
    watch.caption,
  );
}
const picked = new Set(result.picked);
for (const entry of result.ranked.slice(0, SHOWN)) {
  const { candidate } = entry;
  printKeyValue(
    `${picked.has(entry) ? "WATCH" : "     "} ${String(entry.publicInterest).padStart(3)} ${candidate.courtCode} ${candidate.caseNumber}`,
    `${candidate.caption} — ${entry.reason}`,
  );
}
printKeyValue(`Watches ${verb}added`, result.picked.length);
printKeyValue(`Watches ${verb}closed`, result.closed.length);
printFooter();

if (!write) logger.info("Nothing was written.");
const failed = scoringMostlyFailed(result);
if (failed)
  logger.error(
    `The models failed ${result.failedBatches} of ${result.batches} batches; most cases were not scored.`,
  );

// The database pool would otherwise keep the process alive.
process.exit(failed ? 1 : 0);
