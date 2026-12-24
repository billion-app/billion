import type { SQL, SQLWrapper } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import {
  check,
  customType,
  index,
  pgTable,
  primaryKey,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

import type {
  BillBriefRecord,
  BillionLens,
  CandidateBrief,
  CandidateRaceManifest,
  CandidateResearchCollectionDocument,
  CourtBriefRecord,
  CourtSourceKind,
  CourtTimelineEntry,
  FlagProblem,
  Framework,
  MindPart,
  PostFlag,
  PostKind,
  ProfileStat,
  QuotedWords,
  Resolution,
  ReviewCheck,
  Side,
  Skill,
  SourceQuote,
} from "@acme/validators";
import { COURT_SOURCE_KIND_NAMES, CourtTimelineSchema } from "@acme/validators";

import { user } from "./auth-schema";

// Custom bytea type for binary data storage
const bytea = customType<{ data: Buffer; notNull: false; default: false }>({
  dataType() {
    return "bytea";
  },
  toDriver(value: Buffer): Buffer {
    return value;
  },
  fromDriver(value: unknown): Buffer {
    return value as Buffer;
  },
});

// Custom tsvector type for generated full-text search columns
const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

/**
 * SQL counterpart to the scraper's presidential-title normalization.
 *
 * Keep the lookup and its expression index on the exact same syntax tree so
 * PostgreSQL can use the index when matching titles across publishers.
 */
export function normalizeGovernmentContentTitleSql(
  title: SQLWrapper,
): SQL<string> {
  return sql<string>`lower(regexp_replace(${title}, '[^a-zA-Z0-9]', '', 'g'))`;
}

export const Post = pgTable("post", (t) => ({
  id: t.uuid().notNull().primaryKey().defaultRandom(),
  title: t.varchar({ length: 256 }).notNull(),
  content: t.text().notNull(),
  createdAt: t.timestamp().defaultNow().notNull(),
  updatedAt: t
    .timestamp({ mode: "date", withTimezone: true })
    .$onUpdateFn(() => sql`now()`),
}));

export const CreatePostSchema = createInsertSchema(Post, {
  title: z.string().max(256),
  content: z.string().max(256),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

/**
 * Per-scraper incremental cursor.
 *
 * Deliberately its own table rather than a max() over scraped rows. The cursor
 * must mean "how far the sequential feed walk has got", and row data cannot
 * express that: a targeted `--bill` backfill of a recent bill would push a
 * derived max() forward and strand every older bill behind it — the same class
 * of silent skip this table exists to prevent. Only the feed walk writes here.
 */
export const ScraperCursor = pgTable("scraper_cursor", (t) => ({
  // e.g. "congress:119:house" — chamber and congress each walk independently.
  scraperKey: t.varchar({ length: 100 }).notNull().primaryKey(),
  // The source's own timestamp (congress.gov `updateDate`) of the newest item
  // we have durably persisted, never our own write clock.
  sourceUpdatedAt: t.timestamp({ withTimezone: true }).notNull(),
  updatedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
}));

/**
 * Items the feed walk could not finish, to be retried later.
 *
 * A single monotonic cursor forces a false choice: advance past an item we
 * failed to finish (and never see it again) or hold the cursor on it (and stall
 * the whole walk behind one bad item). This table is the third option — the
 * cursor advances, and the item goes to the back of a queue with a growing
 * backoff. Each run drains what is due before walking the feed.
 *
 * A row here means "we know about this item and have not finished it". Rows are
 * deleted the moment the item lands, so a non-empty table is a live to-do list
 * and its depth is the health signal to watch.
 */
export const ScraperRetry = pgTable(
  "scraper_retry",
  (t) => ({
    // Matches ScraperCursor.scraperKey, e.g. "congress:119".
    scraperKey: t.varchar("scraper_key", { length: 100 }).notNull(),
    // Scraper-specific identity, opaque to this table. congress.ts uses
    // "{billType}/{billNumber}" (e.g. "hr/7008") — enough to re-fetch it.
    itemKey: t.varchar("item_key", { length: 100 }).notNull(),
    attempts: t.integer().notNull().default(1),
    lastReason: t.text("last_reason"),
    // When the item becomes eligible again. Backoff grows with `attempts` so a
    // permanently broken item costs a run one attempt a day, not one per run.
    nextAttemptAt: t
      .timestamp("next_attempt_at", { withTimezone: true })
      .notNull(),
    firstFailedAt: t
      .timestamp("first_failed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => ({
    pk: primaryKey({ columns: [table.scraperKey, table.itemKey] }),
    dueIndex: index("scraper_retry_due_idx").on(
      table.scraperKey,
      table.nextAttemptAt,
    ),
  }),
);

// Bills table for congressional legislation
export const Bill = pgTable(
  "bill",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    billNumber: t.varchar({ length: 100 }).notNull(), // e.g., "H.R. 1234"
    title: t.text().notNull(),
    description: t.text(),
    // A generated plain-language headline that lists lead with. It describes
    // the source as it stood at `headlineContentHash`; when `contentHash` has
    // moved on, readers get the description instead until it is regenerated.
    headline: t.text(),
    headlineContentHash: t.varchar({ length: 64 }),
    sponsor: t.varchar({ length: 256 }),
    // Full latest-action text from the source, not a short label. Sized as
    // varchar(100) for the original "Introduced"/"Passed House" labels, it
    // silently rejected every congress.gov bill whose action text ran longer —
    // the INSERT failed outright, so the bill was simply absent. Left as text:
    // it is not in the search vector, so there is no ceiling to respect, and a
    // length here only has to disagree with a caller's slice() once to start
    // dropping records again.
    status: t.text(),
    introducedDate: t.timestamp(),
    // Date of the newest legislative action on the bill — the canonical answer
    // to "when did something actually happen here", and the sort key behind
    // every "recent" listing.
    //
    // Deliberately not `sourceUpdatedAt`: congress.gov bumps its `updateDate`
    // for metadata refreshes, so 44 bills shared one timestamp and S. 2017 read
    // as updated 2026-08-07 when its last real action was 2025-06-10. Sorting
    // on that put a wall of year-old bills at the top of Browse. Nor
    // `createdAt`, which is our INSERT clock and ranks our ingestion history.
    lastActionAt: t.timestamp(),
    congress: t.integer(), // e.g., 118 for 118th Congress
    chamber: t.varchar({ length: 50 }), // "House" or "Senate"
    summary: t.text(),
    // The complete rendering of the version `textVersionId` points at. Derived:
    // the scraper's `writeBillText` is its only writer for sectioned bills.
    fullText: t.text(),
    // The text version the bill currently reads from. Null for a bill stored
    // before sections existed, until it is re-fetched.
    textVersionId: t.uuid().references((): AnyPgColumn => BillTextVersion.id, {
      onDelete: "set null",
    }),
    aiGeneratedArticle: t.text(), // AI-generated accessible article version
    thumbnailUrl: t.text(), // URL of the thumbnail image
    actions: t
      .jsonb()
      .$type<
        {
          date: string;
          text: string;
          type?: string;
          actionCode?: string;
          source?: "floor-log";
        }[]
      >()
      .default([]),
    url: t.text().notNull(),
    sourceWebsite: t.varchar({ length: 50 }).notNull(), // "congress.gov"
    // The source's own last-modified time (congress.gov `updateDate`), as
    // distinct from `updatedAt`, which is when *we* last wrote the row. The
    // scraper's incremental cursor is max() of this column: comparing our
    // write clock against the source's clock silently skipped every bill a
    // run fetched but did not persist.
    sourceUpdatedAt: t.timestamp({ withTimezone: true }),
    contentHash: t.varchar({ length: 64 }).notNull().default(""), // SHA-256 hash for version tracking
    versions: t
      .jsonb()
      .$type<{ hash: string; updatedAt: string; changes: string }[]>()
      .default([]), // Version history
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
    // Weighted full-text search vector: bill number + title (A), sponsor +
    // summary/description (B), full text (C). Backs the `content.search`
    // procedure alongside the trigram index below for loose code matching.
    //
    // The summary and full-text terms read the first 250,000 characters only,
    // because a tsvector must stay under 1 MB of lexemes and positions and an
    // omnibus bill runs to several megabytes of text.
    // This is a recall window for search. Nothing shown to a reader is cut by it.
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      (): SQL => sql`(
        setweight(to_tsvector('english', coalesce(bill_number, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(sponsor, '')), 'B') ||
        setweight(to_tsvector('english', left(coalesce(summary, '') || ' ' || coalesce(description, ''), 250000)), 'B') ||
        setweight(to_tsvector('english', left(coalesce(full_text, ''), 250000)), 'C')
      )`,
    ),
  }),
  (table) => ({
    descriptionMaxLength: check(
      "bill_description_max_100_chars",
      sql`${table.description} is null or char_length(${table.description}) <= 100`,
    ),
    headlineMaxLength: check(
      "bill_headline_max_80_chars",
      sql`${table.headline} is null or char_length(${table.headline}) <= 80`,
    ),
    uniqueBillNumberSource: unique().on(table.billNumber, table.sourceWebsite),
    searchVectorIdx: index("bill_search_vector_idx").using(
      "gin",
      table.searchVector,
    ),
    billNumberTrgmIdx: index("bill_number_trgm_idx").using(
      "gin",
      table.billNumber.op("gin_trgm_ops"),
    ),
  }),
);

export const CreateBillSchema = createInsertSchema(Bill).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  // Generated by enrichment for a specific source hash, never by a scraper.
  headline: true,
  headlineContentHash: true,
});

export type BillTextContainerKind =
  | "division"
  | "title"
  | "subtitle"
  | "part"
  | "subpart"
  | "chapter"
  | "subchapter";

export interface BillTextContainerRef {
  kind: BillTextContainerKind;
  enum: string | null;
  heading: string | null;
}

