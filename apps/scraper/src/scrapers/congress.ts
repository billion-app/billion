import { and, eq } from "@acme/db";
import { db } from "@acme/db/client";
import { ContentBrief, ScraperCursor } from "@acme/db/schema";
import { billTextOrigin } from "@acme/validators";

import type { BillRefresh, MeasureId } from "../floor/index.js";
import type { UpsertOutcome } from "../utils/db/operations.js";
import type { NewItemLimiter } from "../utils/new-item-limit.js";
import type { BillData, Scraper } from "../utils/types.js";
import { fetchBillSource } from "../bill-text/index.js";
import { floorRecordFor, withFloorActions } from "../floor/index.js";
import { getItemLimit } from "../utils/concurrency.js";
import { advancesCursor, cursorHighWaterMark } from "../utils/cursor.js";
import { billIdFor } from "../utils/db/helpers.js";
import { setExpectedTotal } from "../utils/db/metrics.js";
import { upsertContent } from "../utils/db/operations.js";
import {
  clearRetry,
  dueRetries,
  recordRetry,
  retryQueueDepth,
} from "../utils/db/retry-queue.js";
import { latestActionDate } from "../utils/last-action.js";
import { createLogger } from "../utils/log.js";
import { createNewItemLimiter } from "../utils/new-item-limit.js";
import { congressFetch, stripHtml } from "./congress-api.js";
import { congressConfig } from "./congress.config.js";

// Re-exported for congress.test.ts, which has covered these since they lived
// here; they now back the open-states walk too (see utils/cursor.ts).
export { advancesCursor, cursorHighWaterMark };

const logger = createLogger("Congress.gov");

interface CongressScraperConfig {
  maxBills?: number;
  congress?: number;
  chamber?: "House" | "Senate";
  /** Bill identifiers to fetch directly instead of walking the update feed. */
  bills?: string[];
  /**
   * Refresh the N most recently updated bills instead of walking the cursor.
   * See `scrapeRecent`.
   */
  recent?: number;
}

interface ApiBillListItem {
  number: string;
  type: string;
  title: string;
  congress: number;
  url: string;
  updateDate: string;
  latestAction?: { text: string; actionDate: string };
}

interface ApiBillDetail {
  bill: {
    number: string;
    type: string;
    title: string;
    congress: number;
    originChamber: string;
    introducedDate?: string;
    /** The source's own last-modified time; the incremental cursor rides on this. */
    updateDate?: string;
    sponsors?: Array<{
      firstName: string;
      lastName: string;
      party: string;
      state: string;
    }>;
    latestAction?: { text: string; actionDate: string };
  };
}

interface ApiSummary {
  actionDate: string;
  actionDesc: string;
  text: string;
  updateDate: string;
}

export function retryReasonForRecentOutcome(
  outcome: UpsertOutcome,
): string | undefined {
  return outcome.status === "deferred" ? outcome.reason : undefined;
}

/**
 * congress.gov sort values are documented as `<field>+<direction>`, and the `+`
 * has to arrive at the API as a literal `+`.
 *
 * These are written with a **space** because `congressFetch` builds the query
 * with `URLSearchParams`, which percent-encodes a literal `+` to `%2B` — and
 * the API does not recognise `updateDate%2Basc`, so it silently ignores the
 * parameter and falls back to its own default ordering. A space is encoded as
 * `+`, which is exactly the wire format the docs ask for.
 *
 * This was verified against the live API: `sort=updateDate%2Bdesc` returns the
 * *oldest* bills of the congress, while `sort=updateDate+desc` returns today's.
 * The ascending walk appeared to work only because ascending is the default.
 */
export const SORT_UPDATE_ASC = "updateDate asc";
export const SORT_UPDATE_DESC = "updateDate desc";

function ordinalSuffix(n: number): string {
  const mod100 = Math.abs(n) % 100;
  const mod10 = Math.abs(n) % 10;
  if (mod100 >= 11 && mod100 <= 13) return "th";
  if (mod10 === 1) return "st";
  if (mod10 === 2) return "nd";
  if (mod10 === 3) return "rd";
  return "th";
}

