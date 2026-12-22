import { and, count, desc, eq, gte, inArray, lt, max, sql } from "@acme/db";
import { db } from "@acme/db/client";
import { CourtCase, CourtFeedEntry, CourtWatch } from "@acme/db/schema";

import type { FeedNoticeGroup } from "../court-scout/candidates.js";
import type { EntrySignificance } from "./federal-courts-entry-types.js";
import type { CourtFeedItem } from "./federal-courts-feed.js";
import {
  classifyEntryType,
  ENTRY_RETENTION_DAYS,
} from "./federal-courts-entry-types.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const INSERT_BATCH = 500;

export type CourtWatchRow = typeof CourtWatch.$inferSelect;

// Written out because the query builder drops table names inside a
// one-table subquery, which would compare each column with itself.
const unwatched = sql`not exists (
  select 1 from ${CourtWatch} watch
  where watch.court_code = ${CourtFeedEntry}.court_code
    and watch.case_number = ${CourtFeedEntry}.case_number
)`;

/**
 * Store the notices worth keeping. A notice already stored is left alone, so
 * the hourly overlap between feed reads, and a rerun after a crash, add
 * nothing. Returns how many notices were new.
 */
export async function storeFeedItems(items: CourtFeedItem[]): Promise<number> {
  const kept = new Map<string, CourtFeedItem>();
  for (const item of items) {
    const { significance } = classifyEntryType(item.entryType);
    if (ENTRY_RETENTION_DAYS[significance] === 0) continue;
    kept.set(`${item.guid}\n${item.entryType}`, item);
  }
  const rows = [...kept.values()];
  let stored = 0;
  for (let start = 0; start < rows.length; start += INSERT_BATCH) {
    const inserted = await db
      .insert(CourtFeedEntry)
      .values(rows.slice(start, start + INSERT_BATCH))
      .onConflictDoNothing()
      .returning({ guid: CourtFeedEntry.guid });
    stored += inserted.length;
  }
  return stored;
}

/**
 * Drop notices past their window. A watched case, active or closed, keeps all
 * of its notices: they are its timeline.
 */
export async function pruneFeedEntries(now = new Date()): Promise<number> {
  const stored = await db
    .selectDistinct({ entryType: CourtFeedEntry.entryType })
    .from(CourtFeedEntry);
  let pruned = 0;
  for (const significance of Object.keys(
    ENTRY_RETENTION_DAYS,
  ) as EntrySignificance[]) {
    const entryTypes = stored
      .map((row) => row.entryType)
      .filter((name) => classifyEntryType(name).significance === significance);
    if (!entryTypes.length) continue;
    const cutoff = new Date(
      now.valueOf() - ENTRY_RETENTION_DAYS[significance] * DAY_MS,
    );
    const deleted = await db
      .delete(CourtFeedEntry)
      .where(
        and(
          inArray(CourtFeedEntry.entryType, entryTypes),
          lt(CourtFeedEntry.publishedAt, cutoff),
          unwatched,
        ),
      )
      .returning({ guid: CourtFeedEntry.guid });
    pruned += deleted.length;
  }
  return pruned;
}

export async function storedFeedItems(
  courtCode: string,
  caseNumber: string,
): Promise<CourtFeedItem[]> {
  return db
    .select({
      guid: CourtFeedEntry.guid,
      entryType: CourtFeedEntry.entryType,
      courtCode: CourtFeedEntry.courtCode,
      caseNumber: CourtFeedEntry.caseNumber,
      caption: CourtFeedEntry.caption,
      documentUrl: CourtFeedEntry.documentUrl,
      docketUrl: CourtFeedEntry.docketUrl,
      defendant: CourtFeedEntry.defendant,
      publishedAt: CourtFeedEntry.publishedAt,
    })
    .from(CourtFeedEntry)
    .where(
      and(
        eq(CourtFeedEntry.courtCode, courtCode),
        eq(CourtFeedEntry.caseNumber, caseNumber),
      ),
    );
}

/** What a watched case's `court_case` row currently holds, if it exists. */
export async function storedWatchedCase(
  court: string,
  caseNumber: string,
): Promise<{ fullText: string | null; timeline: unknown } | null> {
  const [row] = await db
    .select({ fullText: CourtCase.fullText, timeline: CourtCase.timeline })
    .from(CourtCase)
    .where(
      and(eq(CourtCase.court, court), eq(CourtCase.caseNumber, caseNumber)),
    )
    .limit(1);
  return row ?? null;
}

export async function listWatches(
  status?: CourtWatchRow["status"],
): Promise<CourtWatchRow[]> {
  return db
    .select()
    .from(CourtWatch)
    .where(status ? eq(CourtWatch.status, status) : undefined)
    .orderBy(desc(CourtWatch.updatedAt), CourtWatch.caseNumber);
}

/** Watching a case again reopens it and takes the new reason and owner. */
export async function addWatch(
  watch: Pick<
    CourtWatchRow,
    "courtCode" | "caseNumber" | "caption" | "reason" | "addedBy"
  >,
): Promise<void> {
  await db
    .insert(CourtWatch)
    .values(watch)
    .onConflictDoUpdate({
      target: [CourtWatch.courtCode, CourtWatch.caseNumber],
      set: {
        caption: watch.caption,
        reason: watch.reason,
        addedBy: watch.addedBy,
        status: "active",
        updatedAt: new Date(),
      },
    });
}

