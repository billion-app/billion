import type { BillTextOrigin } from "@acme/validators";

export type PassageOutcome =
  | "unmatched"
  | "not-stored"
  | "announced"
  | "awaiting-explanation"
  | "explained-from-record"
  | "awaiting-corroboration"
  | "handed-off"
  | "failed";

export interface BillRefresh {
  status: "written" | "deferred" | "skipped";
  billId: string | null;
  textOrigin: BillTextOrigin | null;
  awaitingCorroboration: boolean;
  hasBrief: boolean;
}

export function outcomeOf(refresh: BillRefresh): PassageOutcome {
  if (!refresh.billId) return "not-stored";
  if (!refresh.textOrigin) return "announced";
  if (refresh.status !== "written" || !refresh.hasBrief) {
    return "awaiting-explanation";
  }
  if (refresh.textOrigin !== "official") return "explained-from-record";
  return refresh.awaitingCorroboration
    ? "awaiting-corroboration"
    : "handed-off";
}

const FIRST_RECHECK_MINUTES = 15;
const MAX_RECHECK_MINUTES = 120;

export function recheckDelayMinutes(checks: number): number {
  const doublings = Math.max(0, checks - 1);
  return Math.min(
    FIRST_RECHECK_MINUTES * 2 ** Math.min(doublings, 10),
    MAX_RECHECK_MINUTES,
  );
}
