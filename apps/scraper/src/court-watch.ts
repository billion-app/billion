import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import type { FederalCourt } from "./scrapers/federal-courts-registry.js";
import { databaseTarget, databaseTargetMessage } from "./env.js";
import {
  federalCourt,
  normalizeCaseNumber,
} from "./scrapers/federal-courts-registry.js";
import {
  addWatch,
  closeWatch,
  latestCaption,
  listWatches,
} from "./scrapers/federal-courts-store.js";
import {
  createLogger,
  printFooter,
  printHeader,
  printKeyValue,
} from "./utils/log.js";

const logger = createLogger("court-watch");

const caseOptions = {
  court: {
    type: "string",
    demandOption: true,
    description: "Court code from the registry, e.g. dcd or cadc",
  },
  case: {
    type: "string",
    demandOption: true,
    description: "Docket number as the court writes it, e.g. 1:26-cv-02101",
  },
} as const;

const writeOptions = {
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

function watchedCase(args: { court: string; case: string }): {
  court: FederalCourt;
  caseNumber: string;
} {
  const court = federalCourt(args.court.toLowerCase());
  if (!court) throw new Error(`Unknown court code: ${args.court}`);
  const caseNumber = normalizeCaseNumber(court, args.case);
  if (!caseNumber)
    throw new Error(`"${args.case}" is not a docket number for ${court.name}`);
  return { court, caseNumber };
}

/** Returns whether the command may write. */
function confirmTarget(args: { apply: boolean; yes: boolean }): boolean {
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

await yargs(hideBin(process.argv))
  .scriptName("court-watch")
  .command(
    "list",
    "Show the watched federal cases",
    (command) =>
      command.option("status", {
        choices: ["active", "closed"] as const,
        description: "Only watches in this state",
      }),
    async (args) => {
      const watches = await listWatches(args.status);
      printHeader("Watched federal cases");
      for (const watch of watches) {
        printKeyValue(
          `${watch.courtCode} ${watch.caseNumber}`,
          `${watch.status}, ${watch.addedBy}: ${watch.caption} — ${watch.reason}`,
        );
      }
      printKeyValue("Watches", watches.length);
      printFooter();
    },
  )
  .command(
    "add",
    "Watch a case; its timeline appears after the next federal-courts run",
    (command) =>
      command
        .options(caseOptions)
        .option("reason", {
          type: "string",
          demandOption: true,
          description: "Why readers should follow this case",
        })
        .option("caption", {
          type: "string",
          description:
            "Case name; defaults to the newest one the feed has shown",
        })
        .options(writeOptions),
    async (args) => {
      const { court, caseNumber } = watchedCase(args);
      const write = confirmTarget(args);
      const caption =
        args.caption ?? (await latestCaption(court.code, caseNumber));
      if (!caption)
        throw new Error(
          `${court.code} ${caseNumber} has not appeared in the stored feed; pass --caption`,
        );
      printHeader("Watch a federal case");
      printKeyValue("Court", court.name);
      printKeyValue("Case", `${caseNumber}: ${caption}`);
      printKeyValue("Reason", args.reason);
      printFooter();
      if (!write) return;
      await addWatch({
        courtCode: court.code,
        caseNumber,
        caption,
        reason: args.reason,
        addedBy: "manual",
      });
      logger.success(`Watching ${court.code} ${caseNumber}`);
    },
  )
  .command(
    "close",
    "Stop refreshing a case; its stored timeline stays",
    (command) => command.options(caseOptions).options(writeOptions),
    async (args) => {
      const { court, caseNumber } = watchedCase(args);
      if (!confirmTarget(args)) return;
      if (!(await closeWatch(court.code, caseNumber)))
        throw new Error(`${court.code} ${caseNumber} is not watched`);
      logger.success(`Closed ${court.code} ${caseNumber}`);
    },
  )
  .demandCommand(1)
  .strict()
  .help()
  .parseAsync();

// The database pool would otherwise keep the process alive.
process.exit(0);