function billTypeToUrlSlug(type: string): string {
  const slugMap: Record<string, string> = {
    HR: "house-bill",
    S: "senate-bill",
    HJRES: "house-joint-resolution",
    SJRES: "senate-joint-resolution",
    HCONRES: "house-concurrent-resolution",
    SCONRES: "senate-concurrent-resolution",
    HRES: "house-simple-resolution",
    SRES: "senate-simple-resolution",
  };
  return slugMap[type.toUpperCase()] ?? `${type.toLowerCase()}-bill`;
}

function formatBillNumber(type: string, number: string): string {
  const prefixMap: Record<string, string> = {
    HR: "H.R.",
    S: "S.",
    HJRES: "H.J.Res.",
    SJRES: "S.J.Res.",
    HCONRES: "H.Con.Res.",
    SCONRES: "S.Con.Res.",
    HRES: "H.Res.",
    SRES: "S.Res.",
  };
  const prefix = prefixMap[type.toUpperCase()] ?? type;
  return `${prefix} ${number}`;
}

const urlSlugToApiType: Record<string, string> = {
  "house-bill": "hr",
  "senate-bill": "s",
  "house-joint-resolution": "hjres",
  "senate-joint-resolution": "sjres",
  "house-concurrent-resolution": "hconres",
  "senate-concurrent-resolution": "sconres",
  "house-simple-resolution": "hres",
  "senate-simple-resolution": "sres",
};

/**
 * Recover the congress.gov API's {billType, billNumber} from a stored bill
 * URL (built by `scrape()` as .../bill/{congress}th-congress/{slug}/{number}).
 * The Bill row only persists the human-formatted billNumber (e.g. "H.R. 1234"),
 * not the raw API type/number, so this is the only way to re-hit the API later.
 */
export function parseBillUrl(
  url: string,
): { billType: string; billNumber: string } | undefined {
  const match = /\/bill\/\d+\w{2}-congress\/([a-z-]+)\/(\d+)/.exec(url);
  if (!match) return undefined;
  const [, slug, number] = match;
  const billType = urlSlugToApiType[slug!];
  if (!billType || !number) return undefined;
  return { billType, billNumber: number };
}

const apiBillTypes = new Set(Object.values(urlSlugToApiType));

/**
 * Parse a human-written bill identifier into the congress.gov API's
 * {billType, billNumber}. Punctuation and spacing within the type are ignored,
 * so the forms people actually paste all work: "H.R. 7008", "hr7008",
 * "H.Con.Res. 113". The number itself must be contiguous — otherwise a typo
 * like "H.R. 70 08" would silently resolve to a different real bill.
 */
export function parseBillIdentifier(
  input: string,
): { billType: string; billNumber: string } | undefined {
  const match = /^([a-z][a-z.\s]*?)[.\s]*(\d+)$/i.exec(input.trim());
  if (!match) return undefined;
  const billType = match[1]!.replace(/[.\s]/g, "").toLowerCase();
  if (!apiBillTypes.has(billType)) return undefined;
  return { billType, billNumber: match[2]! };
}

function chamberForBillType(billType: string): "House" | "Senate" {
  return billType.startsWith("h") ? "House" : "Senate";
}

export async function fetchSummary(
  congress: number,
  billType: string,
  billNumber: string,
): Promise<string | undefined> {
  try {
    const data = await congressFetch<{ summaries: ApiSummary[] }>(
      `/bill/${congress}/${billType.toLowerCase()}/${billNumber}/summaries`,
    );
    if (!data.summaries?.length) return undefined;
    const latest = data.summaries[data.summaries.length - 1]!;
    // Stored whole: a cut summary reads as a complete one. The brief prompt
    // labels any excerpt it takes.
    return stripHtml(latest.text);
  } catch {
    return undefined;
  }
}

interface ApiAction {
  actionDate: string;
  text: string;
  type?: string;
  actionCode?: string;
}

async function fetchActions(
  congress: number,
  billType: string,
  billNumber: string,
): Promise<
  { date: string; text: string; type?: string; actionCode?: string }[]
