import { and, desc, eq, gt, gte, inArray, lte, or } from "@acme/db";
import { db } from "@acme/db/client";
import { CourtNewsLead } from "@acme/db/schema";

import type { ExtractedLead } from "./extract.js";
import type { UnmatchedLead } from "./lead.js";
import { LEAD_LIFETIME_DAYS, leadFromRow } from "./lead.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const unmatched = eq(CourtNewsLead.status, "unmatched");

/**
 * Every article already behind a lead that is one of `urls` or was published
 * since `since`.
 */
export async function knownArticles(
  urls: readonly string[],
  since: Date,
): Promise<{ url: string; headline: string }[]> {
  const rows = await db
    .select({
      url: CourtNewsLead.url,
      headline: CourtNewsLead.headline,
      alsoReportedBy: CourtNewsLead.alsoReportedBy,
    })
    .from(CourtNewsLead)
    .where(
      or(
        gte(CourtNewsLead.publishedAt, since),
        urls.length ? inArray(CourtNewsLead.url, [...urls]) : undefined,
      ),
    );
  return rows.flatMap(({ url, headline, alsoReportedBy }) => [
    { url, headline },
    ...alsoReportedBy.map((article) => ({
      url: article.url,
      headline: article.headline,
    })),
  ]);
}

/** Store new leads. A story already stored is left alone. Returns how many were new. */
export async function insertLeads(
  leads: readonly ExtractedLead[],
): Promise<number> {
  if (!leads.length) return 0;
  const inserted = await db
    .insert(CourtNewsLead)
    .values(
      leads.map(({ story, parties, topic, modelVersion }) => ({
        url: story.url,
        headline: story.headline,
        outlet: story.outlet,
        publishedAt: story.publishedAt,
        alsoReportedBy: story.alsoReportedBy,
        parties,
        topic,
        modelVersion,
        expiresAt: new Date(
          story.publishedAt.valueOf() + LEAD_LIFETIME_DAYS * DAY_MS,
        ),
      })),
    )
    .onConflictDoNothing()
    .returning({ url: CourtNewsLead.url });
  return inserted.length;
}

/** unmatched → expired, for every lead past its date. Returns how many. */
export async function expireLeads(now: Date): Promise<number> {
  const expired = await db
    .update(CourtNewsLead)
    .set({ status: "expired" })
    .where(and(unmatched, lte(CourtNewsLead.expiresAt, now)))
    .returning({ url: CourtNewsLead.url });
  return expired.length;
}

/** Leads still waiting for their case, newest story first. */
export async function unmatchedLeads(now: Date): Promise<UnmatchedLead[]> {
  const rows = await db
    .select()
    .from(CourtNewsLead)
    .where(and(unmatched, gt(CourtNewsLead.expiresAt, now)))
    .orderBy(desc(CourtNewsLead.publishedAt), CourtNewsLead.url);
  return rows.flatMap((row) => {
    const lead = leadFromRow(row);
    return lead.state.status === "unmatched"
      ? [{ ...lead, state: lead.state }]
      : [];
  });
}

/** Remember the cases a model turned down, so they are not asked about again. */
export async function declineCases(
  lead: UnmatchedLead,
  caseKeys: readonly string[],
): Promise<void> {
  await db
    .update(CourtNewsLead)
    .set({
      declinedCases: [...new Set([...lead.state.declinedCases, ...caseKeys])],
    })
    .where(and(eq(CourtNewsLead.url, lead.url), unmatched));
}

/** unmatched → matched. A lead that already left unmatched is not touched. */
export async function markLeadMatched(
  url: string,
  matched: { courtCode: string; caseNumber: string },
  now: Date,
): Promise<boolean> {
  const updated = await db
    .update(CourtNewsLead)
    .set({
      status: "matched",
      matchedCourtCode: matched.courtCode,
      matchedCaseNumber: matched.caseNumber,
      matchedAt: now,
    })
    .where(and(eq(CourtNewsLead.url, url), unmatched))
    .returning({ url: CourtNewsLead.url });
  return updated.length > 0;
}
