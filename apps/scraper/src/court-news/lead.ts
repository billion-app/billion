import type {
  CourtNewsArticle,
  CourtNewsLead,
  CourtNewsLeadParty,
} from "@acme/db/schema";

/** A story older than this has had its chance; its case never showed up. */
export const LEAD_LIFETIME_DAYS = 21;

/**
 * Where a lead is in its life. It starts unmatched and ends matched or
 * expired; neither ending is left again.
 */
export type LeadState =
  | {
      status: "unmatched";
      /**
       * Names of cases a model already turned down, as `comparableName`
       * writes them. A later case with one of these names is no easier to
       * tell apart, so it is never picked.
       */
      declinedCases: readonly string[];
    }
  | {
      status: "matched";
      courtCode: string;
      caseNumber: string;
      matchedAt: Date;
    }
  | { status: "expired" };

export interface Lead {
  url: string;
  headline: string;
  outlet: string;
  publishedAt: Date;
  alsoReportedBy: readonly CourtNewsArticle[];
  parties: readonly CourtNewsLeadParty[];
  topic: string;
  expiresAt: Date;
  state: LeadState;
}

export type UnmatchedLead = Lead & {
  state: Extract<LeadState, { status: "unmatched" }>;
};

function stateFromRow(row: typeof CourtNewsLead.$inferSelect): LeadState {
  if (row.status === "unmatched")
    return { status: "unmatched", declinedCases: row.declinedCases };
  if (row.status === "expired") return { status: "expired" };
  // The table's check constraint guarantees these for a matched row.
  if (!row.matchedCourtCode || !row.matchedCaseNumber || !row.matchedAt)
    throw new Error(`Matched lead ${row.url} has no case`);
  return {
    status: "matched",
    courtCode: row.matchedCourtCode,
    caseNumber: row.matchedCaseNumber,
    matchedAt: row.matchedAt,
  };
}

export function leadFromRow(row: typeof CourtNewsLead.$inferSelect): Lead {
  return {
    url: row.url,
    headline: row.headline,
    outlet: row.outlet,
    publishedAt: row.publishedAt,
    alsoReportedBy: row.alsoReportedBy,
    parties: row.parties,
    topic: row.topic,
    expiresAt: row.expiresAt,
    state: stateFromRow(row),
  };
}