> {
  try {
    const path =
      "/bill/" +
      congress +
      "/" +
      billType.toLowerCase() +
      "/" +
      billNumber +
      "/actions";
    const pageSize = 250;
    const maxPages = 20;
    const actions: ApiAction[] = [];
    for (let page = 0; page < maxPages; page++) {
      const data = await congressFetch<{ actions?: ApiAction[] }>(path, {
        limit: pageSize,
        offset: page * pageSize,
      });
      const pageActions = data.actions ?? [];
      actions.push(...pageActions);
      if (pageActions.length < pageSize) break;
    }
    return actions.map((a) => ({
      date: a.actionDate,
      text: a.text,
      type: a.type,
      actionCode: a.actionCode,
    }));
  } catch {
    return [];
  }
}

/**
 * One bill as congress.gov publishes it now: detail, CRS summary, the complete
 * newest text and the action record. A chamber's floor log can report a final
 * decision a day before congress.gov lists it, so the decisions the floor
 * ledger holds and congress.gov does not yet are added to the actions, and the
 * status follows the newest of them. Nothing is written.
 */
export async function fetchBill(
  congress: number,
  billType: string,
  billNumber: string,
  fallbackChamber: "House" | "Senate" = chamberForBillType(billType),
): Promise<BillData> {
  const detailData = await congressFetch<ApiBillDetail>(
    `/bill/${congress}/${billType}/${billNumber}`,
  );
  const detail = detailData.bill;

  const formattedBillNumber = formatBillNumber(detail.type, detail.number);
  const title = (detail.title ?? "Unknown").slice(0, 250);

  const primarySponsor = detail.sponsors?.[0];
  const sponsor = primarySponsor
    ? `${primarySponsor.firstName} ${primarySponsor.lastName} (${primarySponsor.party}-${primarySponsor.state})`.slice(
        0,
        250,
      )
    : undefined;

  const introducedDate = detail.introducedDate
    ? new Date(detail.introducedDate)
    : undefined;
  const chamberValue = (detail.originChamber ?? fallbackChamber) as
    | "House"
    | "Senate";
  const billUrl = `https://www.congress.gov/bill/${congress}${ordinalSuffix(congress)}-congress/${billTypeToUrlSlug(detail.type)}/${billNumber}`;

  const sourceUpdatedAt = detail.updateDate
    ? new Date(detail.updateDate)
    : undefined;

  const summary = await fetchSummary(congress, billType, billNumber);
  const source = await fetchBillSource({
    congress,
    billType: billType.toLowerCase(),
    billNumber,
  });
  const floor = await floorRecordFor({
    congress,
    billType: billType.toLowerCase() as MeasureId["billType"],
    billNumber: Number(billNumber),
  });
  // No slice of the status: `Bill.status` is text. A 250-char slice into a
  // varchar(100) column is what made every bill with a long action text fail
  // to insert.
  const { actions, status } = withFloorActions(
    {
      actions: await fetchActions(congress, billType, billNumber),
      latestAction: detail.latestAction?.text,
    },
    floor.passages,
    new Date(),
  );

  return {
    billNumber: formattedBillNumber,
    title,
    // Keep the official CRS summary as source material. The DB
    // pipeline generates the compact, app-facing description.
    description: undefined,
    sponsor,
    status,
    introducedDate,
    congress,
    chamber: chamberValue,
    summary,
    source,
    actions,
    // Not `sourceUpdatedAt`: that is congress.gov's record-modified time,
    // which moves on metadata refreshes and is why sorting "recent" on it
    // surfaced year-old bills. This is the newest real legislative event.
    lastActionAt: latestActionDate(actions),
    url: billUrl,
    sourceWebsite: "congress.gov",
    sourceUpdatedAt,
  };
}

/**
 * Fetch one bill and upsert it. Shared by the incremental feed walk and the
 * targeted `--bill` path.
 */