/** Offset of a structural label inside a section's text, e.g. "(b)(2)(A)". */
export interface BillTextAnchor {
  offset: number;
  label: string;
}

/**
 * One official text of a bill, as published at one stage ("ih", "eh", "enr").
 * A bill keeps a row per version code it has been fetched at; `Bill.textVersionId`
 * names the current one.
 */
export const BillTextVersion = pgTable(
  "bill_text_version",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    billId: t
      .uuid()
      .notNull()
      .references(() => Bill.id, { onDelete: "cascade" }),
    // Version code from the document URL; "stored" for state text.
    code: t.varchar({ length: 16 }).notNull(),
    label: t.text().notNull(),
    versionDate: t.date(),
    url: t.text().notNull(),
    structure: t.varchar({ length: 8 }).$type<"xml" | "flat">().notNull(),
    // sha256 over the ordered (section key, section text hash) pairs.
    textHash: t.varchar({ length: 64 }).notNull(),
    sectionCount: t.integer().notNull(),
    charCount: t.integer().notNull(),
    fetchedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => ({
    uniqueBillCode: unique().on(table.billId, table.code),
  }),
);

/**
 * The sections of one text version. Together, in `ordinal` order, they hold
 * every character of the bill body.
 */
export const BillTextSection = pgTable(
  "bill_text_section",
  (t) => ({
    versionId: t
      .uuid()
      .notNull()
      .references(() => BillTextVersion.id, { onDelete: "cascade" }),
    ordinal: t.integer().notNull(),
    // Path-derived, e.g. "div-a/title-ii/subtitle-b/sec-219".
    key: t.text().notNull(),
    kind: t
      .varchar({ length: 16 })
      .$type<"section" | "block" | "preamble" | "toc">()
      .notNull(),
    path: t.jsonb().$type<BillTextContainerRef[]>().notNull(),
    enum: t.text(),
    heading: t.text(),
    // Human-readable position, e.g. "Div. A, Sec. 219".
    locator: t.text().notNull(),
    text: t.text().notNull(),
    textHash: t.varchar({ length: 64 }).notNull(),
    anchors: t.jsonb().$type<BillTextAnchor[]>().notNull(),
  }),
  (table) => ({
    pk: primaryKey({ columns: [table.versionId, table.ordinal] }),
    uniqueVersionKey: unique().on(table.versionId, table.key),
  }),
);

export type FloorRecordText =
  | { found: true; pointer: string }
  | { found: false };

export const FloorPassage = pgTable(
  "floor_passage",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    chamber: t.varchar({ length: 10 }).$type<"House" | "Senate">().notNull(),
    congress: t.integer().notNull(),
    billType: t.varchar({ length: 12 }).notNull(),
    billNumber: t.integer().notNull(),
    legislativeDay: t.date().notNull(),
    result: t.varchar({ length: 8 }).$type<"passed" | "failed">().notNull(),
    actionText: t.text().notNull(),
    actionDate: t.date().notNull(),
    sourceUrl: t.text().notNull(),
    firstSeenAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    recordText: t.jsonb().$type<FloorRecordText>(),
    recordSearchedAt: t.timestamp({ withTimezone: true }),
    billId: t.uuid().references(() => Bill.id, { onDelete: "set null" }),
    checks: t.integer().notNull().default(0),
    nextCheckAt: t.timestamp({ withTimezone: true }).defaultNow(),
    lastOutcome: t.text(),
    handedOffAt: t.timestamp({ withTimezone: true }),
  }),
  (table) => ({
    eventKey: unique("floor_passage_event_key").on(
      table.chamber,
      table.congress,
      table.billType,
      table.billNumber,
      table.legislativeDay,
      table.result,
    ),
    dueIdx: index("floor_passage_due_idx").on(
      table.handedOffAt,
      table.nextCheckAt,
    ),
    billIdx: index("floor_passage_bill_idx").on(table.billId),
    measureIdx: index("floor_passage_measure_idx").on(
      table.congress,
      table.billType,
      table.billNumber,
    ),
  }),
);

/**
 * Model output keyed by a hash of its input. No foreign key: a row is valid for
 * any bill whose text hashes the same, so a renumbered or re-versioned section
 * reuses it.
 */
export const BillAnalysisCache = pgTable("bill_analysis_cache", (t) => ({
  key: t.varchar({ length: 64 }).notNull().primaryKey(),
  kind: t.varchar({ length: 8 }).$type<"note" | "digest">().notNull(),
  output: t.jsonb().notNull(),
  modelVersion: t.text().notNull(),
  createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
}));

/**
 * Cached editorial ranking signals for a bill.
 *
 * Popularity is deliberately absent: it comes from real save counts at query
 * time. These scores cover the two judgments that need interpretation of the
 * bill and its researched context. `contentHash` makes the cache stale as soon
 * as the underlying bill changes.
 */
export const BillInterest = pgTable(
  "bill_interest",
  (t) => ({
    billId: t
      .uuid("bill_id")
      .notNull()
      .primaryKey()
      .references(() => Bill.id, { onDelete: "cascade" }),
    contentHash: t.varchar("content_hash", { length: 64 }).notNull(),
    interestScore: t.integer("interest_score").notNull(),
    controversyScore: t.integer("controversy_score").notNull(),
    attentionScore: t.integer("attention_score").notNull(),
    reason: t.text().notNull(),
    modelVersion: t.varchar("model_version", { length: 100 }).notNull(),
    generatedAt: t
      .timestamp("generated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: t
      .timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdateFn(() => sql`now()`)
      .notNull(),
  }),
  (table) => ({
    interestRange: check(
      "bill_interest_interest_score_range",
      sql`${table.interestScore} between 0 and 100`,
    ),
    controversyRange: check(
      "bill_interest_controversy_score_range",
      sql`${table.controversyScore} between 0 and 100`,
    ),
    attentionRange: check(
      "bill_interest_attention_score_range",
      sql`${table.attentionScore} between 0 and 100`,
    ),
    interestScoreIdx: index("bill_interest_interest_score_idx").on(
      table.interestScore,
    ),
    controversyScoreIdx: index("bill_interest_controversy_score_idx").on(
      table.controversyScore,
    ),
    attentionScoreIdx: index("bill_interest_attention_score_idx").on(
      table.attentionScore,
    ),
  }),
);

/**
 * Editorial overrides for the automatically ranked Featured Bills row.
 *
 * A live row pins a bill ahead of automatic candidates. An inactive or expired
 * row suppresses that bill from automatic selection until the row is removed,
 * which gives editors one small interface for pins, ordering, and exclusions.
 */
export const FeaturedBill = pgTable(
  "featured_bill",
  (t) => ({
    billId: t
      .uuid("bill_id")
      .notNull()
      .primaryKey()
      .references(() => Bill.id, { onDelete: "cascade" }),
    displayOrder: t.integer("display_order").notNull().default(0),
    active: t.boolean("active").notNull().default(true),
    startsAt: t.timestamp("starts_at", { withTimezone: true }),
    endsAt: t.timestamp("ends_at", { withTimezone: true }),
    rationale: t.text("rationale"),
    curatedBy: t.varchar("curated_by", { length: 200 }),
    createdAt: t
      .timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: t
      .timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdateFn(() => sql`now()`)
      .notNull(),
  }),
  (table) => ({
    activeOrderIdx: index("featured_bill_active_order_idx").on(
      table.active,
      table.displayOrder,
    ),
  }),
);

// Government Content table (executive orders, memoranda, proclamations, news articles, briefings, etc.)
export const GovernmentContent = pgTable(
  "government_content",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    title: t.text().notNull(),
    type: t.varchar({ length: 50 }).notNull(), // "Executive Order", "Memorandum", "Proclamation", "News Article", "Fact Sheet", "Briefing", etc.
    publishedDate: t.timestamp().notNull(),
    description: t.text(),
    fullText: t.text(),
    aiGeneratedArticle: t.text(), // AI-generated accessible article version
    thumbnailUrl: t.text(), // URL of the thumbnail image
    url: t.text().notNull().unique(), // Unique constraint for upsert by URL
    source: t.varchar({ length: 100 }).notNull().default("whitehouse.gov"), // Source website
    // White House RSS is the fast publication source. The Federal Register
    // follows later with the durable citation, so keep both links on one row.
    federalRegisterUrl: t.text().unique(),
    federalRegisterDocumentNumber: t.varchar({ length: 50 }).unique(),
    federalRegisterPublishedDate: t.timestamp(),
    contentHash: t.varchar({ length: 64 }).notNull().default(""), // SHA-256 hash for version tracking
    versions: t
      .jsonb()
      .$type<{ hash: string; updatedAt: string; changes: string }[]>()
      .default([]), // Version history
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
    // Weighted full-text search vector: title (A), description (B), full text (C).
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      (): SQL => sql`(
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(description, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(full_text, '')), 'C')
      )`,
    ),
  }),
  (table) => ({
    sourceNormalizedTitleIdx: index(
      "government_content_source_normalized_title_idx",
    ).on(table.source, normalizeGovernmentContentTitleSql(table.title)),
    searchVectorIdx: index("government_content_search_vector_idx").using(
      "gin",
      table.searchVector,
    ),
  }),
);

export const CreateGovernmentContentSchema = createInsertSchema(
  GovernmentContent,
).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Legacy export for backward compatibility
export const PresidentialAction = GovernmentContent;
export const CreatePresidentialActionSchema = CreateGovernmentContentSchema;

