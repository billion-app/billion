import { and, desc, eq, gt, gte, inArray, lte, or } from "@acme/db";
import { db } from "@acme/db/client";
import { CourtNewsLead } from "@acme/db/schema";

import type { CaseCandidate } from "../court-scout/candidates.js";
import type { ExtractedLead } from "./extract.js";
import type { UnmatchedLead } from "./lead.js";
import { addAutomaticWatch } from "../scrapers/federal-courts-store.js";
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

/** Remember the case names a model turned down, so they are never picked. */
export async function declineCases(
  lead: UnmatchedLead,
  names: readonly string[],
): Promise<void> {
  await db
    .update(CourtNewsLead)
    .set({
      declinedCases: [...new Set([...lead.state.declinedCases, ...names])],
    })
    .where(and(eq(CourtNewsLead.url, lead.url), unmatched));
}

/**
 * unmatched → matched, and watch the case, in one transaction: a run that
 * dies between the two leaves neither, so the next run starts the lead over.
 * A lead that already left unmatched is not touched and adds no watch.
 * Returns whether this call matched it.
 */
export async function matchLeadToCase(
  lead: UnmatchedLead,
  feedCase: Pick<CaseCandidate, "courtCode" | "caseNumber" | "caption">,
  now: Date,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(CourtNewsLead)
      .set({
        status: "matched",
        matchedCourtCode: feedCase.courtCode,
        matchedCaseNumber: feedCase.caseNumber,
        matchedAt: now,
      })
      .where(and(eq(CourtNewsLead.url, lead.url), unmatched))
      .returning({ url: CourtNewsLead.url });
    if (!updated.length) return false;
    await addAutomaticWatch(
      {
        addedBy: "news",
        courtCode: feedCase.courtCode,
        caseNumber: feedCase.caseNumber,
        caption: feedCase.caption,
        reason: lead.topic,
      },
      tx,
    );
    return true;
  });
}