async function processBill(
  congress: number,
  billType: string,
  billNumber: string,
  fallbackChamber: "House" | "Senate",
  newItemLimiter: NewItemLimiter,
): Promise<{ outcome: UpsertOutcome; sourceUpdatedAt?: Date; data: BillData }> {
  const data = await fetchBill(congress, billType, billNumber, fallbackChamber);
  const outcome = await upsertContent(
    { type: "bill", data },
    { newItemLimiter },
  );

  if (outcome.status === "written") {
    logger.success(`Processed: ${data.billNumber} — ${data.title}`);
  } else {
    logger.info(
      `${outcome.status === "skipped" ? "Skipped" : "Deferred"}: ${data.billNumber} — ${outcome.reason}`,
    );
  }
  return { outcome, sourceUpdatedAt: data.sourceUpdatedAt ?? undefined, data };
}

/**
 * Fetch one measure and store it by the same rules as every other run, then
 * report what that left behind. This is how the floor watcher brings a
 * measure in: it never writes a bill itself.
 */
export async function refreshCongressBill(
  measure: MeasureId,
  newItemLimiter: NewItemLimiter,
): Promise<BillRefresh> {
  const { outcome, data } = await processBill(
    measure.congress,
    measure.billType,
    String(measure.billNumber),
    chamberForBillType(measure.billType),
    newItemLimiter,
  );
  const billId =
    outcome.status === "written"
      ? outcome.id
      : await billIdFor(data.billNumber, data.sourceWebsite);
  return {
    status: outcome.status,
    billId,
    textOrigin: data.source ? billTextOrigin(data.source.version.code) : null,
    awaitingCorroboration: (data.actions ?? []).some(
      (action) => action.source === "floor-log",
    ),
    hasBrief: billId ? await hasBillBrief(billId) : false,
  };
}

async function hasBillBrief(billId: string): Promise<boolean> {
  const [brief] = await db
    .select({ id: ContentBrief.id })
    .from(ContentBrief)
    .where(
      and(
        eq(ContentBrief.contentType, "bill"),
        eq(ContentBrief.contentId, billId),
      ),
    )
    .limit(1);
  return brief !== undefined;
}

/**
 * Fetch specific bills by number, bypassing the incremental `fromDateTime`
 * cursor. A normal run only sees bills updated since the last successful
 * scrape and caps each window at `maxBills`, so anything that overflowed a
 * busy window becomes unreachable once the cursor moves past it. This is how
 * those gaps get backfilled.
 */
async function scrapeTargeted(identifiers: string[], congress: number) {
  const targets = identifiers.map((identifier) => {
    const parsed = parseBillIdentifier(identifier);
    if (!parsed) {
      throw new Error(
        `Unrecognized bill identifier "${identifier}" (expected e.g. "H.R. 7008" or "S.J.Res. 5")`,
      );
    }
    return parsed;
  });

  logger.info(
    `Fetching ${targets.length} requested bill(s) from congress ${congress}...`,
  );
  setExpectedTotal(targets.length);

  // Every bill here was explicitly asked for, so none should be downgraded to
  // a raw-content save by the per-run new-item budget.
  const newItemLimiter = createNewItemLimiter(targets.length);
  const limit = getItemLimit();
  const results = await Promise.allSettled(
    targets.map(({ billType, billNumber }) =>
      limit(() =>
        processBill(
          congress,
          billType,
          billNumber,
          chamberForBillType(billType),
          newItemLimiter,
        ),
      ),
    ),
  );

  // Unlike the feed walk, a targeted run has no later run to retry it — fail
  // loudly so the caller knows the bill still isn't in the database. A bill
  // that was deferred or skipped counts too: the caller asked for it by name
  // and it is not there, which a zero exit code would hide.
  const failures = results.flatMap((result, i) => {
    const target = targets[i]!;
    if (result.status === "rejected") {
      return [{ target, reason: result.reason as unknown }];
    }
    const { outcome } = result.value;
    return outcome.status === "written"
      ? []
      : [{ target, reason: `${outcome.status}: ${outcome.reason}` }];
  });
  for (const { target, reason } of failures) {
    logger.error(
      `Error processing bill ${target.billType}${target.billNumber}`,
      reason,
    );
  }
  if (failures.length > 0) {
    throw new Error(
      `Failed to process ${failures.length} of ${targets.length} requested bill(s)`,
    );
  }

  logger.success("Completed");
}