// Court Cases table
export const CourtCase = pgTable(
  "court_case",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    caseNumber: t.varchar({ length: 100 }).notNull(),
    title: t.text().notNull(),
    court: t.varchar({ length: 256 }).notNull(), // e.g., "Supreme Court", "9th Circuit"
    filedDate: t.timestamp(),
    description: t.text(),
    status: t.varchar({ length: 100 }), // e.g., "Pending", "Decided"
    fullText: t.text(),
    aiGeneratedArticle: t.text(), // AI-generated accessible article version
    thumbnailUrl: t.text(), // URL of the thumbnail image
    url: t.text().notNull(),
    // What `fullText` is. Only a court's own document can be explained; a
    // docket feed's filing notices are shown as a timeline with no AI brief.
    sourceKind: t
      .varchar({ length: 20 })
      .$type<CourtSourceKind>()
      .notNull()
      .default("document"),
    // A docket-feed case's steps, newest first. Stored beside `fullText`
    // because the registry that words them lives in the scraper.
    timeline: t.jsonb().$type<CourtTimelineEntry[]>(),
    contentHash: t.varchar({ length: 64 }).notNull().default(""), // SHA-256 hash for version tracking
    versions: t
      .jsonb()
      .$type<{ hash: string; updatedAt: string; changes: string }[]>()
      .default([]), // Version history
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
    // Weighted full-text search vector: case number + title (A), description (B), full text (C).
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      (): SQL => sql`(
        setweight(to_tsvector('english', coalesce(case_number, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(description, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(full_text, '')), 'C')
      )`,
    ),
  }),
  (table) => ({
    // Docket numbers only identify a case within a court: "1:25-cr-00499"
    // recurs across all 94 federal districts.
    uniqueCaseNumber: unique().on(table.caseNumber, table.court),
    searchVectorIdx: index("court_case_search_vector_idx").using(
      "gin",
      table.searchVector,
    ),
    caseNumberTrgmIdx: index("court_case_number_trgm_idx").using(
      "gin",
      table.caseNumber.op("gin_trgm_ops"),
    ),
  }),
);

export const CreateCourtCaseSchema = createInsertSchema(CourtCase, {
  sourceKind: z.enum(COURT_SOURCE_KIND_NAMES).optional(),
  timeline: CourtTimelineSchema.nullish(),
}).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

/**
 * One item from a federal court's RSS feed: a notice that something was filed.
 *
 * A docket entry (`guid`) can carry several event types, and the feed lists it
 * once for each, so the type is part of the identity. The document behind a
 * notice needs a PACER login and is never fetched.
 */
export const CourtFeedEntry = pgTable(
  "court_feed_entry",
  (t) => ({
    guid: t.text().notNull(),
    entryType: t.text().notNull(),
    // Registry code, e.g. "dcd"; see federal-courts-registry.ts.
    courtCode: t.varchar({ length: 10 }).notNull(),
    caseNumber: t.varchar({ length: 100 }).notNull(),
    caption: t.text().notNull(),
    documentUrl: t.text(),
    docketUrl: t.text().notNull(),
    // A criminal defendant's number under the shared docket number; one above
    // 1 means the case charges several people.
    defendant: t.smallint(),
    publishedAt: t.timestamp({ withTimezone: true }).notNull(),
    fetchedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => ({
    pk: primaryKey({ columns: [table.guid, table.entryType] }),
    caseIdx: index("court_feed_entry_case_idx").on(
      table.courtCode,
      table.caseNumber,
      table.publishedAt,
    ),
    publishedIdx: index("court_feed_entry_published_idx").on(table.publishedAt),
  }),
);

/**
 * The in-progress federal cases Billion follows. A watched case is shown as a
 * `court_case` whose timeline is rebuilt from its `court_feed_entry` rows.
 */
export const CourtWatch = pgTable(
  "court_watch",
  (t) => ({
    courtCode: t.varchar({ length: 10 }).notNull(),
    caseNumber: t.varchar({ length: 100 }).notNull(),
    caption: t.text().notNull(),
    // Why this case matters to readers, in the words of whoever added it.
    reason: t.text().notNull(),
    // "news" watches come from a matched `court_news_lead`, which holds the
    // articles that are the reason.
    addedBy: t
      .varchar({ length: 20 })
      .$type<"scout" | "manual" | "news">()
      .notNull(),
    // When the scout created the watch. Kept when a person re-adds it and
    // takes it over, so the scout's daily allowance stays used.
    scoutAddedAt: t.timestamp({ withTimezone: true }),
    // A closed watch keeps its case and entries; it only stops being refreshed.
    status: t
      .varchar({ length: 20 })
      .$type<"active" | "closed">()
      .notNull()
      .default("active"),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => ({
    pk: primaryKey({ columns: [table.courtCode, table.caseNumber] }),
  }),
);

export interface CourtNewsLeadParty {
  side: "challenger" | "defendant";
  /** The party in the headline's own words. */
  name: string;
  /** Spellings a court caption might use for it. */
  captionNames: string[];
  /** A federal department, agency or official. */
  federal: boolean;
}

export interface CourtNewsArticle {
  url: string;
  headline: string;
  outlet: string;
}

/**
 * A news story about a federal lawsuit, waiting for the case to show up in a
 * court feed. A headline names the parties and never the docket number; the
 * feed carries the number the next time the case has a filing.
 *
 * A lead is `unmatched` until it is `matched` to a case or is `expired`; the
 * check constraint keeps the matched columns in step with the status.
 */
export const CourtNewsLead = pgTable(
  "court_news_lead",
  (t) => ({
    // The first article seen for the story.
    url: t.text().primaryKey(),
    headline: t.text().notNull(),
    outlet: t.text().notNull(),
    publishedAt: t.timestamp({ withTimezone: true }).notNull(),
    // Other outlets that ran a near-identical headline.
    alsoReportedBy: t.jsonb().$type<CourtNewsArticle[]>().notNull().default([]),
    parties: t.jsonb().$type<CourtNewsLeadParty[]>().notNull(),
    // One plain sentence; becomes the watch's reason.
    topic: t.text().notNull(),
    modelVersion: t.varchar({ length: 100 }).notNull(),
    status: t
      .varchar({ length: 20 })
      .$type<"unmatched" | "matched" | "expired">()
      .notNull()
      .default("unmatched"),
    // Names of cases a model has already said are not this story, as the
    // matcher compares them ("garcia v. noem"). A case with one of these
    // names is never picked, however late it files.
    declinedCases: t.jsonb().$type<string[]>().notNull().default([]),
    expiresAt: t.timestamp({ withTimezone: true }).notNull(),
    matchedCourtCode: t.varchar({ length: 10 }),
    matchedCaseNumber: t.varchar({ length: 100 }),
    matchedAt: t.timestamp({ withTimezone: true }),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => ({
    matchedHasCase: check(
      "court_news_lead_matched_has_case",
      sql`(${table.status} = 'matched') = (${table.matchedCourtCode} is not null)
        and (${table.status} = 'matched') = (${table.matchedCaseNumber} is not null)
        and (${table.status} = 'matched') = (${table.matchedAt} is not null)`,
    ),
    statusIdx: index("court_news_lead_status_idx").on(
      table.status,
      table.expiresAt,
    ),
    matchedCaseIdx: index("court_news_lead_matched_case_idx").on(
      table.matchedCourtCode,
      table.matchedCaseNumber,
    ),
  }),
);

// Elections table — persists scraped election data from Google Civic, VOTE411, etc.
export const ElectionRecord = pgTable(
  "election",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    externalId: t.varchar({ length: 100 }),
    name: t.text().notNull(),
    date: t.varchar({ length: 20 }).notNull(),
    electionType: t.varchar({ length: 20 }).notNull(),
    ocdDivisionId: t.text(),
    source: t.varchar({ length: 50 }).notNull(),
    deadlines: t
      .jsonb()
      .$type<{ date: string; description: string; type: string }[]>()
      .default([]),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => ({
    uniqueElection: unique().on(table.externalId, table.source),
  }),
);

// Role descriptions — reusable across elections, keyed by (role, level)
export const RoleDescriptionRecord = pgTable(
  "role_description",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    role: t.varchar({ length: 50 }).notNull(),
    level: t.varchar({ length: 50 }),
    description: t.text().notNull(),
    source: t.varchar({ length: 20 }).notNull().default("seed"),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => ({
    uniqueRoleLevel: unique().on(table.role, table.level),
  }),
);

// Contests / races within an election
export const ContestRecord = pgTable(
  "contest",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    electionId: t.uuid().notNull(),
    office: t.text(),
    districtName: t.text(),
    districtScope: t.varchar({ length: 50 }),
    numberElected: t.integer().default(1),
    // Referendum fields (for ballot measures)
    referendumTitle: t.text(),
    referendumSubtitle: t.text(),
    referendumText: t.text(),
    referendumProStatement: t.text(),
    referendumConStatement: t.text(),
    referendumUrl: t.text(),
    type: t.varchar({ length: 20 }).notNull(), // "candidate" | "referendum"
    roleDescription: t.text(),
    summary: t.text(),
    // True when `summary` was AI-generated rather than from an official source.
    summaryIsAiGenerated: t.boolean().default(false),
    // Official fiscal impact analysis (LAO / county registrar).
    fiscalImpact: t.text(),
    // Per-field source attribution from the cross-validation engine.
    citations: t
      .jsonb()
      .$type<
        {
          field: string;
          sourceName: string;
          sourceUrl?: string;
          tier: string;
          official: boolean;
        }[]
      >()
      .default([]),
    source: t.varchar({ length: 50 }).notNull(),
    createdAt: t.timestamp().defaultNow().notNull(),
  }),
  (table) => ({
    electionIdx: index("contest_election_id_idx").on(table.electionId),
  }),
);

// Candidates within a contest
export const CandidateRecord = pgTable(
  "candidate",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    contestId: t.uuid().notNull(),
    name: t.text().notNull(),
    party: t.varchar({ length: 100 }),
    candidateUrl: t.text(),
    photoUrl: t.text(),
    email: t.text(),
    phone: t.varchar({ length: 50 }),
    incumbent: t.boolean().default(false),
    biography: t.text(),
    createdAt: t.timestamp().defaultNow().notNull(),
  }),
  (table) => ({
    contestIdx: index("candidate_contest_id_idx").on(table.contestId),
  }),
);

// Polling locations / drop boxes / early vote sites
export const PollingLocationRecord = pgTable(
  "polling_location",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    electionId: t.uuid(),
    name: t.text(),
    addressLine1: t.text().notNull(),
    addressLine2: t.text(),
    city: t.text().notNull(),
    state: t.varchar({ length: 2 }).notNull(),
    zip: t.varchar({ length: 10 }).notNull(),
    hours: t.text(),
    latitude: t.doublePrecision(),
    longitude: t.doublePrecision(),
    locationType: t.varchar({ length: 20 }).notNull(), // "polling_place" | "early_vote" | "drop_box"
    voterServices: t.jsonb().$type<string[]>().default([]),
    startDate: t.varchar({ length: 20 }),
    endDate: t.varchar({ length: 20 }),
    source: t.varchar({ length: 50 }).notNull(),
    createdAt: t.timestamp().defaultNow().notNull(),
  }),
  (table) => ({
    electionIdx: index("polling_location_election_id_idx").on(table.electionId),
  }),
);

