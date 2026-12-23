import type { TRPCRouterRecord } from "@trpc/server";
import { z } from "zod/v4";

import type { BillLifecycleAction } from "@acme/validators";
import {
  and,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lte,
  notExists,
  or,
  sql,
  unionAll,
} from "@acme/db";
import { db } from "@acme/db/client";
import {
  Bill,
  BillInterest,
  ContentBrief,
  CourtCase,
  FeaturedBill,
  GovernmentContent,
  SavedArticle,
} from "@acme/db/schema";
import {
  briefWithRecordStatus,
  deriveBillLifecycle,
  legalStatusOf,
} from "@acme/validators";

import type { ContentJurisdiction } from "../lib/content-jurisdiction";
import { billDiscoveryCondition } from "../lib/bill-discovery";
import { CURRENT_BILL_HEADLINE } from "../lib/bill-headline";
import { parseBillSponsor, sponsorRole } from "../lib/bill-sponsor";
import { projectBillStatus } from "../lib/bill-status";
import { localizeContentCards } from "../lib/card-translation";
import {
  cardTranslationLookupSchema,
  readyCardTranslations,
} from "../lib/card-translation-status";
import {
  attachContentImages,
  billDescription,
  courtJurisdiction,
  loadContentDetail,
} from "../lib/content-detail";
import {
  billJurisdiction,
  JURISDICTION_CODES,
  jurisdictionCode,
  jurisdictionName,
  JURISDICTIONS,
  officialSourceLabel,
  parseStateBillNumber,
} from "../lib/content-jurisdiction";
import {
  hashReaderSource,
  readerTranslationSource,
  TRANSLATION_LANGUAGES,
} from "../lib/content-translation";
import { getFederalOfficialByName } from "../lib/elected-officials";
import {
  FEATURED_BILL_LIMIT,
  FEATURED_BILL_RECENT_DAYS,
} from "../lib/featured-bills";
import { keyLine } from "../lib/ranking-key-line";
import { RANKING_SLUGS, rankingCutoff, RANKINGS } from "../lib/rankings";
import { translateContentDetail } from "../lib/reader-translation";
import { protectedProcedure, publicProcedure } from "../trpc";

const SAVED_CONTENT_TYPES = [
  "bill",
  "government_content",
  "court_case",
] as const;

/**
 * "When did something actually happen to this record", per content type.
 *
 * The sort key behind every "recent" listing. Two obvious candidates were both
 * measured against production and rejected:
 *
 * - `createdAt` is our INSERT clock, so it ranks *our ingestion history*. A
 *   2025 bill first scraped today outranked a 2026 bill scraped last week,
 *   which is what put "S Corporation Modernization Act of 2025" above the 2026
 *   one, and any backfill would shuffle old records to the top of Browse.
 * - `Bill.sourceUpdatedAt` is congress.gov's record-modified time, which moves
 *   on metadata refreshes rather than legislative events. In production it
 *   clustered onto 25 distinct days across 326 rows — 44 bills sharing one
 *   timestamp — and reported S. 2017 as updated 2026-08-07 when its newest
 *   action was 2025-06-10. Sorting on it put a wall of year-old bills on top.
 *
 * `lastActionAt` is the newest real legislative action, written by the
 * scrapers. It is nullable (a bill congress.gov has published no actions for),
 * so it falls through to `introducedDate`, which is populated for every row —
 * `createdAt` is a last resort that should never be reached.
 *
 * Each expression normalizes to `timestamptz` so the three can be UNIONed and
 * compared. The underlying columns are all `timestamp` without a zone holding
 * UTC values, so they are converted as UTC rather than through the session's
 * timezone — otherwise a row sorts differently depending on which server ran
 * the query.
 */
const BILL_ACTIVITY_AT = sql<Date>`coalesce(
  ${Bill.lastActionAt},
  ${Bill.introducedDate},
  ${Bill.createdAt}
) at time zone 'UTC'`;

const GOVERNMENT_CONTENT_ACTIVITY_AT = sql<Date>`coalesce(
  ${GovernmentContent.publishedDate},
  ${GovernmentContent.createdAt}
) at time zone 'UTC'`;

const COURT_CASE_ACTIVITY_AT = sql<Date>`coalesce(
  ${CourtCase.filedDate},
  ${CourtCase.createdAt}
) at time zone 'UTC'`;

// Helper function to get thumbnail URL for any content
export async function getThumbnailForContent(
  id: string,
  type: "bill" | "court_case" | "government_content" | "general",
): Promise<string | null> {
  try {
    let thumbnailUrl: string | null = null;
    if (type === "bill") {
      const result = await db
        .select({ thumbnailUrl: Bill.thumbnailUrl })
        .from(Bill)
        .where(eq(Bill.id, id))
        .limit(1);
      thumbnailUrl = result[0]?.thumbnailUrl ?? null;
    } else if (type === "court_case") {
      const result = await db
        .select({ thumbnailUrl: CourtCase.thumbnailUrl })
        .from(CourtCase)
        .where(eq(CourtCase.id, id))
        .limit(1);
      thumbnailUrl = result[0]?.thumbnailUrl ?? null;
    } else {
      const result = await db
        .select({ thumbnailUrl: GovernmentContent.thumbnailUrl })
        .from(GovernmentContent)
        .where(eq(GovernmentContent.id, id))
        .limit(1);
      thumbnailUrl = result[0]?.thumbnailUrl ?? null;
    }
    return thumbnailUrl;
  } catch (error) {
    console.error(`Error fetching thumbnail for ${type} ${id}:`, error);
    return null;
  }
}

// Schema for content card with hybrid image support
const ContentCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  // A bill's generated plain-language headline; `title` stays the official one.
  headline: z.string().optional(),
  description: z.string(),
  type: z.enum(["bill", "government_content", "court_case", "general"]),
  governmentContentType: z.string().optional(),
  isAIGenerated: z.boolean(),
  thumbnailUrl: z.string().optional(),
  imageUri: z.string().optional(), // Add support for AI-generated data URIs
  visual: z.string().optional(), // A ready-made drawing chosen by the brief
  billNumber: z.string().optional(), // Human-readable bill identifier, e.g. "H.R. 1234"
  jurisdiction: z.enum(JURISDICTIONS).optional(),
  jurisdictionCode: z.enum(JURISDICTION_CODES).optional(),
  billStatus: z.string().optional(),
  activityAt: z.date().optional(),
  chamber: z.string().optional(),
  sponsor: z.string().optional(),
  sessionLabel: z.string().optional(),
  sourceLabel: z.string().optional(),
  translationLookup: cardTranslationLookupSchema.optional(),
  translationState: z
    .enum(["original", "pending", "translated", "unavailable"])
    .optional(),
});