/**
 * Refresh the `count` most recently updated bills in a congress.
 *
 * This is the daily production mode. It trades completeness for freshness: the
 * app is a news feed, so a bill whose status changed today matters more than
 * one introduced in early 2025 that nothing has touched since.
 *
 * Deliberately does **not** read or write `scraper_cursor`. The cursor exists to
 * guarantee eventual coverage of an ordered walk, and this is not a walk — it
 * re-reads the same head of the feed every day. Advancing a cursor from here
 * would be actively harmful: a descending window's newest item is not a
 * high-water mark for anything, and writing it would strand every older bill
 * from a subsequent ascending walk. Failed and deferred bills go into the
 * durable retry queue because they can fall out of this bounded window before
 * tomorrow's run.
 *
 * The tradeoff to know about: this covers the *head* of the update feed, not
 * all of it. Between 2026-07-21 and 2026-07-28, 1,742 House bills were updated
 * upstream — roughly 250/day — so a 100-bill window sees the most recent
 * activity, not every change. Raise `count` to widen it.
 */
async function scrapeRecent(
  count: number,
  congress: number,
  chamber: "House" | "Senate",
) {
  logger.info(
    `Refreshing the ${count} most recently updated bills (congress=${congress})`,
  );

  const fetched: ApiBillListItem[] = [];
  const pageSize = 250;
  let offset = 0;

  while (fetched.length < count) {
    const pageLimit = Math.min(count - fetched.length, pageSize);
    const pageData = await congressFetch<{ bills: ApiBillListItem[] }>(
      `/bill/${congress}`,
      { sort: SORT_UPDATE_DESC, limit: pageLimit, offset },
    );
    const page = pageData.bills ?? [];
    fetched.push(...page);
    if (page.length < pageLimit) break;
    offset += page.length;
  }

  const bills = fetched.slice(0, count);
  logger.info(`Fetched ${bills.length} recently updated bill(s)`);

  const scraperKey = `congress:${congress}`;
  const retryBudget = Math.max(10, Math.floor(count / 4));
  const retries = await dueRetries(scraperKey, retryBudget);
  const freshKeys = new Set(
    bills.map((item) => `${item.type.toLowerCase()}/${item.number}`),
  );
  const retryTargets = retries.filter(({ itemKey }) => !freshKeys.has(itemKey));

  if (bills.length === 0 && retryTargets.length === 0) {
    logger.success("No bills returned");
    return;
  }

  setExpectedTotal(bills.length + retryTargets.length);

  const limit = getItemLimit();
  const newItemLimiter = createNewItemLimiter();

  const runBill = async (
    billType: string,
    billNumber: string,
    fallbackChamber: "House" | "Senate",
  ) => {
    const itemKey = `${billType}/${billNumber}`;
    try {
      const { outcome } = await processBill(
        congress,
        billType,
        billNumber,
        fallbackChamber,
        newItemLimiter,
      );
      const retryReason = retryReasonForRecentOutcome(outcome);
      if (retryReason) await recordRetry(scraperKey, itemKey, retryReason);
      else await clearRetry(scraperKey, itemKey);
    } catch (error) {
      logger.error(`Error processing bill ${itemKey}`, error);
      await recordRetry(
        scraperKey,
        itemKey,
        error instanceof Error ? error.message : String(error),
      );
    }
  };

  await Promise.all(
    bills.map((item) =>
      limit(() => runBill(item.type.toLowerCase(), item.number, chamber)),
    ),
  );

  await Promise.all(
    retryTargets.map(({ itemKey }) =>
      limit(async () => {
        const [billType, billNumber] = itemKey.split("/");
        if (!billType || !billNumber) {
          logger.error(`Malformed retry key "${itemKey}" — dropping it`);
          await clearRetry(scraperKey, itemKey);
          return;
        }
        await runBill(billType, billNumber, chamberForBillType(billType));
      }),
    ),
  );

  const retryDepth = await retryQueueDepth(scraperKey);
  if (retryDepth > 0) {
    logger.info(`Retry queue: ${retryDepth} outstanding`);
  }
  logger.success("Completed");
}