// Saved/bookmarked articles per user
export const SavedArticle = pgTable(
  "saved_article",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    userId: t.text().notNull(),
    contentId: t.uuid().notNull(),
    contentType: t.varchar({ length: 20 }).notNull(), // "bill" | "government_content" | "court_case"
    createdAt: t.timestamp().defaultNow().notNull(),
  }),
  (table) => ({
    uniqueSave: unique().on(table.userId, table.contentId),
    userIdx: index("saved_article_user_id_idx").on(table.userId),
  }),
);

// User preferences for content interests (topics + content types)
export const UserPreference = pgTable(
  "user_preference",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    userId: t.text().notNull(),
    topics: t.jsonb().$type<string[]>().default([]).notNull(),
    contentTypes: t.jsonb().$type<string[]>().default([]).notNull(),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => ({
    uniqueUser: unique().on(table.userId),
  }),
);

// Blocked content (sources and topics hidden from feed)
export const BlockedContent = pgTable(
  "blocked_content",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    userId: t.text().notNull(),
    name: t.text().notNull(),
    type: t.varchar({ length: 20 }).notNull(), // "source" | "topic"
    createdAt: t.timestamp().defaultNow().notNull(),
  }),
  (table) => ({
    uniqueBlock: unique().on(table.userId, table.name, table.type),
    userIdIndex: index("blocked_content_user_id_idx").on(table.userId),
  }),
);

// User privacy/app settings
export const UserSettings = pgTable(
  "user_settings",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    userId: t.text().notNull(),
    location: t.boolean().notNull().default(true),
    personalize: t.boolean().notNull().default(true),
    analytics: t.boolean().notNull().default(false),
    crash: t.boolean().notNull().default(true),
    offline: t.boolean().notNull().default(true),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => ({
    uniqueUser: unique().on(table.userId),
  }),
);

/**
 * A phone that can receive lock-screen alerts. Identity is the Expo push
 * token, not an account — saving and following already work without sign-in.
 */
export const PushDevice = pgTable(
  "push_device",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    expoPushToken: t.text("expo_push_token").notNull(),
    platform: t.varchar({ length: 20 }).notNull(),
    timezone: t
      .varchar({ length: 64 })
      .notNull()
      .default("America/Los_Angeles"),
    userId: t.text("user_id"),
    breaking: t.boolean().notNull().default(true),
    following: t.boolean().notNull().default(true),
    executiveOrdersSubscribedAt: t.timestamp("executive_orders_subscribed_at", {
      withTimezone: true,
    }),
    newBillsSubscribedAt: t.timestamp("new_bills_subscribed_at", {
      withTimezone: true,
    }),
    brief: t.boolean().notNull().default(false),
    recap: t.boolean().notNull().default(false),
    quietHours: t.boolean("quiet_hours").notNull().default(true),
    quietStartMin: t
      .integer("quiet_start_min")
      .notNull()
      .default(22 * 60),
    quietEndMin: t
      .integer("quiet_end_min")
      .notNull()
      .default(7 * 60),
    lastSeenAt: t
      .timestamp("last_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    disabledAt: t.timestamp("disabled_at", { withTimezone: true }),
    createdAt: t
      .timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: t
      .timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdateFn(() => sql`now()`)
      .notNull(),
  }),
  (table) => ({
    tokenUnique: unique().on(table.expoPushToken),
    userIdx: index("push_device_user_id_idx").on(table.userId),
  }),
);

export interface LocalDecisionFollowOccurrence {
  id: string;
  startsAt: string;
  cancelled: boolean;
  outcome: {
    action: string | null;
    passed: string | null;
    tally: string | null;
  } | null;
}

/** Content this device asked us to watch. Saving on the phone is the follow. */
export const DeviceFollow = pgTable(
  "device_follow",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    deviceId: t
      .uuid("device_id")
      .notNull()
      .references(() => PushDevice.id, { onDelete: "cascade" }),
    contentId: t.uuid("content_id").notNull(),
    contentType: t.varchar("content_type", { length: 20 }).notNull(),
    localDecisionState: t
      .jsonb("local_decision_state")
      .$type<LocalDecisionFollowOccurrence[]>(),
    lastNotifiedActionAt: t.timestamp("last_notified_action_at", {
      withTimezone: true,
    }),
    createdAt: t
      .timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  }),
  (table) => ({
    uniqueFollow: unique().on(table.deviceId, table.contentId),
    contentIdx: index("device_follow_content_id_idx").on(table.contentId),
    deviceIdx: index("device_follow_device_id_idx").on(table.deviceId),
  }),
);

/**
 * Alerts waiting to send, and the record of what we sent.
 * `sentAt` null means still queued; quiet hours set `notBefore`.
 */
export const NotificationOutbox = pgTable(
  "notification_outbox",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    deviceId: t
      .uuid("device_id")
      .notNull()
      .references(() => PushDevice.id, { onDelete: "cascade" }),
    kind: t.varchar({ length: 20 }).notNull(),
    title: t.text().notNull(),
    body: t.text().notNull(),
    href: t.text().notNull(),
    contentId: t.uuid("content_id"),
    notBefore: t
      .timestamp("not_before", { withTimezone: true })
      .defaultNow()
      .notNull(),
    sentAt: t.timestamp("sent_at", { withTimezone: true }),
    ticket: t.text(),
    receiptCheckedAt: t.timestamp("receipt_checked_at", { withTimezone: true }),
    error: t.text(),
    createdAt: t
      .timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  }),
  (table) => ({
    dueIdx: index("notification_outbox_due_idx").on(
      table.sentAt,
      table.notBefore,
    ),
    deviceIdx: index("notification_outbox_device_id_idx").on(table.deviceId),
    newBillUnique: uniqueIndex("notification_outbox_new_bill_unique")
      .on(table.deviceId, table.contentId)
      .where(sql`${table.kind} = 'new_bill'`),
    executiveUnique: uniqueIndex("notification_outbox_executive_unique")
      .on(table.deviceId, table.contentId)
      .where(sql`${table.kind} = 'executive'`),
  }),
);

// Local-government decision pipeline. These tables deliberately model the
// product domain rather than Legistar's wire format so another municipal
// records adapter can populate the same read model later.

export const LocalJurisdiction = pgTable("local_jurisdiction", (t) => ({
  key: t.varchar({ length: 50 }).notNull().primaryKey(),
  name: t.varchar({ length: 256 }).notNull(),
  state: t.varchar({ length: 2 }).notNull(),
  governmentLevel: t.varchar({ length: 30 }).notNull(),
  timezone: t.varchar({ length: 64 }).notNull(),
  sourceType: t.varchar({ length: 30 }).notNull(),
  sourceClient: t.varchar({ length: 100 }).notNull(),
  sourceBaseUrl: t.text().notNull(),
  publicPortalUrl: t.text(),
  active: t.boolean().notNull().default(true),
  createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: t
    .timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdateFn(() => sql`now()`)
    .notNull(),
}));

export const LocalBody = pgTable(
  "local_body",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    jurisdictionKey: t
      .varchar({ length: 50 })
      .notNull()
      .references(() => LocalJurisdiction.key, { onDelete: "cascade" }),
    sourceBodyId: t.integer().notNull(),
    sourceGuid: t.varchar({ length: 100 }),
    name: t.text().notNull(),
    typeName: t.varchar({ length: 100 }),
    active: t.boolean().notNull().default(true),
    included: t.boolean().notNull().default(false),
    relevanceTier: t.integer().notNull().default(3),
    numberOfMembers: t.integer(),
    description: t.text(),
    contactName: t.varchar({ length: 256 }),
    contactEmail: t.varchar({ length: 256 }),
    contactPhone: t.varchar({ length: 50 }),
    sourceUpdatedAt: t.timestamp({ withTimezone: true }),
    lastSeenAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    sourcePayload: t.jsonb().$type<Record<string, unknown>>(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: t
      .timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdateFn(() => sql`now()`)
      .notNull(),
  }),
  (table) => ({
    uniqueSourceBody: unique().on(table.jurisdictionKey, table.sourceBodyId),
    jurisdictionIncludedIdx: index("local_body_jurisdiction_included_idx").on(
      table.jurisdictionKey,
      table.included,
      table.relevanceTier,
    ),
  }),
);