export type ContentCard = z.infer<typeof ContentCardSchema>;

interface BillCardSource {
  id: string;
  title: string;
  headline?: string | null;
  description?: string | null;
  summary?: string | null;
  thumbnailUrl?: string | null;
  billNumber: string;
  sourceWebsite: string;
  status?: string | null;
  actions?: readonly BillLifecycleAction[] | null;
  lastActionAt?: Date | null;
  introducedDate?: Date | null;
  createdAt?: Date | null;
  chamber?: string | null;
  sponsor?: string | null;
}

const BILL_CARD_COLUMNS = {
  id: Bill.id,
  title: Bill.title,
  headline: CURRENT_BILL_HEADLINE,
  description: Bill.description,
  summary: Bill.summary,
  thumbnailUrl: Bill.thumbnailUrl,
  billNumber: Bill.billNumber,
  sourceWebsite: Bill.sourceWebsite,
  status: Bill.status,
  actions: Bill.actions,
  lastActionAt: Bill.lastActionAt,
  introducedDate: Bill.introducedDate,
  createdAt: Bill.createdAt,
  chamber: Bill.chamber,
  sponsor: Bill.sponsor,
};

const GOVERNMENT_CARD_COLUMNS = {
  id: GovernmentContent.id,
  title: GovernmentContent.title,
  description: GovernmentContent.description,
  type: GovernmentContent.type,
  thumbnailUrl: GovernmentContent.thumbnailUrl,
};

const COURT_CARD_COLUMNS = {
  id: CourtCase.id,
  title: CourtCase.title,
  description: CourtCase.description,
  thumbnailUrl: CourtCase.thumbnailUrl,
};

export function toBillCard(
  bill: BillCardSource,
): ContentCard & { type: "bill" } {
  const jurisdiction = billJurisdiction(bill.sourceWebsite, bill.billNumber);
  const identity = parseStateBillNumber(bill.billNumber);
  return {
    id: bill.id,
    title: bill.title,
    headline: bill.headline ?? undefined,
    description: billDescription(bill.description, bill.summary),
    type: "bill",
    isAIGenerated: false,
    thumbnailUrl: bill.thumbnailUrl ?? undefined,
    billNumber: bill.billNumber,
    jurisdiction,
    jurisdictionCode: jurisdictionCode(jurisdiction),
    billStatus: projectBillStatus(bill),
    activityAt:
      bill.lastActionAt ?? bill.introducedDate ?? bill.createdAt ?? undefined,
    chamber: bill.chamber ?? undefined,
    sponsor: bill.sponsor ?? undefined,
    sessionLabel: identity?.sessionLabel,
    sourceLabel: officialSourceLabel(jurisdiction, bill.sourceWebsite),
  };
}

/** The blend `getFeaturedBills` and the rankings both order by. */
const BILL_BLENDED_SCORE = sql<number>`
  ${BillInterest.interestScore}::double precision * 0.5 +
  ${BillInterest.controversyScore}::double precision * 0.3 +
  ${BillInterest.attentionScore}::double precision * 0.2
`;

const billJurisdictionCondition = (jurisdiction: ContentJurisdiction) =>
  jurisdiction === "federal"
    ? sql`${Bill.sourceWebsite} <> 'openstates.org'`
    : sql`${Bill.sourceWebsite} = 'openstates.org' and ${Bill.billNumber} like ${`${jurisdiction.toUpperCase()} %`}`;

const MASSACHUSETTS_CASE_URL = "https://ecourtrecords.org/us/massachusetts/%";
const courtJurisdictionCondition = (jurisdiction: ContentJurisdiction) =>
  jurisdiction === "ma"
    ? sql`${CourtCase.url} like ${MASSACHUSETTS_CASE_URL}`
    : jurisdiction === "federal"
      ? sql`${CourtCase.url} not like ${MASSACHUSETTS_CASE_URL}`
      : sql`false`;

// Schema for detailed content
const _ContentDetailSchema = ContentCardSchema.extend({
  articleContent: z.string(),
  originalContent: z.string(),
  url: z.string().optional(), // URL to original source
  officialUrl: z.string().optional(),
});

export type ContentDetail = z.infer<typeof _ContentDetailSchema>;

