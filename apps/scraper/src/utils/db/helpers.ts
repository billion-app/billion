/**
 * Database helper functions
 * Check for existing records before performing expensive operations
 */

import { and, desc, eq, inArray, sql } from "@acme/db";
import { db } from "@acme/db/client";
import {
  Bill,
  CourtCase,
  GovernmentContent,
  normalizeGovernmentContentTitleSql,
} from "@acme/db/schema";
import { EXPLAINABLE_COURT_SOURCE_KINDS } from "@acme/validators";

import type { ExistingRecordCheck } from "../types.js";
import {
  courtIdentityNames,
  SCOTUS_COURT,
  SCOTUS_PENDING_STATUSES,
} from "../court-identity.js";
import { createLogger } from "../log.js";

/**
 * Court cases whose stored text can carry a brief, a lens or header art. Every
 * job that selects cases to generate from applies it, so a docket-feed case is
 * never explained from its caption.
 */
export const explainableCourtCase = inArray(
  CourtCase.sourceKind,
  EXPLAINABLE_COURT_SOURCE_KINDS,
);

const logger = createLogger("db");

/**
 * Check if a bill already exists and retrieve its metadata
 * @param billNumber - Bill number (e.g., "H.R. 1234")
 * @param sourceWebsite - Source website (e.g., "govtrack", "congress.gov")
 * @returns Existing record metadata or null if not found
 */
export async function checkExistingBill(
  billNumber: string,
  sourceWebsite: string,
): Promise<ExistingRecordCheck | null> {
  try {
    const [existing] = await db
      .select({
        contentHash: Bill.contentHash,
        description: Bill.description,
        aiGeneratedArticle: Bill.aiGeneratedArticle,
        thumbnailUrl: Bill.thumbnailUrl,
      })
      .from(Bill)
      .where(
        and(
          eq(Bill.billNumber, billNumber),
          eq(Bill.sourceWebsite, sourceWebsite),
        ),
      )
      .limit(1);

    if (!existing) {
      return null;
    }

    return {
      exists: true,
      contentHash: existing.contentHash,
      description: existing.description,
      hasArticle: !!existing.aiGeneratedArticle,
    };
  } catch (error) {
    logger.error("Error checking existing bill", error);
    return null;
  }
}

export async function billIdFor(
  billNumber: string,
  sourceWebsite: string,
): Promise<string | null> {
  const [stored] = await db
    .select({ id: Bill.id })
    .from(Bill)
    .where(
      and(
        eq(Bill.billNumber, billNumber),
        eq(Bill.sourceWebsite, sourceWebsite),
      ),
    )
    .limit(1);
  return stored?.id ?? null;
}

/**
 * Check if government content already exists and retrieve its metadata
 * @param url - Content URL (unique identifier)
 * @returns Existing record metadata or null if not found
 */
export async function checkExistingGovernmentContent(
  url: string,
): Promise<ExistingRecordCheck | null> {
  try {
    const [existing] = await db
      .select({
        contentHash: GovernmentContent.contentHash,
        description: GovernmentContent.description,
        aiGeneratedArticle: GovernmentContent.aiGeneratedArticle,
        thumbnailUrl: GovernmentContent.thumbnailUrl,
      })
      .from(GovernmentContent)
      .where(eq(GovernmentContent.url, url))
      .limit(1);

    if (!existing) {
      return null;
    }

    return {
      exists: true,
      contentHash: existing.contentHash,
      description: existing.description,
      hasArticle: !!existing.aiGeneratedArticle,
    };
  } catch (error) {
    logger.error("Error checking existing government content", error);
    return null;
  }
}

export interface GovernmentContentTitleMatch {
  id: string;
  normalizedTitle: string;
  federalRegisterDocumentNumber: string | null;
}

/**
 * Find source rows that can receive a citation from a later publisher.
 *
 * The arrays matter because separate presidential documents can share a title.
 * Newest rows come first so they pair with the newest-first Federal Register
 * response in a stable one-to-one order.
 */
export async function findGovernmentContentTitleMatches(
  normalizedTitles: readonly string[],
  source: string,
): Promise<Map<string, GovernmentContentTitleMatch[]>> {
  const matches = new Map<string, GovernmentContentTitleMatch[]>();
  if (normalizedTitles.length === 0) return matches;

  const normalized = normalizeGovernmentContentTitleSql(
    GovernmentContent.title,
  );
  try {
    const rows = await db
      .select({
        id: GovernmentContent.id,
        normalizedTitle: normalized,
        federalRegisterDocumentNumber:
          GovernmentContent.federalRegisterDocumentNumber,
      })
      .from(GovernmentContent)
      .where(
        and(
          eq(GovernmentContent.source, source),
          inArray(normalized, [...normalizedTitles]),
        ),
      )
      .orderBy(desc(GovernmentContent.publishedDate));

    for (const row of rows) {
      const sourceMatches = matches.get(row.normalizedTitle) ?? [];
      sourceMatches.push(row);
      matches.set(row.normalizedTitle, sourceMatches);
    }
  } catch (error) {
    // Fail open. A separate Federal Register row is visible and fixable, while
    // throwing here would prevent every unmatched document from being stored.
    logger.error("Error finding government content title matches", error);
  }

  return matches;
}

/**
 * Check if a court case already exists and retrieve its metadata
 * @param caseNumber - Docket number, unique only within its court
 * @param court - Court display name
 * @returns Existing record metadata or null if not found
 */
/** Supreme Court rows still waiting for a decision. */
export async function storedPendingScotusDockets(): Promise<string[]> {
  const rows = await db
    .select({ caseNumber: CourtCase.caseNumber })
    .from(CourtCase)
    .where(
      and(
        inArray(CourtCase.court, courtIdentityNames(SCOTUS_COURT)),
        inArray(CourtCase.status, [...SCOTUS_PENDING_STATUSES]),
      ),
    );
  return rows.map((row) => row.caseNumber);
}

export async function checkExistingCourtCase(
  caseNumber: string,
  court: string,
): Promise<ExistingRecordCheck | null> {
  try {
    const [existing] = await db
      .select({
        id: CourtCase.id,
        contentHash: CourtCase.contentHash,
        description: CourtCase.description,
        aiGeneratedArticle: CourtCase.aiGeneratedArticle,
        thumbnailUrl: CourtCase.thumbnailUrl,
      })
      .from(CourtCase)
      .where(
        and(
          eq(CourtCase.caseNumber, caseNumber),
          inArray(CourtCase.court, courtIdentityNames(court)),
        ),
      )
      // Prefer the canonical row if an older database already has both names.
      .orderBy(
        desc(sql`case when ${CourtCase.court} = ${court} then 1 else 0 end`),
      )
      .limit(1);

    if (!existing) {
      return null;
    }

    return {
      exists: true,
      id: existing.id,
      contentHash: existing.contentHash,
      description: existing.description,
      hasArticle: !!existing.aiGeneratedArticle,
    };
  } catch (error) {
    logger.error("Error checking existing court case", error);
    return null;
  }
}