export const LocalDecision = pgTable(
  "local_decision",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    jurisdictionKey: t
      .varchar({ length: 50 })
      .notNull()
      .references(() => LocalJurisdiction.key, { onDelete: "cascade" }),
    primaryBodyId: t
      .uuid()
      .references(() => LocalBody.id, { onDelete: "set null" }),
    sourceMatterId: t.integer().notNull(),
    sourceGuid: t.varchar({ length: 100 }),
    fileNumber: t.varchar({ length: 100 }),
    title: t.text().notNull(),
    name: t.text(),
    typeName: t.varchar({ length: 100 }),
    statusName: t.varchar({ length: 100 }),
    topic: t.varchar({ length: 80 }),
    scopeKind: t.varchar({ length: 30 }).notNull().default("unknown"),
    districtNumbers: t.integer().array(),
    geographicText: t.text(),
    introDate: t.timestamp({ withTimezone: true }),
    agendaDate: t.timestamp({ withTimezone: true }),
    passedDate: t.timestamp({ withTimezone: true }),
    enactmentDate: t.timestamp({ withTimezone: true }),
    enactmentNumber: t.varchar({ length: 100 }),
    requester: t.text(),
    notes: t.text(),
    brief: t.jsonb().$type<unknown>(),
    sourceUrl: t.text(),
    sourceUpdatedAt: t.timestamp({ withTimezone: true }).notNull(),
    lastSeenAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    sourceDeletedAt: t.timestamp({ withTimezone: true }),
    sourcePayload: t.jsonb().$type<Record<string, unknown>>(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: t
      .timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdateFn(() => sql`now()`)
      .notNull(),
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      (): SQL => sql`(
        setweight(to_tsvector('english', coalesce(file_number, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(type_name, '') || ' ' || coalesce(topic, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(requester, '') || ' ' || coalesce(notes, '') || ' ' || coalesce(geographic_text, '')), 'C')
      )`,
    ),
  }),
  (table) => ({
    uniqueSourceMatter: unique().on(
      table.jurisdictionKey,
      table.sourceMatterId,
    ),
    primaryBodyIdx: index("local_decision_primary_body_idx").on(
      table.primaryBodyId,
    ),
    activeUpdatedIdx: index("local_decision_active_updated_idx")
      .on(table.jurisdictionKey, table.sourceUpdatedAt)
      .where(sql`${table.sourceDeletedAt} is null`),
    searchVectorIdx: index("local_decision_search_vector_idx").using(
      "gin",
      table.searchVector,
    ),
  }),
);

export const LocalMeeting = pgTable(
  "local_meeting",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    jurisdictionKey: t
      .varchar({ length: 50 })
      .notNull()
      .references(() => LocalJurisdiction.key, { onDelete: "cascade" }),
    bodyId: t
      .uuid()
      .notNull()
      .references(() => LocalBody.id, { onDelete: "cascade" }),
    sourceEventId: t.integer().notNull(),
    sourceGuid: t.varchar({ length: 100 }),
    startsAt: t.timestamp({ withTimezone: true }).notNull(),
    localDate: t.varchar({ length: 10 }).notNull(),
    timeLabel: t.text(),
    location: t.text(),
    agendaUrl: t.text(),
    minutesUrl: t.text(),
    videoUrl: t.text(),
    sourceUrl: t.text(),
    agendaStatusName: t.varchar({ length: 100 }),
    minutesStatusName: t.varchar({ length: 100 }),
    comment: t.text(),
    cancelled: t.boolean().notNull().default(false),
    sourceUpdatedAt: t.timestamp({ withTimezone: true }).notNull(),
    lastSeenAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    sourceDeletedAt: t.timestamp({ withTimezone: true }),
    sourcePayload: t.jsonb().$type<Record<string, unknown>>(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: t
      .timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdateFn(() => sql`now()`)
      .notNull(),
  }),
  (table) => ({
    uniqueSourceEvent: unique().on(table.jurisdictionKey, table.sourceEventId),
    bodyStartsAtIdx: index("local_meeting_body_starts_at_idx").on(
      table.bodyId,
      table.startsAt,
    ),
    activeStartsAtIdx: index("local_meeting_active_starts_at_idx")
      .on(table.jurisdictionKey, table.startsAt)
      .where(sql`${table.sourceDeletedAt} is null`),
  }),
);

export const LocalMeetingItem = pgTable(
  "local_meeting_item",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    meetingId: t
      .uuid()
      .notNull()
      .references(() => LocalMeeting.id, { onDelete: "cascade" }),
    decisionId: t
      .uuid()
      .references(() => LocalDecision.id, { onDelete: "set null" }),
    sourceEventItemId: t.integer().notNull(),
    sourceGuid: t.varchar({ length: 100 }),
    agendaSequence: t.integer(),
    minutesSequence: t.integer(),
    agendaNumber: t.varchar({ length: 50 }),
    title: t.text(),
    actionName: t.varchar({ length: 256 }),
    actionText: t.text(),
    passedFlagName: t.varchar({ length: 50 }),
    tally: t.varchar({ length: 50 }),
    moverName: t.varchar({ length: 256 }),
    seconderName: t.varchar({ length: 256 }),
    consent: t.boolean().notNull().default(false),
    rollCall: t.boolean().notNull().default(false),
    agendaNote: t.text(),
    minutesNote: t.text(),
    videoIndex: t.integer(),
    sourceUpdatedAt: t.timestamp({ withTimezone: true }).notNull(),
    lastSeenAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    sourceDeletedAt: t.timestamp({ withTimezone: true }),
    sourcePayload: t.jsonb().$type<Record<string, unknown>>(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: t
      .timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdateFn(() => sql`now()`)
      .notNull(),
  }),
  (table) => ({
    uniqueSourceItem: unique().on(table.meetingId, table.sourceEventItemId),
    meetingSequenceIdx: index("local_meeting_item_sequence_idx").on(
      table.meetingId,
      table.agendaSequence,
    ),
    decisionIdx: index("local_meeting_item_decision_idx").on(table.decisionId),
  }),
);

export const LocalDecisionDocument = pgTable(
  "local_decision_document",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    jurisdictionKey: t
      .varchar({ length: 50 })
      .notNull()
      .references(() => LocalJurisdiction.key, { onDelete: "cascade" }),
    decisionId: t
      .uuid()
      .notNull()
      .references(() => LocalDecision.id, { onDelete: "cascade" }),
    sourceAttachmentId: t.integer().notNull(),
    sourceGuid: t.varchar({ length: 100 }),
    name: t.text().notNull(),
    description: t.text(),
    url: t.text().notNull(),
    fileName: t.text(),
    category: t.varchar({ length: 50 }).notNull(),
    sortOrder: t.integer(),
    isSupportingDocument: t.boolean().notNull().default(false),
    isPublicComment: t.boolean().notNull().default(false),
    processingPolicy: t.varchar({ length: 30 }).notNull(),
    extractionStatus: t.varchar({ length: 30 }).notNull().default("pending"),
    extractedText: t.text(),
    extractedPages: t.jsonb().$type<string[]>(),
    extractionMethod: t.varchar({ length: 30 }),
    extractionQuality: t.real(),
    pageCount: t.integer(),
    byteSize: t.integer(),
    mimeType: t.varchar({ length: 100 }),
    contentHash: t.varchar({ length: 64 }),
    sourceUpdatedAt: t.timestamp({ withTimezone: true }),
    lastSeenAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    sourceDeletedAt: t.timestamp({ withTimezone: true }),
    sourcePayload: t.jsonb().$type<Record<string, unknown>>(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: t
      .timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdateFn(() => sql`now()`)
      .notNull(),
  }),
  (table) => ({
    uniqueSourceAttachment: unique().on(
      table.jurisdictionKey,
      table.sourceAttachmentId,
    ),
    decisionCategoryIdx: index("local_document_decision_category_idx").on(
      table.decisionId,
      table.category,
    ),
    extractionQueueIdx: index("local_document_extraction_queue_idx")
      .on(table.extractionStatus)
      .where(sql`${table.sourceDeletedAt} is null`),
  }),
);

export const LocalDecisionHistory = pgTable(
  "local_decision_history",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    decisionId: t
      .uuid()
      .notNull()
      .references(() => LocalDecision.id, { onDelete: "cascade" }),
    sourceHistoryId: t.integer().notNull(),
    sourceEventId: t.integer(),
    sourceEventItemId: t.integer(),
    bodyName: t.varchar({ length: 256 }),
    actionName: t.varchar({ length: 256 }),
    actionText: t.text(),
    actionDate: t.timestamp({ withTimezone: true }),
    agendaNumber: t.varchar({ length: 50 }),
    sourcePayload: t.jsonb().$type<Record<string, unknown>>(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: t
      .timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdateFn(() => sql`now()`)
      .notNull(),
  }),
  (table) => ({
    uniqueSourceHistory: unique().on(table.decisionId, table.sourceHistoryId),
    decisionActionDateIdx: index("local_history_decision_action_date_idx").on(
      table.decisionId,
      table.actionDate,
    ),
  }),
);

export const LocalDecisionVote = pgTable(
  "local_decision_vote",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    meetingItemId: t
      .uuid()
      .notNull()
      .references(() => LocalMeetingItem.id, { onDelete: "cascade" }),
    sourceVoteId: t.integer().notNull(),
    sourcePersonId: t.integer().notNull(),
    personName: t.varchar({ length: 256 }).notNull(),
    valueName: t.varchar({ length: 50 }).notNull(),
    sortOrder: t.integer(),
    sourceUpdatedAt: t.timestamp({ withTimezone: true }).notNull(),
    sourcePayload: t.jsonb().$type<Record<string, unknown>>(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: t
      .timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdateFn(() => sql`now()`)
      .notNull(),
  }),
  (table) => ({
    uniqueSourceVote: unique().on(table.meetingItemId, table.sourceVoteId),
    meetingItemIdx: index("local_vote_meeting_item_idx").on(
      table.meetingItemId,
    ),
    personIdx: index("local_vote_source_person_idx").on(table.sourcePersonId),
  }),
);

