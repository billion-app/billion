import type { FloorChamber } from "@acme/validators";

import type { NewItemLimiter } from "../utils/new-item-limit.js";
import type { LedgerEntry, PassageFilter } from "./ledger";
import type { BillRefresh, PassageOutcome } from "./settle";
import type { FloorPassage, MeasureId } from "./types";
import { getItemLimit } from "../utils/concurrency.js";
import { isNotFound } from "../utils/fetch.js";
import { createLogger } from "../utils/log.js";
import { createNewItemLimiter } from "../utils/new-item-limit.js";
import { parseHouseFloor } from "./house";
import {
  duePassages,
  passageMatches,
  recordPassages,
  settlePassages,
} from "./ledger";
import { parseSenateFloor } from "./senate";
import { outcomeOf } from "./settle";
import { fetchFloorLog } from "./sources";
import { measureKey, parseMeasure } from "./types";

const logger = createLogger("Floor");

const CHAMBERS: readonly FloorChamber[] = ["House", "Senate"];
const DAYS_WATCHED = 3;
const DEFAULT_MAX_MEASURES = 40;

const PARSERS: Record<
  FloorChamber,
  (xml: string, sourceUrl: string) => FloorPassage[]
> = { House: parseHouseFloor, Senate: parseSenateFloor };

export interface FloorWatchOptions {
  /** Default: both. */
  chambers?: readonly FloorChamber[];
  /** One legislative day, YYYY-MM-DD. Default: today and the two days before, Washington time. */
  day?: string;
  /** Only these measures, as typed: "S.Res. 1011". */
  measures?: readonly string[];
  /** Read the logs and print what they report. Nothing is stored or fetched from Congress.gov. */
  dry?: boolean;
  /** Most measures checked against Congress.gov in one run. */
  maxMeasures?: number;
  now?: Date;
}

export interface FloorWatchDeps {
  /**
   * Fetch one measure from Congress.gov and store it by the ordinary rules,
   * generating only within `limiter`. Throws a 404 `HttpError` for a measure
   * Congress.gov does not have.
   */
  refreshBill(
    measure: MeasureId,
    limiter: NewItemLimiter,
  ): Promise<BillRefresh>;
}

/** The last `count` calendar days in Washington, newest first. */
export function recentWashingtonDays(now: Date, count: number): string[] {
  const washington = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
  });
  return Array.from({ length: count }, (_, back) =>
    washington.format(new Date(now.getTime() - back * 86_400_000)),
  );
}

function describe(passage: FloorPassage): string {
  const { billType, billNumber } = passage.measure;
  return `${passage.chamber} ${passage.legislativeDay} ${billType.toUpperCase()} ${billNumber}: ${passage.decision.result} — ${passage.actionText}`;
}

interface Due {
  measure: MeasureId;
  entries: LedgerEntry[];
}

function byMeasure(entries: readonly LedgerEntry[]): Due[] {
  const groups = new Map<string, Due>();
  for (const entry of entries) {
    const key = measureKey(entry.passage.measure);
    const group = groups.get(key) ?? {
      measure: entry.passage.measure,
      entries: [],
    };
    group.entries.push(entry);
    groups.set(key, group);
  }
  return [...groups.values()];
}

type Checked =
  | { found: true; refresh: BillRefresh }
  | { found: false; outcome: Extract<PassageOutcome, "unmatched" | "failed"> };

/**
 * Watch the House and Senate floor logs and bring every measure they decide
 * into Billion the same day.
 *
 * 1. Record the last three days of final decisions in the ledger.
 * 2. Announce: check each due measure that has no bill yet against
 *    Congress.gov, generating nothing. A passed measure is stored with its
 *    floor facts at once; one Congress.gov does not list stays unshown.
 * 3. Explain: refresh the due measures that still lack an explanation, within
 *    the run's generation budget.
 * 4. Settle each row: hand it off once Congress.gov carries the decision and
 *    the text, otherwise check again later, at longer and longer intervals.
 *
 * Every step converges, so a run that dies partway is repeated safely. One
 * chamber's log failing does not stop the other; the run fails only when
 * every log it asked for failed.
 */