/** Returns false when no such case is watched. */
export async function closeWatch(
  courtCode: string,
  caseNumber: string,
): Promise<boolean> {
  const closed = await db
    .update(CourtWatch)
    .set({ status: "closed", updatedAt: new Date() })
    .where(
      and(
        eq(CourtWatch.courtCode, courtCode),
        eq(CourtWatch.caseNumber, caseNumber),
      ),
    )
    .returning({ caseNumber: CourtWatch.caseNumber });
  return closed.length > 0;
}

/** The newest caption the feed has shown for a case. */
export async function latestCaption(
  courtCode: string,
  caseNumber: string,
): Promise<string | undefined> {
  const [row] = await db
    .select({ caption: CourtFeedEntry.caption })
    .from(CourtFeedEntry)
    .where(
      and(
        eq(CourtFeedEntry.courtCode, courtCode),
        eq(CourtFeedEntry.caseNumber, caseNumber),
      ),
    )
    .orderBy(desc(CourtFeedEntry.publishedAt))
    .limit(1);
  return row?.caption;
}

/** Where a watch nobody typed in comes from. */
type AutomaticWatchSource = Exclude<CourtWatchRow["addedBy"], "manual">;
const AUTOMATIC_SOURCES = [
  "scout",
  "news",
] as const satisfies readonly AutomaticWatchSource[];

/**
 * Notices stored since `since`, one row per case and event name. Without
 * `includeWatched`, only for cases nobody watches, active or closed.
 */
export async function noticeGroupsSince(
  since: Date,
  options: { includeWatched: boolean },
): Promise<FeedNoticeGroup[]> {
  const rows = await db
    .select({
      courtCode: CourtFeedEntry.courtCode,
      caseNumber: CourtFeedEntry.caseNumber,
      caption: max(CourtFeedEntry.caption),
      entryType: CourtFeedEntry.entryType,
      count: count(),
      latestAt: max(CourtFeedEntry.publishedAt),
    })
    .from(CourtFeedEntry)
    .where(
      and(
        gte(CourtFeedEntry.publishedAt, since),
        options.includeWatched ? undefined : unwatched,
      ),
    )
    .groupBy(
      CourtFeedEntry.courtCode,
      CourtFeedEntry.caseNumber,
      CourtFeedEntry.entryType,
    );
  return rows.flatMap(({ caption, latestAt, ...row }) =>
    caption && latestAt ? [{ ...row, caption, latestAt }] : [],
  );
}

/**
 * Watch a case unless it already has a watch, active or closed. A closed watch
 * is somebody's decision, so unlike `addWatch` this never reopens one.
 */
export async function addAutomaticWatch(
  watch: Pick<
    CourtWatchRow,
    "courtCode" | "caseNumber" | "caption" | "reason"
  > & { addedBy: AutomaticWatchSource },
  executor: Pick<typeof db, "insert"> = db,
): Promise<boolean> {
  const added = await executor
    .insert(CourtWatch)
    .values({
      ...watch,
      scoutAddedAt: watch.addedBy === "scout" ? new Date() : null,
    })
    .onConflictDoNothing()
    .returning({ caseNumber: CourtWatch.caseNumber });
  return added.length > 0;
}

export async function scoutWatchesAddedSince(since: Date): Promise<number> {
  const [row] = await db
    .select({ added: count() })
    .from(CourtWatch)
    .where(gte(CourtWatch.scoutAddedAt, since));
  return row?.added ?? 0;
}

export async function newsWatchesAddedSince(since: Date): Promise<number> {
  const [row] = await db
    .select({ added: count() })
    .from(CourtWatch)
    .where(
      and(eq(CourtWatch.addedBy, "news"), gte(CourtWatch.createdAt, since)),
    );
  return row?.added ?? 0;
}

/**
 * Active watches no person added, with the date of their newest stored notice,
 * if any.
 */
export async function activeAutomaticWatches(): Promise<
  (CourtWatchRow & { lastNoticeAt: Date | null })[]
> {
  const automatic = and(
    inArray(CourtWatch.addedBy, AUTOMATIC_SOURCES),
    eq(CourtWatch.status, "active"),
  );
  const watches = await db.select().from(CourtWatch).where(automatic);
  const newest = await db
    .select({
      courtCode: CourtFeedEntry.courtCode,
      caseNumber: CourtFeedEntry.caseNumber,
      latestAt: max(CourtFeedEntry.publishedAt),
    })
    .from(CourtFeedEntry)
    .innerJoin(
      CourtWatch,
      and(
        eq(CourtWatch.courtCode, CourtFeedEntry.courtCode),
        eq(CourtWatch.caseNumber, CourtFeedEntry.caseNumber),
        automatic,
      ),
    )
    .groupBy(CourtFeedEntry.courtCode, CourtFeedEntry.caseNumber);
  const latest = new Map(
    newest.map((row) => [`${row.courtCode}\n${row.caseNumber}`, row.latestAt]),
  );
  return watches.map((watch) => ({
    ...watch,
    lastNoticeAt: latest.get(`${watch.courtCode}\n${watch.caseNumber}`) ?? null,
  }));
}