export const LocalIngestionRun = pgTable(
  "local_ingestion_run",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    jurisdictionKey: t
      .varchar({ length: 50 })
      .notNull()
      .references(() => LocalJurisdiction.key, { onDelete: "cascade" }),
    status: t.varchar({ length: 20 }).notNull(),
    windowStart: t.timestamp({ withTimezone: true }).notNull(),
    windowEnd: t.timestamp({ withTimezone: true }).notNull(),
    startedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    completedAt: t.timestamp({ withTimezone: true }),
    counts: t.jsonb().$type<Record<string, number>>().notNull().default({}),
    error: t.text(),
  }),
  (table) => ({
    jurisdictionStartedIdx: index(
      "local_ingestion_jurisdiction_started_idx",
    ).on(table.jurisdictionKey, table.startedAt),
  }),
);

// Google Civic API response cache
export const CivicApiCache = pgTable(
  "civic_api_cache",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    addressHash: t.varchar({ length: 64 }).notNull(),
    endpoint: t.varchar({ length: 50 }).notNull(),
    params: t.text().notNull().default("{}"),
    responseData: t.jsonb().notNull(),
    fetchedAt: t.timestamp().defaultNow().notNull(),
    expiresAt: t.timestamp().notNull(),
    createdAt: t.timestamp().defaultNow().notNull(),
  }),
  (table) => ({
    uniqueCacheKey: unique().on(
      table.addressHash,
      table.endpoint,
      table.params,
    ),
    expiresAtIdx: index("civic_cache_expires_idx").on(table.expiresAt),
  }),
);

// Dual-lens perspectives cache — one row per content item
export const ContentLens = pgTable(
  "content_lens",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    contentType: t.varchar({ length: 20 }).notNull(), // "bill" | "government_content" | "court_case"
    contentId: t.uuid().notNull(),
    contentHash: t.varchar({ length: 64 }).notNull(),
    lensData: t
      .jsonb()
      .$type<{
        framing?: "proponent_opponent" | "left_right";
        left: {
          stance: string;
          points: {
            text: string;
            example?: string | { fact: string; relevance: string };
            sourceIds: number[];
          }[];
        };
        right: {
          stance: string;
          points: {
            text: string;
            example?: string | { fact: string; relevance: string };
            sourceIds: number[];
          }[];
        };
        sources: { id: number; title: string; url: string }[];
        generatedAt: string;
        modelVersion: string;
      }>()
      .notNull(),
    modelVersion: t.varchar({ length: 50 }).notNull(),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => ({
    uniqueContentLens: unique().on(table.contentType, table.contentId),
    contentIdIndex: index("content_lens_content_id_idx").on(table.contentId),
  }),
);

/**
 * Machine translations of Billion-authored reader text, one row per content
 * item and language. `sourceHash` covers the English input, so a regenerated
 * brief or explainer makes the row stale instead of serving an old reading.
 * Source text (quotes, original documents) is never stored here.
 */
export const ContentTranslation = pgTable(
  "content_translation",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    contentType: t.varchar({ length: 20 }).notNull(), // "bill" | "government_content" | "court_case"
    contentId: t.uuid().notNull(),
    language: t.varchar({ length: 16 }).notNull(), // "es" | "zh"
    sourceHash: t.varchar({ length: 64 }).notNull(),
    payload: t.jsonb().notNull(),
    modelVersion: t.varchar({ length: 80 }).notNull(),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => ({
    uniqueContentTranslation: unique().on(table.contentId, table.language),
  }),
).enableRLS();

/** Durable reader requests, processed privately on big-mac. No public policies. */
export const ContentTranslationRequest = pgTable(
  "content_translation_request",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    contentType: t.varchar({ length: 20 }).notNull(),
    contentId: t.uuid().notNull(),
    language: t.varchar({ length: 16 }).notNull(),
    sourceHash: t.varchar({ length: 64 }).notNull(),
    segments: t.jsonb().$type<{ key: string; text: string }[]>().notNull(),
    requestedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    availableAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    attempts: t.integer().default(0).notNull(),
    claimId: t.uuid(),
  }),
  (table) => ({
    uniqueContentTranslationRequest: unique().on(
      table.contentId,
      table.language,
    ),
    translationRequestAvailable: index().on(table.availableAt),
  }),
).enableRLS();

/**
 * Generated header artwork. Only the immutable Supabase Storage path and its
 * checksum live in Postgres. The image bytes never consume database space.
 */
export const ContentImage = pgTable(
  "content_image",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    contentType: t.varchar("content_type", { length: 20 }).notNull(),
    contentId: t.uuid("content_id").notNull(),
    contentHash: t.varchar("content_hash", { length: 64 }).notNull(),
    storagePath: t.text("storage_path").notNull(),
    imageHash: t.varchar("image_hash", { length: 64 }).notNull(),
    prompt: t.text().notNull(),
    width: t.integer().notNull(),
    height: t.integer().notNull(),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => ({
    uniqueContentImage: unique().on(table.contentType, table.contentId),
    contentIdIndex: index("content_image_content_id_idx").on(table.contentId),
  }),
);

/**
 * Durable moderation state for generated header artwork. A review row is only
 * written for the new review pipeline; older ContentImage rows intentionally
 * remain unreviewed until their content is regenerated.
 */
export const ContentImageReview = pgTable(
  "content_image_review",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    contentType: t.varchar("content_type", { length: 20 }).notNull(),
    contentId: t.uuid("content_id").notNull(),
    contentHash: t.varchar("content_hash", { length: 64 }).notNull(),
    styleVersion: t.varchar("style_version", { length: 100 }).notNull(),
    status: t.varchar({ length: 20 }).notNull(),
    description: t.text(),
    rejectionReasons: t
      .jsonb("rejection_reasons")
      .$type<string[]>()
      .notNull()
      .default([]),
    feedback: t.text(),
    modelVersion: t.varchar("model_version", { length: 100 }).notNull(),
    attempts: t.integer().notNull().default(0),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => ({
    uniqueContentImageReview: unique().on(table.contentType, table.contentId),
    contentIdIndex: index("content_image_review_content_id_idx").on(
      table.contentId,
    ),
  }),
);

/**
 * Structured article briefs — one row per content item, cached the same way as
 * ContentLens (regenerated when `contentHash` moves). Kept out of the content
 * tables so a brief can be regenerated, versioned, or dropped without touching
 * scraped source rows, and so the three content types can adopt it one at a
 * time. Bills and courts currently have separate validated brief schemas.
 */
export const ContentBrief = pgTable(
  "content_brief",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    contentType: t.varchar({ length: 20 }).notNull(), // "bill" | "government_content" | "court_case"
    contentId: t.uuid().notNull(),
    contentHash: t.varchar({ length: 64 }).notNull(),
    brief: t.jsonb().$type<BillBriefRecord | CourtBriefRecord>().notNull(),
    modelVersion: t.varchar({ length: 50 }).notNull(),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => ({
    uniqueContentBrief: unique().on(table.contentType, table.contentId),
    contentIdIndex: index("content_brief_content_id_idx").on(table.contentId),
  }),
);

/**
 * Generated artwork for one change inside a brief's "What would change" list.
 *
 * A row is written for every change that has been *considered*, not only those
 * that got a picture: `imageData` is null when the planner judged that no
 * photograph would help the reader. Recording that decision is the point —
 * otherwise every run would re-ask the model about the same abstract
 * procedural change forever.
 *
 * `changeHash` covers the change's own text rather than the brief's
 * `contentHash`. A regenerated brief usually rewrites some changes and leaves
 * others alone, so hashing per change keeps the untouched artwork instead of
 * discarding a whole bill's images because one sentence moved. It also detects
 * the case a positional key cannot: a regenerated brief may emit a *different
 * number* of changes, so index 3 can quietly become a different subject.
 */
export const BriefChangeImage = pgTable(
  "brief_change_image",
  (t) => ({
    id: t.uuid().notNull().primaryKey().defaultRandom(),
    contentBriefId: t
      .uuid()
      .notNull()
      .references(() => ContentBrief.id, { onDelete: "cascade" }),
    changeIndex: t.integer().notNull(),
    /** sha256 of the change's kind/title/before/after. */
    changeHash: t.varchar({ length: 64 }).notNull(),
    /** Null means "deliberately no image", not "not yet generated". */
    imageData: bytea("image_data"),
    imageMimeType: t.varchar("image_mime_type", { length: 50 }),
    imageWidth: t.integer("image_width"),
    imageHeight: t.integer("image_height"),
    /** The prompt used, kept so a bad batch can be explained and regenerated. */
    prompt: t.text(),
    createdAt: t.timestamp().defaultNow().notNull(),
    updatedAt: t
      .timestamp({ mode: "date", withTimezone: true })
      .$onUpdateFn(() => sql`now()`),
  }),
  (table) => ({
    uniqueBriefChange: unique().on(table.contentBriefId, table.changeIndex),
    briefIdIndex: index("brief_change_image_brief_id_idx").on(
      table.contentBriefId,
    ),
  }),
);

export * from "./auth-schema";