export const contentRouter = {
  translationStatus: publicProcedure
    .input(
      z.object({
        language: z.enum(["es", "zh"]),
        lookups: z.array(cardTranslationLookupSchema).max(100),
      }),
    )
    .query(({ input }) => readyCardTranslations(input)),

  // Get all content from database
  getAll: publicProcedure.query(async () => {
    const bills = await db
      .select(BILL_CARD_COLUMNS)
      .from(Bill)
      .where(billDiscoveryCondition)
      .orderBy(desc(BILL_ACTIVITY_AT))
      .limit(20);
    const governmentContent = await db
      .select(GOVERNMENT_CARD_COLUMNS)
      .from(GovernmentContent)
      .orderBy(desc(GOVERNMENT_CONTENT_ACTIVITY_AT))
      .limit(20);
    const courtCases = await db
      .select(COURT_CARD_COLUMNS)
      .from(CourtCase)
      .orderBy(desc(COURT_CASE_ACTIVITY_AT))
      .limit(20);

    const allContent: ContentCard[] = [
      // Bills from database
      ...bills.map(toBillCard),
      // Government content (news articles, executive orders, etc.) from database
      ...governmentContent.map((content) => ({
        id: content.id,
        title: content.title,
        description: content.description ?? "",
        type: "government_content" as const,
        governmentContentType: content.type,
        isAIGenerated: false,
        thumbnailUrl: content.thumbnailUrl ?? undefined,
      })),
      // Court cases from database
      ...courtCases.map((courtCase) => ({
        id: courtCase.id,
        title: courtCase.title,
        description: courtCase.description ?? "",
        type: "court_case" as const,
        isAIGenerated: false,
        thumbnailUrl: courtCase.thumbnailUrl ?? undefined,
      })),
    ];

    return await attachContentImages(allContent);
  }),

  // Featured bills are score-driven by default, with one-row editorial
  // overrides for pins, ordering, scheduling, and exclusions. Any failure is
  // isolated from Browse so the ordinary feed remains usable.
  getFeaturedBills: publicProcedure
    .input(
      z.object({
        jurisdiction: z.enum(JURISDICTIONS).default("federal"),
        language: z.enum(["en", ...TRANSLATION_LANGUAGES]).default("en"),
      }),
    )
    .query(async ({ input }) => {
      try {
        const jurisdictionCondition = billJurisdictionCondition(
          input.jurisdiction,
        );
        const now = new Date();
        const editorialRows = await db
          .select({
            bill: BILL_CARD_COLUMNS,
            rationale: FeaturedBill.rationale,
          })
          .from(FeaturedBill)
          .innerJoin(Bill, eq(Bill.id, FeaturedBill.billId))
          .where(
            and(
              jurisdictionCondition,
              sql`(${billDiscoveryCondition})`,
              eq(FeaturedBill.active, true),
              or(
                isNull(FeaturedBill.startsAt),
                lte(FeaturedBill.startsAt, now),
              ),
              or(isNull(FeaturedBill.endsAt), gt(FeaturedBill.endsAt, now)),
            ),
          )
          .orderBy(
            FeaturedBill.displayOrder,
            desc(FeaturedBill.updatedAt),
            desc(FeaturedBill.billId),
          )
          .limit(FEATURED_BILL_LIMIT);

        const score = BILL_BLENDED_SCORE;
        const recentCutoff = new Date(
          now.getTime() - FEATURED_BILL_RECENT_DAYS * 86_400_000,
        );
        const remaining = FEATURED_BILL_LIMIT - editorialRows.length;
        const rankedRows =
          remaining > 0
            ? await db
                .select({
                  bill: BILL_CARD_COLUMNS,
                })
                .from(Bill)
                .innerJoin(BillInterest, eq(BillInterest.billId, Bill.id))
                .where(
                  and(
                    jurisdictionCondition,
                    sql`(${billDiscoveryCondition})`,
                    eq(BillInterest.contentHash, Bill.contentHash),
                    gte(BillInterest.interestScore, 60),
                    or(gte(BILL_ACTIVITY_AT, recentCutoff), gte(score, 75)),
                    notExists(
                      db
                        .select({ id: FeaturedBill.billId })
                        .from(FeaturedBill)
                        .where(eq(FeaturedBill.billId, Bill.id)),
                    ),
                  ),
                )
                // Home shows these as "Today's local news", so a bill acting
                // now outranks a stronger one that went quiet months ago. The
                // high-score exception only fills slots recent bills leave.
                .orderBy(
                  desc(sql`${BILL_ACTIVITY_AT} >= ${recentCutoff}`),
                  desc(score),
                  desc(BillInterest.attentionScore),
                  desc(BILL_ACTIVITY_AT),
                  desc(Bill.id),
                )
                .limit(remaining)
            : [];

        const selected = [
          ...editorialRows.map((row) => ({
            bill: row.bill,
            featureTakeaway: row.rationale ?? undefined,
          })),
          ...rankedRows.map((row) => ({
            bill: row.bill,
            featureTakeaway: undefined,
          })),
        ];

        const cards = selected.map(({ bill, featureTakeaway }, index) => ({
          ...toBillCard(bill),
          featureTakeaway,
          featuredPosition: index + 1,
        }));

        return await attachContentImages(
          await localizeContentCards(cards, input.language),
        );
      } catch (error) {
        console.error("Unable to load featured bills", error);
        return [];
      }
    }),

  // Public, read-only rankings over recently active bills. Each is defined in
  // `lib/rankings.ts`. Only interest rows for the bill's current content hash
  // count, so a stale score never ranks rewritten text.
  getRanking: publicProcedure
    .input(z.object({ ranking: z.enum(RANKING_SLUGS) }))
    .query(async ({ input }) => {
      const definition = RANKINGS[input.ranking];
      const cutoff = rankingCutoff(definition, new Date());
      const windowCondition = and(
        sql`(${billDiscoveryCondition})`,
        gte(BILL_ACTIVITY_AT, cutoff),
      );
      const scoredBills = (condition: ReturnType<typeof and>, limit: number) =>
        db
          .select({ bill: BILL_CARD_COLUMNS })
          .from(Bill)
          .innerJoin(
            BillInterest,
            and(
              eq(BillInterest.billId, Bill.id),
              eq(BillInterest.contentHash, Bill.contentHash),
            ),
          )
          .where(condition)
          .orderBy(
            ...(definition.order === "controversy"
              ? [
                  desc(BillInterest.controversyScore),
                  desc(BillInterest.interestScore),
                ]
              : [desc(BILL_BLENDED_SCORE)]),
            desc(BILL_ACTIVITY_AT),
            desc(Bill.id),
          )
          .limit(limit);
      const newest = (cards: { activityAt?: Date }[]) =>
        cards.reduce<Date | null>(
          (latest, card) =>
            card.activityAt && (!latest || card.activityAt > latest)
              ? card.activityAt
              : latest,
          null,
        );

      const withKeyLines = async <T extends { id: string }>(cards: T[]) => {
        if (cards.length === 0) return cards.map((card) => ({ ...card }));
        const hooks = await db
          .select({
            id: ContentBrief.contentId,
            hook: sql<string | null>`${ContentBrief.brief}->>'hook'`,
          })
          .from(ContentBrief)
          .where(
            and(
              eq(ContentBrief.contentType, "bill"),
              inArray(
                ContentBrief.contentId,
                cards.map((card) => card.id),
              ),
            ),
          );
        const byId = new Map(hooks.map((row) => [row.id, keyLine(row.hook)]));
        return cards.map((card) => ({ ...card, keyLine: byId.get(card.id) }));
      };

      if (definition.kind === "bills") {
        const rows = await scoredBills(windowCondition, definition.limit);
        const items = await withKeyLines(
          await attachContentImages(rows.map((row) => toBillCard(row.bill))),
        );
        return { kind: "bills" as const, updatedAt: newest(items), items };
      }

      const states = await Promise.all(
        JURISDICTIONS.map(async (jurisdiction) => {
          const condition = and(
            billJurisdictionCondition(jurisdiction),
            windowCondition,
          );
          const [[counted], rows] = await Promise.all([
            db
              .select({ count: sql<number>`count(*)::int` })
              .from(Bill)
              .where(condition),
            scoredBills(condition, definition.limit),
          ]);
          return {
            jurisdiction,
            name:
              jurisdiction === "federal"
                ? "Congress"
                : jurisdictionName(jurisdiction),
            code: jurisdictionCode(jurisdiction),
            count: counted?.count ?? 0,
            items: rows.map((row) => toBillCard(row.bill)),
          };
        }),
      );
      const active = states
        .filter((state) => state.count > 0)
        .sort((a, b) => b.count - a.count);
      // One image lookup for every shown card, then split back per state.
      const withImages = await withKeyLines(
        await attachContentImages(active.flatMap((state) => state.items)),
      );
      let offset = 0;
      const ranked = active.map((state) => {
        const items = withImages.slice(offset, offset + state.items.length);
        offset += state.items.length;
        return { ...state, items };
      });
      return {
        kind: "states" as const,
        updatedAt: newest(ranked.flatMap((state) => state.items)),
        states: ranked,
      };
    }),

  // Get content filtered by type from database, paginated for infinite scroll.
  //
  // Ordering is by when the *government* last touched a record, never by when
  // we stored it. `createdAt` is stamped at INSERT, so ordering by it ranks our
  // own ingestion history: a 2025 bill first scraped today outranks a 2026 bill
  // scraped last week, and any backfill run shuffles a pile of old records
  // straight to the top of Browse. That is what put "S Corporation
  // Modernization Act of 2025" directly above the 2026 one under a header
  // reading "SORTED BY RECENT".
  //
  // Only `Bill` gets a real action date. Government content and court
  // cases fall back to their publication/filing date, the closest thing each
  // has to "when this happened" — an executive order does not get amended in
  // place. Giving those tables their own activity tracking is a schema
  // change, tracked in #278.
  getByType: publicProcedure
    .input(
      z.object({
        type: z
          .enum(["all", "bill", "government_content", "court_case", "general"])
          .optional(),
        limit: z.number().int().min(1).max(50).default(20),
        cursor: z.number().int().min(0).optional(),
        jurisdiction: z.enum(JURISDICTIONS).default("federal"),
        language: z.enum(["en", ...TRANSLATION_LANGUAGES]).default("en"),
      }),
    )
    .query(async ({ input }) => {
      const { limit } = input;
      const cursor = input.cursor ?? 0;
      const jurisdiction = input.jurisdiction;

      if (!input.type || input.type === "all") {
        // Merge all three source tables into one chronological feed at the
        // database level (rather than concatenating fixed-size blocks) so
        // pagination advances correctly across types.
        const rows = await unionAll(
          db
            .select({
              id: Bill.id,
              title: Bill.title,
              headline: CURRENT_BILL_HEADLINE.as("headline"),
              description: sql<string>`coalesce(${Bill.description}, ${Bill.summary}, '')`,
              type: sql<string>`'bill'`,
              governmentContentType: sql<string | null>`null`,
              thumbnailUrl: Bill.thumbnailUrl,
              billNumber: sql<string | null>`${Bill.billNumber}`,
              sourceWebsite: sql<string | null>`${Bill.sourceWebsite}`,
              status: sql<string | null>`${Bill.status}`,
              actions: sql<BillLifecycleAction[] | null>`${Bill.actions}`,
              lastActionAt: sql<Date | null>`${Bill.lastActionAt}`,
              introducedDate: sql<Date | null>`${Bill.introducedDate}`,
              chamber: sql<string | null>`${Bill.chamber}`,
              sponsor: sql<string | null>`${Bill.sponsor}`,
              activityAt: BILL_ACTIVITY_AT.as("activity_at"),
            })
            .from(Bill)
            .where(
              and(
                billJurisdictionCondition(jurisdiction),
                billDiscoveryCondition,
              ),
            ),
          db
            .select({
              id: GovernmentContent.id,
              title: GovernmentContent.title,
              headline: sql<string | null>`null`,
              description: sql<string>`coalesce(${GovernmentContent.description}, '')`,
              type: sql<string>`'government_content'`,
              governmentContentType: sql<
                string | null
              >`${GovernmentContent.type}`,
              thumbnailUrl: GovernmentContent.thumbnailUrl,
              billNumber: sql<string | null>`null`,
              sourceWebsite: sql<string | null>`null`,
              status: sql<string | null>`null`,
              actions: sql<BillLifecycleAction[] | null>`null`,
              lastActionAt: sql<Date | null>`null`,
              introducedDate: sql<Date | null>`null`,
              chamber: sql<string | null>`null`,
              sponsor: sql<string | null>`null`,
              activityAt: GOVERNMENT_CONTENT_ACTIVITY_AT.as("activity_at"),
            })
            .from(GovernmentContent)
            .where(sql`${jurisdiction} = 'federal'`),
          db
            .select({
              id: CourtCase.id,
              title: CourtCase.title,
              headline: sql<string | null>`null`,
              description: sql<string>`coalesce(${CourtCase.description}, '')`,
              type: sql<string>`'court_case'`,
              governmentContentType: sql<string | null>`null`,
              thumbnailUrl: CourtCase.thumbnailUrl,
              billNumber: sql<string | null>`null`,
              sourceWebsite: sql<string | null>`null`,
              status: sql<string | null>`null`,
              actions: sql<BillLifecycleAction[] | null>`null`,
              lastActionAt: sql<Date | null>`null`,
              introducedDate: sql<Date | null>`null`,
              chamber: sql<string | null>`null`,
              sponsor: sql<string | null>`null`,
              activityAt: COURT_CASE_ACTIVITY_AT.as("activity_at"),
            })
            .from(CourtCase)
            .where(courtJurisdictionCondition(jurisdiction)),
        )
          .orderBy(sql`"activity_at" desc nulls last`)
          .limit(limit + 1)
          .offset(cursor);

        const hasMore = rows.length > limit;
        const page = hasMore ? rows.slice(0, limit) : rows;

        const items: ContentCard[] = page.map((row) =>
          row.type === "bill" && row.billNumber && row.sourceWebsite
            ? toBillCard({
                ...row,
                billNumber: row.billNumber,
                sourceWebsite: row.sourceWebsite,
              })
            : {
                id: row.id,
                title: row.title,
                description: row.description,
                type: row.type as ContentCard["type"],
                governmentContentType: row.governmentContentType ?? undefined,
                isAIGenerated: false,
                thumbnailUrl: row.thumbnailUrl ?? undefined,
                jurisdiction:
                  row.type === "court_case" ? jurisdiction : "federal",
                jurisdictionCode:
                  row.type === "court_case"
                    ? jurisdictionCode(jurisdiction)
                    : "US",
              },
        );

        return {
          items: await attachContentImages(
            await localizeContentCards(items, input.language),
          ),
          nextCursor: hasMore ? cursor + limit : undefined,
        };
      }

      if (input.type === "bill") {
        const bills = await db
          .select(BILL_CARD_COLUMNS)
          .from(Bill)
          .where(
            and(
              billJurisdictionCondition(jurisdiction),
              billDiscoveryCondition,
            ),
          )
          .orderBy(desc(BILL_ACTIVITY_AT))
          .limit(limit + 1)
          .offset(cursor);
        const hasMore = bills.length > limit;
        const page = hasMore ? bills.slice(0, limit) : bills;
        const items: ContentCard[] = page.map(toBillCard);
        return {
          items: await attachContentImages(
            await localizeContentCards(items, input.language),
          ),
          nextCursor: hasMore ? cursor + limit : undefined,
        };
      }

      if (input.type === "government_content" || input.type === "general") {
        if (jurisdiction !== "federal") {
          return { items: [] as ContentCard[], nextCursor: undefined };
        }
        const governmentContent = await db
          .select(GOVERNMENT_CARD_COLUMNS)
          .from(GovernmentContent)
          .orderBy(desc(GOVERNMENT_CONTENT_ACTIVITY_AT))
          .limit(limit + 1)
          .offset(cursor);
        const hasMore = governmentContent.length > limit;
        const page = hasMore
          ? governmentContent.slice(0, limit)
          : governmentContent;
        const items: ContentCard[] = page.map((content) => ({
          id: content.id,
          title: content.title,
          description: content.description ?? "",
          type: "government_content" as const,
          governmentContentType: content.type,
          isAIGenerated: false,
          thumbnailUrl: content.thumbnailUrl ?? undefined,
        }));
        return {
          items: await attachContentImages(
            await localizeContentCards(items, input.language),
          ),
          nextCursor: hasMore ? cursor + limit : undefined,
        };
      }

      // input.type === "court_case" — only remaining branch
      if (jurisdiction !== "federal" && jurisdiction !== "ma") {
        return { items: [] as ContentCard[], nextCursor: undefined };
      }
      const courtCases = await db
        .select(COURT_CARD_COLUMNS)
        .from(CourtCase)
        .where(courtJurisdictionCondition(jurisdiction))
        .orderBy(desc(COURT_CASE_ACTIVITY_AT))
        .limit(limit + 1)
        .offset(cursor);
      const hasMore = courtCases.length > limit;
      const page = hasMore ? courtCases.slice(0, limit) : courtCases;
      const items: ContentCard[] = page.map((courtCase) => ({
        id: courtCase.id,
        title: courtCase.title,
        description: courtCase.description ?? "",
        type: "court_case" as const,
        isAIGenerated: false,
        thumbnailUrl: courtCase.thumbnailUrl ?? undefined,
        jurisdiction,
        jurisdictionCode: jurisdictionCode(jurisdiction),
      }));
      return {
        items: await attachContentImages(
          await localizeContentCards(items, input.language),
        ),
        nextCursor: hasMore ? cursor + limit : undefined,
      };
    }),

  // Full-text search across bills, government content, and court cases.
  // Matches against the generated `search_vector` tsvector column (title,
  // summary/description, full text) and, for bill/case numbers, a pg_trgm
  // trigram similarity match so loose codes like "hr1234" still find
  // "H.R. 1234".
  search: publicProcedure
    .input(
      z.object({
        query: z.string().min(1).max(200),
        type: z
          .enum(["all", "bill", "government_content", "court_case", "general"])
          .optional(),
        limit: z.number().int().min(1).max(50).default(20),
        jurisdiction: z.enum(JURISDICTIONS).default("federal"),
        language: z.enum(["en", ...TRANSLATION_LANGUAGES]).default("en"),
      }),
    )
    .query(async ({ input }) => {
      const { limit, query } = input;
      const type = input.type ?? "all";
      const jurisdiction = input.jurisdiction;
      const tsQuery = sql`websearch_to_tsquery('english', ${query})`;

      const billRank = sql<number>`greatest(
        ts_rank_cd(${Bill.searchVector}, ${tsQuery}),
        similarity(${Bill.billNumber}, ${query})
      )`;
      const billMatch = sql`(
        ${Bill.searchVector} @@ ${tsQuery} or ${Bill.billNumber} % ${query}
      )`;

      const govRank = sql<number>`ts_rank_cd(${GovernmentContent.searchVector}, ${tsQuery})`;
      const govMatch = sql`${GovernmentContent.searchVector} @@ ${tsQuery}`;

      const caseRank = sql<number>`greatest(
        ts_rank_cd(${CourtCase.searchVector}, ${tsQuery}),
        similarity(${CourtCase.caseNumber}, ${query})
      )`;
      const caseMatch = sql`(
        ${CourtCase.searchVector} @@ ${tsQuery} or ${CourtCase.caseNumber} % ${query}
      )`;

      if (type === "bill") {
        const bills = await db
          .select(BILL_CARD_COLUMNS)
          .from(Bill)
          .where(
            and(
              billMatch,
              billJurisdictionCondition(jurisdiction),
              billDiscoveryCondition,
            ),
          )
          .orderBy(desc(billRank))
          .limit(limit);
        const items: ContentCard[] = bills.map(toBillCard);
        return await attachContentImages(
          await localizeContentCards(items, input.language),
        );
      }

      if (type === "government_content" || type === "general") {
        if (jurisdiction !== "federal") return [];
        const governmentContent = await db
          .select(GOVERNMENT_CARD_COLUMNS)
          .from(GovernmentContent)
          .where(govMatch)
          .orderBy(desc(govRank))
          .limit(limit);
        const items: ContentCard[] = governmentContent.map((content) => ({
          id: content.id,
          title: content.title,
          description: content.description ?? "",
          type: "government_content" as const,
          governmentContentType: content.type,
          isAIGenerated: false,
          thumbnailUrl: content.thumbnailUrl ?? undefined,
        }));
        return await attachContentImages(
          await localizeContentCards(items, input.language),
        );
      }

      if (type === "court_case") {
        if (jurisdiction !== "federal" && jurisdiction !== "ma") return [];
        const courtCases = await db
          .select(COURT_CARD_COLUMNS)
          .from(CourtCase)
          .where(and(caseMatch, courtJurisdictionCondition(jurisdiction)))
          .orderBy(desc(caseRank))
          .limit(limit);
        const items: ContentCard[] = courtCases.map((courtCase) => ({
          id: courtCase.id,
          title: courtCase.title,
          description: courtCase.description ?? "",
          type: "court_case" as const,
          isAIGenerated: false,
          thumbnailUrl: courtCase.thumbnailUrl ?? undefined,
          jurisdiction,
          jurisdictionCode: jurisdictionCode(jurisdiction),
        }));
        return await attachContentImages(
          await localizeContentCards(items, input.language),
        );
      }

      // "all" — union matches from all three tables, re-ranked together.
      // Postgres derives a UNION's output column names from the first
      // branch's select list, so the raw sql expressions below need an
      // explicit `.as(...)` alias for the outer ORDER BY to reference them.
      const rows = await unionAll(
        db
          .select({
            id: Bill.id,
            title: Bill.title,
            headline: CURRENT_BILL_HEADLINE.as("headline"),
            description:
              sql<string>`coalesce(${Bill.description}, ${Bill.summary}, '')`.as(
                "description",
              ),
            type: sql<string>`'bill'`.as("type"),
            governmentContentType: sql<string | null>`null`,
            thumbnailUrl: Bill.thumbnailUrl,
            billNumber: sql<string | null>`${Bill.billNumber}`,
            sourceWebsite: sql<string | null>`${Bill.sourceWebsite}`,
            status: sql<string | null>`${Bill.status}`,
            actions: sql<BillLifecycleAction[] | null>`${Bill.actions}`,
            lastActionAt: sql<Date | null>`${Bill.lastActionAt}`,
            introducedDate: sql<Date | null>`${Bill.introducedDate}`,
            chamber: sql<string | null>`${Bill.chamber}`,
            sponsor: sql<string | null>`${Bill.sponsor}`,
            rank: billRank.as("rank"),
          })
          .from(Bill)
          .where(
            and(
              billMatch,
              billJurisdictionCondition(jurisdiction),
              billDiscoveryCondition,
            ),
          ),
        db
          .select({
            id: GovernmentContent.id,
            title: GovernmentContent.title,
            headline: sql<string | null>`null`,
            description:
              sql<string>`coalesce(${GovernmentContent.description}, '')`.as(
                "description",
              ),
            type: sql<string>`'government_content'`.as("type"),
            governmentContentType: sql<
              string | null
            >`${GovernmentContent.type}`,
            thumbnailUrl: GovernmentContent.thumbnailUrl,
            billNumber: sql<string | null>`null`,
            sourceWebsite: sql<string | null>`null`,
            status: sql<string | null>`null`,
            actions: sql<BillLifecycleAction[] | null>`null`,
            lastActionAt: sql<Date | null>`null`,
            introducedDate: sql<Date | null>`null`,
            chamber: sql<string | null>`null`,
            sponsor: sql<string | null>`null`,
            rank: govRank.as("rank"),
          })
          .from(GovernmentContent)
          .where(and(govMatch, sql`${jurisdiction} = 'federal'`)),
        db
          .select({
            id: CourtCase.id,
            title: CourtCase.title,
            headline: sql<string | null>`null`,
            description: sql<string>`coalesce(${CourtCase.description}, '')`.as(
              "description",
            ),
            type: sql<string>`'court_case'`.as("type"),
            governmentContentType: sql<string | null>`null`,
            thumbnailUrl: CourtCase.thumbnailUrl,
            billNumber: sql<string | null>`null`,
            sourceWebsite: sql<string | null>`null`,
            status: sql<string | null>`null`,
            actions: sql<BillLifecycleAction[] | null>`null`,
            lastActionAt: sql<Date | null>`null`,
            introducedDate: sql<Date | null>`null`,
            chamber: sql<string | null>`null`,
            sponsor: sql<string | null>`null`,
            rank: caseRank.as("rank"),
          })
          .from(CourtCase)
          .where(and(caseMatch, courtJurisdictionCondition(jurisdiction))),
      )
        .orderBy(sql`"rank" desc`)
        .limit(limit);

      const items: ContentCard[] = rows.map((row) =>
        row.type === "bill" && row.billNumber && row.sourceWebsite
          ? toBillCard({
              ...row,
              billNumber: row.billNumber,
              sourceWebsite: row.sourceWebsite,
            })
          : {
              id: row.id,
              title: row.title,
              description: row.description,
              type: row.type as ContentCard["type"],
              governmentContentType: row.governmentContentType ?? undefined,
              isAIGenerated: false,
              thumbnailUrl: row.thumbnailUrl ?? undefined,
              jurisdiction:
                row.type === "court_case" ? jurisdiction : "federal",
              jurisdictionCode:
                row.type === "court_case"
                  ? jurisdictionCode(jurisdiction)
                  : "US",
            },
      );
      return await attachContentImages(
        await localizeContentCards(items, input.language),
      );
    }),

  // Get detailed content by ID from database
  getById: publicProcedure
    .input(
      z.object({
        id: z.string(),
        language: z.enum(["en", ...TRANSLATION_LANGUAGES]).default("en"),
        // Older installed clients cannot render Massachusetts bill detail.
        // They omit this field; a direct link then gets a safe not-found state.
        supportsMassachusetts: z.boolean().optional(),
      }),
    )
    .query(async ({ input }) => {
      const detail = await loadContentDetail(input);
      return {
        ...detail,
        // After the hash below, so a status change never retranslates a brief.
        ...(detail.type === "bill" && detail.brief
          ? {
              brief: briefWithRecordStatus(
                detail.brief,
                detail.status === "Enacted"
                  ? "enacted"
                  : legalStatusOf(
                      deriveBillLifecycle({
                        billNumber: detail.billNumber,
                        actions: detail.actions,
                      }),
                    ),
              ),
            }
          : {}),
        translation:
          input.language === "en"
            ? null
            : await translateContentDetail(detail, input.language),
        translationSourceHash: hashReaderSource(
          readerTranslationSource(detail),
        ),
      };
    }),

  // Spanish or Chinese reading of the reader payload. Only Billion-authored
  // prose is translated; quotes, original text, and citations stay as
  // written. Cached prose also travels with the initial localized detail response.
  getTranslation: publicProcedure
    .input(
      z.object({
        id: z.string(),
        language: z.enum(TRANSLATION_LANGUAGES),
        sourceHash: z
          .string()
          .regex(/^[a-f0-9]{64}$/)
          .optional(),
        supportsMassachusetts: z.boolean().optional(),
      }),
    )
    .query(async ({ input }) => {
      const detail = await loadContentDetail(input);
      return translateContentDetail(detail, input.language, input.sourceHash);
    }),

  // Profile and related legislation for the member who formally sponsored a bill.
  getSponsorProfile: publicProcedure
    .input(
      z.object({
        billId: z.string().uuid(),
        language: z.enum(["en", ...TRANSLATION_LANGUAGES]).default("en"),
      }),
    )
    .query(async ({ input }) => {
      const [bill] = await db
        .select({
          sponsor: Bill.sponsor,
          sourceWebsite: Bill.sourceWebsite,
          billNumber: Bill.billNumber,
          chamber: Bill.chamber,
          url: Bill.url,
        })
        .from(Bill)
        .where(eq(Bill.id, input.billId))
        .limit(1);

      if (!bill) throw new Error(`Bill with id ${input.billId} not found`);
      if (!bill.sponsor) return null;

      const jurisdiction = billJurisdiction(
        bill.sourceWebsite,
        bill.billNumber,
      );
      const sponsorIdentity = parseBillSponsor(bill.sponsor, jurisdiction);
      const [sponsoredBillRows, official] = await Promise.all([
        db
          .select({
            id: Bill.id,
            title: Bill.title,
            headline: CURRENT_BILL_HEADLINE,
            description: Bill.description,
            summary: Bill.summary,
            billNumber: Bill.billNumber,
            status: Bill.status,
            actions: Bill.actions,
            thumbnailUrl: Bill.thumbnailUrl,
            introducedDate: Bill.introducedDate,
          })
          .from(Bill)
          .where(eq(Bill.sponsor, bill.sponsor))
          .orderBy(desc(Bill.introducedDate), desc(Bill.createdAt))
          .limit(20),
        jurisdiction === "federal"
          ? getFederalOfficialByName(
              sponsorIdentity.name,
              bill.chamber,
              sponsorIdentity.state,
            ).catch(() => undefined)
          : undefined,
      ]);
      const sponsoredBills = await attachContentImages(
        sponsoredBillRows.map((item) => ({
          ...item,
          type: "bill" as const,
          thumbnailUrl: item.thumbnailUrl ?? undefined,
        })),
      );

      return {
        jurisdiction,
        sponsor: {
          ...sponsorIdentity,
          role: sponsorRole(bill.chamber, jurisdiction),
          imageUrl: official?.image,
        },
        sourceUrl: bill.url,
        sponsoredBills: await localizeContentCards(
          sponsoredBills.map((item) => ({
            type: "bill" as const,
            id: item.id,
            title: item.title,
            description: billDescription(item.description, item.summary),
            billNumber: item.billNumber,
            status: projectBillStatus(item),
            thumbnailUrl: item.thumbnailUrl,
            imageUri: item.imageUri,
            introducedDate: item.introducedDate?.toISOString(),
          })),
          input.language,
        ),
      };
    }),

  // Card data for an arbitrary set of ids, in the order asked for.
  //
  // Public on purpose. Saving is stored on the device so it works before
  // anyone has an account, which means the list screen arrives holding ids
  // and no session — it needs a way to turn them into something renderable.
  byIds: publicProcedure
    .input(
      z.object({
        ids: z.array(z.string().uuid()).max(200),
        language: z.enum(["en", ...TRANSLATION_LANGUAGES]).default("en"),
      }),
    )
    .query(async ({ input }) => {
      if (input.ids.length === 0) return { items: [] };

      const [bills, government, courtCases] = await Promise.all([
        db
          .select({
            id: Bill.id,
            title: Bill.title,
            headline: CURRENT_BILL_HEADLINE,
            description: Bill.description,
            thumbnailUrl: Bill.thumbnailUrl,
            billNumber: Bill.billNumber,
            sourceWebsite: Bill.sourceWebsite,
            status: Bill.status,
            actions: Bill.actions,
            lastActionAt: Bill.lastActionAt,
            introducedDate: Bill.introducedDate,
            chamber: Bill.chamber,
            sponsor: Bill.sponsor,
          })
          .from(Bill)
          .where(inArray(Bill.id, input.ids)),
        db
          .select({
            id: GovernmentContent.id,
            title: GovernmentContent.title,
            governmentContentType: GovernmentContent.type,
            description: GovernmentContent.description,
            thumbnailUrl: GovernmentContent.thumbnailUrl,
          })
          .from(GovernmentContent)
          .where(inArray(GovernmentContent.id, input.ids)),
        db
          .select({
            id: CourtCase.id,
            title: CourtCase.title,
            description: CourtCase.description,
            thumbnailUrl: CourtCase.thumbnailUrl,
            url: CourtCase.url,
          })
          .from(CourtCase)
          .where(inArray(CourtCase.id, input.ids)),
      ]);

      const byId = new Map<string, ContentCard>();
      for (const row of bills) byId.set(row.id, toBillCard(row));
      for (const row of government) {
        byId.set(row.id, {
          ...row,
          type: "government_content" as const,
          isAIGenerated: false,
          description: row.description ?? "",
          thumbnailUrl: row.thumbnailUrl ?? undefined,
          jurisdiction: "federal" as const,
          jurisdictionCode: "US" as const,
        });
      }
      for (const row of courtCases) {
        byId.set(row.id, {
          ...row,
          type: "court_case" as const,
          isAIGenerated: false,
          description: row.description ?? "",
          thumbnailUrl: row.thumbnailUrl ?? undefined,
          jurisdiction: courtJurisdiction(row.url),
          jurisdictionCode: jurisdictionCode(courtJurisdiction(row.url)),
        });
      }

      // Caller order is save order. An id with no row is dropped rather than
      // held as a hole: content can be retired after someone saved it.
      const ordered = input.ids
        .map((id) => byId.get(id))
        .filter((item) => item != null);

      return {
        items: await attachContentImages(
          await localizeContentCards(ordered, input.language),
        ),
      };
    }),

  // --- Saved Articles ---
  saved: {
    // Paginated list of the current user's saved articles, newest first.
    list: protectedProcedure
      .input(
        z.object({
          limit: z.number().int().min(1).max(50).default(10),
          cursor: z.number().int().min(0).optional(),
        }),
      )
      .query(async ({ ctx, input }) => {
        const userId = ctx.session.user.id;
        const { limit, cursor = 0 } = input;

        const saved = await db
          .select()
          .from(SavedArticle)
          .where(eq(SavedArticle.userId, userId))
          .orderBy(desc(SavedArticle.createdAt), desc(SavedArticle.id))
          .limit(limit + 1)
          .offset(cursor);

        const hasMore = saved.length > limit;
        const page = hasMore ? saved.slice(0, limit) : saved;

        const results = await Promise.all(
          page.map(async (s) => {
            if (s.contentType === "bill") {
              const [row] = await db
                .select({
                  id: Bill.id,
                  title: Bill.title,
                  headline: CURRENT_BILL_HEADLINE,
                  description: Bill.description,
                  thumbnailUrl: Bill.thumbnailUrl,
                  billNumber: Bill.billNumber,
                  sourceWebsite: Bill.sourceWebsite,
                  status: Bill.status,
                  actions: Bill.actions,
                  lastActionAt: Bill.lastActionAt,
                  introducedDate: Bill.introducedDate,
                  chamber: Bill.chamber,
                  sponsor: Bill.sponsor,
                })
                .from(Bill)
                .where(eq(Bill.id, s.contentId))
                .limit(1);
              return row
                ? { ...row, type: "bill" as const, savedAt: s.createdAt }
                : null;
            }
            if (s.contentType === "government_content") {
              const [row] = await db
                .select({
                  id: GovernmentContent.id,
                  title: GovernmentContent.title,
                  governmentContentType: GovernmentContent.type,
                  description: GovernmentContent.description,
                  thumbnailUrl: GovernmentContent.thumbnailUrl,
                })
                .from(GovernmentContent)
                .where(eq(GovernmentContent.id, s.contentId))
                .limit(1);
              return row
                ? {
                    ...row,
                    type: "government_content" as const,
                    savedAt: s.createdAt,
                  }
                : null;
            }
            const [row] = await db
              .select({
                id: CourtCase.id,
                title: CourtCase.title,
                description: CourtCase.description,
                thumbnailUrl: CourtCase.thumbnailUrl,
                url: CourtCase.url,
              })
              .from(CourtCase)
              .where(eq(CourtCase.id, s.contentId))
              .limit(1);
            return row
              ? { ...row, type: "court_case" as const, savedAt: s.createdAt }
              : null;
          }),
        );

        const items = results
          .filter((item) => item != null)
          .map((item) =>
            item.type === "bill"
              ? { ...toBillCard(item), savedAt: item.savedAt }
              : {
                  ...item,
                  description: item.description ?? "",
                  thumbnailUrl: item.thumbnailUrl ?? undefined,
                  jurisdiction:
                    item.type === "court_case"
                      ? courtJurisdiction(item.url)
                      : ("federal" as const),
                  jurisdictionCode:
                    item.type === "court_case"
                      ? jurisdictionCode(courtJurisdiction(item.url))
                      : ("US" as const),
                },
          );
        return {
          items: await attachContentImages(items),
          nextCursor: hasMore ? cursor + limit : undefined,
        };
      }),

    // Save an article for the current user (no-op if already saved).
    add: protectedProcedure
      .input(
        z.object({
          contentId: z.string().uuid(),
          contentType: z.enum(SAVED_CONTENT_TYPES),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const userId = ctx.session.user.id;
        await db
          .insert(SavedArticle)
          .values({
            userId,
            contentId: input.contentId,
            contentType: input.contentType,
          })
          .onConflictDoNothing();
        return { success: true };
      }),

    // Remove a saved article for the current user.
    remove: protectedProcedure
      .input(z.object({ contentId: z.string().uuid() }))
      .mutation(async ({ ctx, input }) => {
        const userId = ctx.session.user.id;
        await db
          .delete(SavedArticle)
          .where(
            and(
              eq(SavedArticle.userId, userId),
              eq(SavedArticle.contentId, input.contentId),
            ),
          );
        return { success: true };
      }),

    // Whether the given content is already saved by the current user.
    isSaved: protectedProcedure
      .input(z.object({ contentId: z.string().uuid() }))
      .query(async ({ ctx, input }) => {
        const userId = ctx.session.user.id;
        const [row] = await db
          .select({ id: SavedArticle.id })
          .from(SavedArticle)
          .where(
            and(
              eq(SavedArticle.userId, userId),
              eq(SavedArticle.contentId, input.contentId),
            ),
          )
          .limit(1);
        return { saved: !!row };
      }),
  },
} satisfies TRPCRouterRecord;
