import type { BillTextOrigin } from "@acme/validators";

/** What one check of a floor-reported measure found. Stored as the ledger row's last outcome. */
export type PassageOutcome =
  /** Congress.gov has no record of the measure yet. Nothing is shown. */
  | "unmatched"
  /** Congress.gov has the measure and Billion does not store it. */
  | "not-stored"
  /** Stored with its floor facts alone; no text is published anywhere yet. */
  | "announced"
  /** Stored with a text that has not been explained yet. */
  | "awaiting-explanation"
  /** Explained from the text the Congressional Record printed. */
  | "explained-from-record"
  /** Explained from official text; Congress.gov has not listed the decision yet. */
  | "awaiting-corroboration"
  /** Congress.gov has the decision and the text. The ordinary pipeline owns the bill now. */
  | "handed-off"
  | "failed";

/** What refreshing one measure from Congress.gov left behind. */
export interface BillRefresh {
  status: "written" | "deferred" | "skipped";
  /** The bill's row after the refresh, or null when nothing is stored. */
  billId: string | null;
  /** Where this refresh read the bill's text from, or null when it found none. */
  textOrigin: BillTextOrigin | null;
  /** The bill's actions still carry a decision only the floor log reports. */
  awaitingCorroboration: boolean;
}

export function outcomeOf(refresh: BillRefresh): PassageOutcome {
  if (!refresh.billId) return "not-stored";
  if (!refresh.textOrigin) return "announced";
  if (refresh.status !== "written") return "awaiting-explanation";
  if (refresh.textOrigin !== "official") return "explained-from-record";
  return refresh.awaitingCorroboration
    ? "awaiting-corroboration"
    : "handed-off";
}

const FIRST_RECHECK_MINUTES = 15;
const MAX_RECHECK_MINUTES = 120;

/** Minutes until the next check after `checks` checks: 15, 30, 60, then every 120. */
export function recheckDelayMinutes(checks: number): number {
  const doublings = Math.max(0, checks - 1);
  return Math.min(
    FIRST_RECHECK_MINUTES * 2 ** Math.min(doublings, 10),
    MAX_RECHECK_MINUTES,
  );
}