/** Append-only editorial revisions; identity does not depend on normalized ballots. */
export const CandidateBriefRevision = pgTable(
  "candidate_brief_revision",
  (t) => ({
    id: t.uuid().primaryKey(),
    identityKey: t.text().notNull(),
    revisionDigest: t.text().notNull().unique(),
    document: t.jsonb().$type<CandidateBrief>().notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
).enableRLS();
/** Append-only review/withdrawal audit events. No public mutation procedure. */
export const CandidateBriefReviewEvent = pgTable(
  "candidate_brief_review_event",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    revisionId: t
      .uuid()
      .notNull()
      .references(() => CandidateBriefRevision.id),
    actorId: t.text().notNull(),
    action: t.text().notNull(),
    policyVersion: t.text().notNull(),
    reason: t.text().notNull(),
    attestation: t.jsonb().$type<unknown>(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
).enableRLS();

/** A bounded, source-checked race snapshot. Revocation removes the whole race. */
export const CandidateRaceRelease = pgTable("candidate_race_release", (t) => ({
  id: t.uuid().primaryKey(),
  document: t.jsonb().$type<CandidateRaceManifest>().notNull(),
  revokedReason: t.text(),
  createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
})).enableRLS();

/** Complete source snapshots and draft revisions. Access is restricted to editors. */
export const CandidateResearchCollection = pgTable(
  "candidate_research_collection",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    pilotKey: t.text().notNull(),
    sourceDigest: t.text().notNull(),
    document: t.jsonb().$type<CandidateResearchCollectionDocument>().notNull(),
    checkedAt: t.timestamp({ withTimezone: true }).notNull(),
    failure: t.text(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    index("candidate_research_collection_pilot_idx").on(
      table.pilotKey,
      table.createdAt,
    ),
  ],
).enableRLS();

/** Provisioned by a trusted operator; users cannot grant themselves access. */
export const CandidateResearchEditor = pgTable(
  "candidate_research_editor",
  (t) => ({
    userId: t.text().primaryKey(),
    canPublish: t.boolean().default(false).notNull(),
    grantedBy: t.text().notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
).enableRLS();

/** Explicit human policy decisions. An empty table leaves publication closed. */
export const CandidateResearchPolicy = pgTable(
  "candidate_research_policy",
  (t) => ({
    version: t.text().primaryKey(),
    approvedBy: t.text().notNull(),
    statement: t.text().notNull(),
    automation: t.jsonb().$type<unknown>(),
    revokedAt: t.timestamp({ withTimezone: true }),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
).enableRLS();

/** Retrieved source material, never generated explanation. Server-only research library. */
export const ResearchDocument = pgTable(
  "research_document",
  (t) => ({
    id: t.text().primaryKey(),
    url: t.text().notNull(),
    title: t.text().notNull(),
    body: t.text().notNull(),
    sourceHash: t.text().notNull(),
    fetchedAt: t.timestamp({ withTimezone: true }).notNull(),
    expiresAt: t.timestamp({ withTimezone: true }).notNull(),
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      sql`to_tsvector('english', coalesce(title, '') || ' ' || coalesce(body, ''))`,
    ),
  }),
  (table) => [
    index("research_document_search_idx").using("gin", table.searchVector),
    index("research_document_url_idx").on(table.url),
  ],
).enableRLS();

/** Versioned discovery results and shared research notes; original text stays above. */
export const ResearchCache = pgTable("research_cache", (t) => ({
  key: t.text().primaryKey(),
  value: t.jsonb().notNull().$type<unknown>(),
  expiresAt: t.timestamp({ withTimezone: true }).notNull(),
})).enableRLS();

export const CaliforniaRoster = pgTable(
  "california_roster",
  (t) => ({
    id: t.text().primaryKey(),
    electionDate: t.text().notNull(),
    document: t.jsonb().$type<unknown>().notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    index("california_roster_election_idx").on(
      table.electionDate,
      table.createdAt,
    ),
  ],
).enableRLS();

export const CaliforniaRaceWork = pgTable(
  "california_race_work",
  (t) => ({
    key: t.text().primaryKey(),
    snapshotId: t
      .text()
      .notNull()
      .references(() => CaliforniaRoster.id),
    raceKey: t.text().notNull(),
    rosterDigest: t.text().notNull(),
    policyVersion: t.text().notNull(),
    researchVersion: t.text().notNull(),
    owner: t.text(),
    generation: t.integer().notNull().default(0),
    reviewEpoch: t.integer().notNull().default(0),
    status: t.text().notNull().default("pending"),
    leaseUntil: t.timestamp({ withTimezone: true }),
    checkpoint: t.jsonb().$type<unknown>(),
    updatedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    index("california_work_snapshot_idx").on(table.snapshotId, table.status),
  ],
).enableRLS();

export const CaliforniaResearchArtifact = pgTable(
  "california_research_artifact",
  (t) => ({
    key: t.text().primaryKey(),
    kind: t.text().notNull(),
    raceKey: t.text().notNull(),
    candidateId: t.text(),
    document: t.jsonb().$type<unknown>().notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
).enableRLS();

/* The Trillion debate. A debate is one disputed question; its posts are
 * arguments and responses that quote the exact words they answer.
 * Karma is never stored: it is derived from mind changes, reviews and
 * answered obligations, so its rules can change without a backfill. */

/** One question people argue: a measure's disputed question, a framework's own debate, or whether a bill is a good idea. */
export const Debate = pgTable(
  "debate",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    kind: t.text().$type<"measure" | "framework" | "bill">().notNull(),
    question: t.text().notNull(),
    electionDate: t.text(),
    measureNumber: t.text(),
    /** The disputed-question node in the measure's Trillion graph. */
    cruxId: t.text(),
    framework: t.text().$type<Framework>(),
    billId: t.uuid().references(() => Bill.id, { onDelete: "cascade" }),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    uniqueIndex("debate_crux_unique").on(
      table.electionDate,
      table.measureNumber,
      table.cruxId,
    ),
    uniqueIndex("debate_framework_unique").on(table.framework),
    uniqueIndex("debate_bill_unique").on(table.billId),
    check(
      "debate_anchor",
      sql`(${table.kind} = 'measure' and ${table.cruxId} is not null and ${table.framework} is null and ${table.billId} is null) or (${table.kind} = 'framework' and ${table.framework} is not null and ${table.cruxId} is null and ${table.billId} is null) or (${table.kind} = 'bill' and ${table.billId} is not null and ${table.cruxId} is null and ${table.framework} is null)`,
    ),
  ],
).enableRLS();

/** An official source shown as the argument it publishes, never as an account. */
export interface DebateOfficialAuthor {
  /** "Prop 40 opponents" */
  name: string;
  /** "official voter guide" */
  via: string;
  url: string;
}

export const DebatePost = pgTable(
  "debate_post",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    debateId: t
      .uuid()
      .notNull()
      .references(() => Debate.id, { onDelete: "cascade" }),
    kind: t.text().$type<PostKind>().notNull(),
    /**
     * Null for official arguments, which carry `official` instead, and for a
     * deleted account's post that others had answered: that post keeps its
     * place in the thread with its words erased and `removedAt` set.
     */
    authorId: t.text().references(() => user.id, { onDelete: "set null" }),
    official: t.jsonb().$type<DebateOfficialAuthor>(),
    /** The graph node an official argument came from; makes seeding idempotent. */
    officialNodeId: t.text(),
    /**
     * Set on Billion's post for one side of a bill: the side of the bill's
     * `content_lens` row it shows. Its words are read from that row on every
     * read, in the reader's language, so `body` stays empty.
     */
    billionLens: t.text().$type<BillionLens>(),
    parentId: t
      .uuid()
      .references((): AnyPgColumn => DebatePost.id, { onDelete: "cascade" }),
    /** The step of the parent argument this answers, when it answers one. */
    stepId: t
      .uuid()
      .references((): AnyPgColumn => DebateStep.id, { onDelete: "set null" }),
    quote: t.jsonb().$type<QuotedWords>(),
    body: t.text().notNull(),
    side: t.text().$type<Side>(),
    source: t.jsonb().$type<SourceQuote>(),
    framework: t.text().$type<Framework>(),
    flags: t.jsonb().$type<PostFlag[]>().default([]).notNull(),
    /** How the parent's author answered this request, once they have. */
    resolution: t.text().$type<Resolution>(),
    /** Whether the parent's author had passed the check when they conceded. */
    concededChecked: t.boolean().default(false).notNull(),
    resolvedAt: t.timestamp({ withTimezone: true }),
    removedAt: t.timestamp({ withTimezone: true }),
    /** Who removed it: its author, or a moderator acting on reports. */
    removedBy: t.text().$type<"author" | "moderator">(),
    /**
     * Set once enough people report it: the post reads as removed until a
     * moderator keeps it (clearing this) or removes it.
     */
    heldAt: t.timestamp({ withTimezone: true }),
    /** Times Billion tried to split this official argument into steps. */
    splitAttempts: t.integer().default(0).notNull(),
    /** The last try; a failed split is not tried again for a day. */
    splitAttemptedAt: t.timestamp({ withTimezone: true }),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    index("debate_post_debate_idx").on(table.debateId, table.createdAt),
    index("debate_post_parent_idx").on(table.parentId),
    index("debate_post_author_idx").on(table.authorId, table.createdAt),
    uniqueIndex("debate_post_official_unique").on(
      table.debateId,
      table.officialNodeId,
    ),
    uniqueIndex("debate_post_billion_unique").on(
      table.debateId,
      table.billionLens,
    ),
    check(
      "debate_post_shape",
      sql`(${table.kind} = 'argument') = (${table.parentId} is null) and num_nonnulls(${table.authorId}, ${table.official}, ${table.billionLens}) <= 1 and (${table.authorId} is not null or ${table.official} is not null or ${table.billionLens} is not null or ${table.removedAt} is not null) and (${table.billionLens} is null or ${table.kind} = 'argument')`,
    ),
  ],
).enableRLS();

/**
 * Billion's verdict on one exact draft, keyed by a hash of everything the
 * check read. Failed checks are never recorded.
 */
export const DebateDraftCheck = pgTable(
  "debate_draft_check",
  (t) => ({
    userId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    draftHash: t.text().notNull(),
    problems: t.jsonb().$type<FlagProblem[]>().default([]).notNull(),
    /** The step, numbered from 1, the draft seems to answer instead. */
    moveToStep: t.integer(),
    checkedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [primaryKey({ columns: [table.userId, table.draftHash] })],
).enableRLS();

/** One step of an argument: the author's words, Billion's split, or another debate used as a step. */
export const DebateStep = pgTable(
  "debate_step",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    postId: t
      .uuid()
      .notNull()
      .references((): AnyPgColumn => DebatePost.id, { onDelete: "cascade" }),
    position: t.integer().notNull(),
    text: t.text().notNull(),
    linkedDebateId: t.uuid().references(() => Debate.id),
    /** Why the linked debate applies here. */
    reason: t.text(),
    wordedBy: t.text().$type<"author" | "billion">().notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    uniqueIndex("debate_step_position_unique").on(table.postId, table.position),
  ],
).enableRLS();

export const DebateMindChange = pgTable(
  "debate_mind_change",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    userId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    postId: t
      .uuid()
      .notNull()
      .references(() => DebatePost.id, { onDelete: "cascade" }),
    parts: t.jsonb().$type<MindPart[]>().notNull(),
    note: t.text(),
    /** Whether the changer had passed the skills check when they said so. */
    changerChecked: t.boolean().notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    uniqueIndex("debate_mind_change_unique").on(table.userId, table.postId),
    index("debate_mind_change_post_idx").on(table.postId),
  ],
).enableRLS();

export const DebateReview = pgTable(
  "debate_review",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    reviewerId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    postId: t
      .uuid()
      .notNull()
      .references(() => DebatePost.id, { onDelete: "cascade" }),
    checks: t
      .jsonb()
      .$type<Partial<Record<ReviewCheck, boolean | null>>>()
      .notNull(),
    /** Ticks show publicly only from people who had challenged the post. */
    wasChallenger: t.boolean().notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    uniqueIndex("debate_review_unique").on(table.reviewerId, table.postId),
    index("debate_review_post_idx").on(table.postId),
  ],
).enableRLS();

export const DebateReport = pgTable(
  "debate_report",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    reporterId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    postId: t
      .uuid()
      .notNull()
      .references(() => DebatePost.id, { onDelete: "cascade" }),
    reason: t
      .text()
      .$type<"abuse" | "private_info" | "spam" | "other">()
      .notNull(),
    /** What the reporter wrote under "Another reason". */
    note: t.text(),
    /** When a moderator decided the post; open reports have none. */
    resolvedAt: t.timestamp({ withTimezone: true }),
    /** The moderator who decided. Kept as text so the record outlives them. */
    resolvedBy: t.text(),
    outcome: t.text().$type<"kept" | "removed">(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    uniqueIndex("debate_report_unique").on(table.reporterId, table.postId),
    index("debate_report_open_idx").on(table.resolvedAt, table.createdAt),
    index("debate_report_reporter_idx").on(table.reporterId, table.createdAt),
  ],
).enableRLS();

/** Provisioned by an operator from the command line; nobody grants themselves. */
export const DebateModerator = pgTable("debate_moderator", (t) => ({
  userId: t
    .text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  grantedBy: t.text().notNull(),
  createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
})).enableRLS();

/**
 * One person no longer seeing another's debate posts. Private: the blocked
 * person is never told, and nothing they read changes.
 */
export const DebateBlock = pgTable(
  "debate_block",
  (t) => ({
    blockerId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    blockedId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [primaryKey({ columns: [table.blockerId, table.blockedId] })],
).enableRLS();

/**
 * An account a moderator stopped from writing in the debate. It can still
 * read and delete itself. Lifting the suspension deletes the row.
 */
export const DebateSuspension = pgTable("debate_suspension", (t) => ({
  userId: t
    .text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /** The moderator or operator who suspended. Text so the record outlives them. */
  suspendedBy: t.text().notNull(),
  /** The removed post that led to it, when it came from the Reports screen. */
  postId: t.uuid().references(() => DebatePost.id, { onDelete: "set null" }),
  createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
})).enableRLS();

/** A person's debate identity: public-profile choices and when they passed the check. */
export const DebateProfile = pgTable("debate_profile", (t) => ({
  userId: t
    .text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  stats: t.jsonb().$type<Record<ProfileStat, boolean>>().notNull(),
  checkPassedAt: t.timestamp({ withTimezone: true }),
  /** The picture the person chose; null means the one derived from their name. */
  mascot: t.varchar({ length: 16 }),
  updatedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
})).enableRLS();

/**
 * A reader's private take on a post: true agrees, false disagrees. Only its
 * owner ever reads it back, and nothing counts or ranks by it.
 */
export const DebatePosition = pgTable(
  "debate_position",
  (t) => ({
    postId: t
      .uuid()
      .notNull()
      .references(() => DebatePost.id, { onDelete: "cascade" }),
    userId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    holds: t.boolean().notNull(),
    updatedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    primaryKey({ columns: [table.postId, table.userId] }),
    index("debate_position_user_idx").on(table.userId),
  ],
).enableRLS();

/** One sitting of the skills check. Questions and grading stay on the server. */
export const SkillsCheckAttempt = pgTable(
  "skills_check_attempt",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    userId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Question bank and rubric versions, stored with every result. */
    bankVersion: t.text().notNull(),
    rubricVersion: t.text().notNull(),
    mode: t.text().$type<"full" | "retry">().notNull(),
    skill: t.text().$type<Skill>(),
    questionIds: t.jsonb().$type<string[]>().notNull(),
    answers: t.jsonb().$type<Record<string, unknown>>().notNull().default({}),
    passed: t.boolean(),
    /** Started without answering the practice question of every lesson it covers. */
    skippedLessons: t.boolean().notNull().default(false),
    startedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    finishedAt: t.timestamp({ withTimezone: true }),
  }),
  (table) => [index("skills_check_attempt_user_idx").on(table.userId)],
).enableRLS();

export const SkillsCheckSkill = pgTable(
  "skills_check_skill",
  (t) => ({
    userId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    skill: t.text().$type<Skill>().notNull(),
    attemptId: t
      .uuid()
      .notNull()
      .references(() => SkillsCheckAttempt.id, { onDelete: "cascade" }),
    passedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [primaryKey({ columns: [table.userId, table.skill] })],
).enableRLS();

/**
 * A practice question answered at the end of a lesson. `refilled` marks the
 * ones that gave the person their skips back: lessons on a skill not yet
 * passed. Skips are what the person has left since the latest refill.
 */
export const SkillsCheckLesson = pgTable(
  "skills_check_lesson",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    userId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    lessonId: t.text().notNull(),
    skill: t.text().$type<Skill>().notNull(),
    optionId: t.text().notNull(),
    refilled: t.boolean().notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    index("skills_check_lesson_user_idx").on(table.userId, table.createdAt),
  ],
).enableRLS();

/**
 * One signed-in person's day with the daily puzzle. Wrong tries are stored as
 * they happen, so the server, not the device, decides how many tries are left.
 * `solved` stays null until the day ends.
 */
export const PuzzlePlay = pgTable(
  "puzzle_play",
  (t) => ({
    userId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The puzzle day in California, `YYYY-MM-DD`. */
    date: t.date({ mode: "string" }).notNull(),
    puzzleId: t.text().notNull(),
    wrong: t.jsonb().$type<string[]>().notNull().default([]),
    solved: t.boolean(),
    finishedAt: t.timestamp({ withTimezone: true }),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [primaryKey({ columns: [table.userId, table.date] })],
).enableRLS();

/** Paid model calls per person, so AI grading and suggestions stay inside a budget. */
export const DebateAiUsage = pgTable(
  "debate_ai_usage",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    userId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** `fetch` is a page read for a quoted source, not a model call. */
    purpose: t
      .text()
      .$type<"grade" | "suggest" | "split" | "fetch" | "clash" | "post_check">()
      .notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    index("debate_ai_usage_user_idx").on(
      table.userId,
      table.purpose,
      table.createdAt,
    ),
  ],
).enableRLS();

/**
 * Billion's saved copy of a page someone quoted, so readers can see what the
 * quote was checked against. A page Billion could not read is kept too, with
 * why, and no text. A page read twice with the same words keeps one row.
 */
export const DebateSourceSnapshot = pgTable(
  "debate_source_snapshot",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    /** The link as the person gave it. */
    url: t.text().notNull(),
    /** Where the link led after redirects. */
    finalUrl: t.text().notNull(),
    fetchedAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
    status: t.text().$type<"read" | "unread">().notNull(),
    /** Why a page wasn't read: "timeout", "not_public", "http_error"… */
    reason: t.text(),
    httpStatus: t.integer(),
    contentType: t.text(),
    /** SHA-256 of `text`. */
    contentHash: t.text(),
    /** The page's words in reading order, as the quote was matched against. */
    text: t.text(),
  }),
  (table) => [
    uniqueIndex("debate_source_snapshot_content_unique").on(
      table.url,
      table.contentHash,
    ),
    check(
      "debate_source_snapshot_shape",
      sql`(${table.status} = 'read') = (${table.text} is not null and ${table.contentHash} is not null)`,
    ),
  ],
).enableRLS();

/**
 * A screenshot of a quoted passage: the evidence when a page can't be
 * checked. Anyone can open it from its post; it is deleted with its owner.
 */
export const DebateScreenshot = pgTable(
  "debate_screenshot",
  (t) => ({
    id: t.uuid().primaryKey().defaultRandom(),
    ownerId: t
      .text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    contentType: t.text().$type<"image/jpeg" | "image/png">().notNull(),
    byteSize: t.integer().notNull(),
    data: bytea("data").notNull(),
    createdAt: t.timestamp({ withTimezone: true }).defaultNow().notNull(),
  }),
  (table) => [
    index("debate_screenshot_owner_idx").on(table.ownerId, table.createdAt),
  ],
).enableRLS();