export async function runFloorWatch(
  options: FloorWatchOptions,
  deps: FloorWatchDeps,
): Promise<void> {
  const now = options.now ?? new Date();
  const chambers = options.chambers ?? CHAMBERS;
  const days = options.day
    ? [options.day]
    : recentWashingtonDays(now, DAYS_WATCHED);
  const currentYear = Number(recentWashingtonDays(now, 1)[0]!.slice(0, 4));
  const filter: PassageFilter = {
    chambers,
    measures: options.measures?.map((written) => {
      const measure = parseMeasure(written, 0);
      if (!measure) {
        throw new Error(
          `Unrecognized measure "${written}" (expected e.g. "S.Res. 1011")`,
        );
      }
      return measure;
    }),
    // An explicit day narrows the whole run; the default window does not, so
    // an older row that is due is still checked.
    days: options.day ? days : undefined,
  };

  const failedChambers: FloorChamber[] = [];
  for (const chamber of chambers) {
    try {
      for (const day of days) {
        const log = await fetchFloorLog(chamber, day, currentYear);
        if (!log) {
          logger.info(`${chamber} ${day}: no floor log (not in session)`);
          continue;
        }
        const passages = PARSERS[chamber](log.xml, log.url).filter((passage) =>
          passageMatches(passage, filter),
        );
        if (options.dry) {
          logger.info(
            `${chamber} ${day}: ${passages.length} final decision(s)`,
          );
          for (const passage of passages) console.log(describe(passage));
          continue;
        }
        const added = await recordPassages(passages);
        logger.info(
          `${chamber} ${day}: ${passages.length} final decision(s), ${added} new`,
        );
      }
    } catch (error) {
      failedChambers.push(chamber);
      logger.error(`${chamber} floor log could not be read`, error);
    }
  }
  const everySourceFailed = failedChambers.length === chambers.length;

  if (!options.dry) {
    // Read the clock again: a row recorded above is due from the moment the
    // database stored it, which is later than this run's start.
    await checkDuePassages(options.now ?? new Date(), filter, options, deps);
  }
  if (everySourceFailed) {
    throw new Error(
      `No floor log could be read (${failedChambers.join(", ")})`,
    );
  }
  logger.success("Completed");
}

async function checkDuePassages(
  now: Date,
  filter: PassageFilter,
  options: FloorWatchOptions,
  deps: FloorWatchDeps,
): Promise<void> {
  const due = byMeasure(await duePassages(now, filter)).slice(
    0,
    options.maxMeasures ?? DEFAULT_MAX_MEASURES,
  );
  if (due.length === 0) {
    logger.info("No floor-reported measure is due a check");
    return;
  }
  logger.info(`${due.length} floor-reported measure(s) due a check`);

  const limit = getItemLimit();
  const check = async (
    { measure }: Due,
    limiter: NewItemLimiter,
  ): Promise<Checked> => {
    try {
      return { found: true, refresh: await deps.refreshBill(measure, limiter) };
    } catch (error) {
      if (isNotFound(error)) {
        logger.info(
          `${measureKey(measure)}: not on Congress.gov yet — not shown, will check again`,
        );
        return { found: false, outcome: "unmatched" };
      }
      logger.error(`${measureKey(measure)}: refresh failed`, error);
      return { found: false, outcome: "failed" };
    }
  };

  const results = new Map<Due, Checked>();

  const unannounced = due.filter(({ entries }) =>
    entries.every((entry) => entry.billId === null),
  );
  const nothingGenerated = createNewItemLimiter(0);
  await Promise.all(
    unannounced.map((item) =>
      limit(async () => {
        results.set(item, await check(item, nothingGenerated));
      }),
    ),
  );

  // A measure the first pass left deferred is stored or known but not
  // explained. Everything it settled for good is left alone.
  const toExplain = due.filter((item) => {
    const announced = results.get(item);
    return (
      !announced || (announced.found && announced.refresh.status === "deferred")
    );
  });
  const budget = createNewItemLimiter();
  await Promise.all(
    toExplain.map((item) =>
      limit(async () => {
        results.set(item, await check(item, budget));
      }),
    ),
  );

  const tally = new Map<PassageOutcome, number>();
  for (const [item, checked] of results) {
    const outcome = checked.found
      ? outcomeOf(checked.refresh)
      : checked.outcome;
    tally.set(outcome, (tally.get(outcome) ?? 0) + 1);
    await settlePassages(
      item.entries,
      { outcome, billId: checked.found ? checked.refresh.billId : null },
      now,
    );
  }
  logger.info(
    [...tally].map(([outcome, count]) => `${outcome}: ${count}`).join(", "),
  );
}
