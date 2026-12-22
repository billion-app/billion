/** The name every SCOTUS adapter writes, so decided and pending cases share one row. */
export const SCOTUS_COURT = "Supreme Court of the United States";

/** A granted case the Court has not decided yet, in the order it moves. */
export const SCOTUS_PENDING_STATUSES = ["Granted", "Argued"] as const;

/**
 * A granted case whose docket records a judgment or dismissal while the
 * opinion index has no row for its number: a consolidated member whose
 * opinion is filed under the lead docket, or a Rule 46 dismissal.
 */
export const SCOTUS_DOCKET_DECIDED_STATUS = "Decided; see docket";

const SCOTUS_NAMES = [
  SCOTUS_COURT,
  "HTTPS://WWW.COURTLISTENER.COM/API/REST/V4/COURTS/SCOTUS/",
  "https://www.courtlistener.com/api/rest/v4/courts/scotus/",
];

/** Earlier CourtListener imports mistook the v4 court hyperlink for a name. */
export function courtIdentityNames(court: string): string[] {
  return SCOTUS_NAMES.includes(court) ? [...SCOTUS_NAMES] : [court];
}
