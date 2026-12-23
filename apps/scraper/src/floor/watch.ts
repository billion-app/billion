import type { FloorChamber } from "@acme/validators";

import type { NewItemLimiter } from "../utils/new-item-limit.js";
import type { LedgerEntry, PassageFilter } from "./ledger";
import type { BillRefresh, PassageOutcome } from "./settle";
import type { FloorPassage, MeasureId } from "./types";
import { locateRecordTexts } from "../bill-text/index.js";
import { getItemLimit } from "../utils/concurrency.js";
import { isNotFound } from "../utils/fetch.js";
import { createLogger } from "../utils/log.js";
import { createNewItemLimiter } from "../utils/new-item-limit.js";
import { parseHouseFloor } from "./house";
import {
  duePassages,
  noteRecordSearch,
  passageMatches,
  recordPassages,
  settlePassages,
} from "./ledger";
import { parseSenateFloor } from "./senate";
import { outcomeOf } from "./settle";
import { fetchFloorLog } from "./sources";
import { measureKey, parseMeasure } from "./types";

const RECORD_RESEARCH_HOURS = 6;

const logger = createLogger("Floor");

const CHAMBERS: readonly FloorChamber[] = ["House", "Senate"];
const DAYS_WATCHED = 3;
const DEFAULT_MAX_MEASURES = 40;

const PARSERS: Record<
  FloorChamber,
  (xml: string, sourceUrl: string) => FloorPassage[]
> = { House: parseHouseFloor, Senate: parseSenateFloor };

export interface FloorWatchOptions {
  chambers?: readonly FloorChamber[];
  day?: string;
  measures?: readonly string[];
  dry?: boolean;
  maxMeasures?: number;
  now?: Date;
}

export interface FloorWatchDeps {
  refreshBill(
    measure: MeasureId,
    limiter: NewItemLimiter,
  ): Promise<BillRefresh>;
}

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
  const outcomeNow = (item: Due): string | null => {
    const checked = results.get(item);
    if (!checked) return item.entries[0]?.lastOutcome ?? null;
    return checked.found ? outcomeOf(checked.refresh) : checked.outcome;
  };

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

  const textFound = await locateTexts(
    due.filter((item) => outcomeNow(item) === "announced"),
    now,
  );

  const toExplain = due.filter((item) => {
    const announced = results.get(item);
    return (
      !announced ||
      textFound.has(item) ||
      (announced.found && announced.refresh.status === "deferred")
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

async function locateTexts(
  withoutText: readonly Due[],
  now: Date,
): Promise<Set<Due>> {
  const searchDue = (entry: LedgerEntry): boolean => {
    const search = entry.recordSearch;
    return (
      search.state === "unsearched" ||
      (search.state === "absent" &&
        now.getTime() - search.searchedAt.getTime() >=
          RECORD_RESEARCH_HOURS * 3_600_000)
    );
  };
  const byDay = new Map<string, { item: Due; entry: LedgerEntry }[]>();
  for (const item of withoutText) {
    for (const entry of item.entries.filter(searchDue)) {
      const day = entry.passage.legislativeDay;
      byDay.set(day, [...(byDay.get(day) ?? []), { item, entry }]);
    }
  }

  const found = new Set<Due>();
  for (const [day, wanted] of byDay) {
    try {
      const pointers = await locateRecordTexts(
        day,
        wanted.map(({ entry }) => ({
          bill: {
            congress: entry.passage.measure.congress,
            billType: entry.passage.measure.billType,
            billNumber: String(entry.passage.measure.billNumber),
          },
          chamber: entry.passage.chamber,
        })),
      );
      if (!pointers) {
        logger.info(`Congressional Record for ${day} is not published yet`);
        continue;
      }
      for (const [index, { item, entry }] of wanted.entries()) {
        const pointer = pointers[index] ?? null;
        await noteRecordSearch(entry, pointer, now);
        if (pointer) {
          found.add(item);
          logger.info(
            `${measureKey(item.measure)}: text found in the Congressional Record (${pointer})`,
          );
        }
      }
    } catch (error) {
      logger.warn(
        `Congressional Record for ${day} could not be searched`,
        error,
      );
    }
  }
  return found;
}