async function scrape(config: CongressScraperConfig = {}) {
  const { maxBills = 100, congress = 119, chamber = "House" } = config;

  if (config.bills?.length) {
    return scrapeTargeted(config.bills, congress);
  }

  if (config.recent) {
    return scrapeRecent(config.recent, congress, chamber);
  }

  logger.info(`Starting (congress=${congress}, chamber=${chamber})...`);

  // The cursor is the newest *source* timestamp we have actually persisted,
  // never our own write clock. `updatedAt` is set to now() on every write, so
  // using it meant asking congress.gov for "bills changed since the moment we
  // last saved something" — which silently discarded every bill a run fetched
  // but did not store, with no way to ever see it again.
  // Not chamber-scoped: the walk covers both chambers (see fetchParams below),
  // so one cursor tracks the whole congress.
  const scraperKey = `congress:${congress}`;
  const [lastScrape] = await db
    .select({ lastUpdated: ScraperCursor.sourceUpdatedAt })
    .from(ScraperCursor)
    .where(eq(ScraperCursor.scraperKey, scraperKey))
    .limit(1);

  const fetchParams: Record<string, string | number> = {
    // No `chamber` filter: `/bill/{congress}` does not support one. It was
    // passed for years and silently ignored — the same request with and
    // without it returns identical results and the same 17,897 total — so the
    // feed has always carried both chambers and `originChamber` from the
    // detail endpoint is what actually labels each row. Sending it implied a
    // filter we never had.
    //
    // Oldest-first from the cursor. Descending order only makes sense with an
    // unbounded window: bounded at `maxBills`, it hands us the newest N and
    // strands everything older, and the cursor then jumps past the strand.
    // Ascending drains monotonically — whatever we do not reach this run is
    // still the next run's first page.
    sort: SORT_UPDATE_ASC,
  };

  if (lastScrape?.lastUpdated) {
    // Congress.gov API expects ISO 8601 format: YYYY-MM-DDTHH:MM:SSZ
    const fromDate = lastScrape.lastUpdated
      .toISOString()
      .replace(/\.\d{3}Z$/, "Z");
    fetchParams.fromDateTime = fromDate;
    logger.info(`Fetching bills updated since ${fromDate} (oldest first)`);
  } else {
    logger.info(
      "No source cursor yet — starting from the beginning of the congress",
    );
  }

  const allBills: ApiBillListItem[] = [];
  let offset = 0;
  const pageSize = 250;

  while (allBills.length < maxBills) {
    const remaining = maxBills - allBills.length;
    const limit = Math.min(remaining, pageSize);

    const pageData = await congressFetch<{ bills: ApiBillListItem[] }>(
      `/bill/${congress}`,
      { ...fetchParams, limit, offset },
    );

    const page = pageData.bills ?? [];
    allBills.push(...page);
    if (page.length < limit) break;
    offset += page.length;
  }

  const bills = allBills.slice(0, maxBills);
  logger.info(
    `Fetched ${bills.length} bills${lastScrape?.lastUpdated ? " (incremental)" : " (full)"}`,
  );

  // Retries are drained after the feed, not before: fresh legislation is what
  // the app is for, and a queue that has built up should not push this week's
  // bills behind last month's problem cases. Capped for the same reason.
  const retryBudget = Math.max(10, Math.floor(maxBills / 4));
  const retries = await dueRetries(scraperKey, retryBudget);
  if (retries.length > 0) {
    const depth = await retryQueueDepth(scraperKey);
    logger.info(
      `Retry queue: ${depth} outstanding, ${retries.length} due this run`,
    );
  }

  if (bills.length === 0 && retries.length === 0) {
    logger.success("No new or updated bills since last scrape");
    return;
  }
  if (bills.length === 0) {
    logger.info("No new bills from the feed; working the retry queue only");
  }

  setExpectedTotal(bills.length + retries.length);

  const limit = getItemLimit();
  const newItemLimiter = createNewItemLimiter();

  /**
   * Run one bill and translate its result into a cursor decision.
   *
   * An item we could not finish is written to the retry queue and then reported
   * `ok`, because the queue — not the cursor — is now what remembers it. The
   * cursor keeps moving, and the item comes back on its own schedule instead of
   * blocking every bill behind it. The one case that still holds the cursor is
   * failing to *record* the retry: an unrecorded failure is a lost bill, and
   * re-offering the whole page next run is the cheap way to not lose it.
   */
  const runBill = async (
    item: ApiBillListItem,
  ): Promise<{ ok: boolean; sourceUpdatedAt?: Date }> => {
    const itemKey = `${item.type.toLowerCase()}/${item.number}`;
    const feedUpdatedAt = item.updateDate
      ? new Date(item.updateDate)
      : undefined;

    const queue = async (reason: string) => {
      try {
        await recordRetry(scraperKey, itemKey, reason);
        return { ok: true, sourceUpdatedAt: feedUpdatedAt };
      } catch (error) {
        logger.error(`Could not queue ${itemKey} for retry`, error);
        return { ok: false };
      }
    };

    try {
      const { outcome, sourceUpdatedAt } = await processBill(
        congress,
        item.type.toLowerCase(),
        item.number,
        chamber,
        newItemLimiter,
      );
      if (advancesCursor(outcome)) {
        await clearRetry(scraperKey, itemKey);
        return { ok: true, sourceUpdatedAt };
      }
      return queue(outcome.reason);
    } catch (error) {
      logger.error(`Error processing bill ${item.type}${item.number}`, error);
      return queue(error instanceof Error ? error.message : String(error));
    }
  };

  const outcomes = await Promise.all(
    bills.map((item) => limit(() => runBill(item))),
  );

  const { highWaterMark, held } = cursorHighWaterMark(outcomes);

  if (held > 0) {
    logger.warn(
      `${held} bill(s) could not even be queued; holding the cursor so the page is re-offered next run`,
    );
  }

  if (highWaterMark) {
    await db
      .insert(ScraperCursor)
      .values({ scraperKey, sourceUpdatedAt: highWaterMark })
      .onConflictDoUpdate({
        target: ScraperCursor.scraperKey,
        set: { sourceUpdatedAt: highWaterMark, updatedAt: new Date() },
      });
    logger.info(`Cursor advanced to ${highWaterMark.toISOString()}`);
  } else if (bills.length > 0) {
    logger.warn("Cursor not advanced — no bill was durably processed");
  }

  // Retries run after the cursor is written, and deliberately do not feed into
  // it: these bills sit *behind* the cursor by definition, so their timestamps
  // could only drag it backwards.
  if (retries.length > 0) {
    await Promise.all(
      retries.map(({ itemKey }) =>
        limit(async () => {
          const [billType, billNumber] = itemKey.split("/");
          if (!billType || !billNumber) {
            logger.error(`Malformed retry key "${itemKey}" — dropping it`);
            await clearRetry(scraperKey, itemKey);
            return;
          }
          try {
            const { outcome } = await processBill(
              congress,
              billType,
              billNumber,
              chamberForBillType(billType),
              newItemLimiter,
            );
            if (advancesCursor(outcome)) {
              await clearRetry(scraperKey, itemKey);
            } else {
              await recordRetry(scraperKey, itemKey, outcome.reason);
            }
          } catch (error) {
            logger.error(`Retry failed for ${itemKey}`, error);
            await recordRetry(
              scraperKey,
              itemKey,
              error instanceof Error ? error.message : String(error),
            );
          }
        }),
      ),
    );
    logger.info(
      `Retry queue: ${await retryQueueDepth(scraperKey)} still outstanding`,
    );
  }

  logger.success("Completed");
}

export const congress: Scraper = {
  ...congressConfig,
  scrape: (options) =>
    scrape({
      maxBills:
        (options?.maxItems ?? Number(process.env.CONGRESS_MAX_ITEMS)) || 100,
      bills: options?.targets,
      ...(options?.recent ? { recent: options.recent } : {}),
      ...(options?.congress ? { congress: options.congress } : {}),
    }),
};
