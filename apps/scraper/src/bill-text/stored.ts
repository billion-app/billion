import { db } from "@acme/db/client";

import type { BillSource } from "./types";
import { fetchBillSource } from "./fetch";
import { parseFlatText } from "./parse";
import { billIdentity, loadBillSource, writeBillText } from "./store";

/** The columns of a stored `Bill` row that decide where its text comes from. */
export interface StoredBill {
  id: string;
  billNumber: string;
  congress: number | null;
  sourceWebsite: string;
  url: string;
  fullText: string | null;
}

/**
 * The complete text of a bill that is already in the database, for the jobs
 * that rebuild its brief or lens.
 *
 * A bill stored with sections is read back as stored. A congress.gov bill
 * without them predates sectioned storage, and its `full_text` may be the old
 * 1,000-word cut, so its newest official text is fetched and stored first. A
 * bill from any other source has no sectioned format to fetch: its stored
 * `full_text` is the complete text and is read as one flat unit.
 *
 * Returns null when the bill has no text anywhere. Pass `store: false` to read
 * a fetched text without writing it, for a job that only plans.
 */
export async function sourceForStoredBill(
  bill: StoredBill,
  { store = true }: { store?: boolean } = {},
): Promise<BillSource | null> {
  const stored = await loadBillSource(bill.id);
  if (stored) return stored;

  const identity = billIdentity(bill.billNumber, bill.congress);
  if (bill.sourceWebsite === "congress.gov" && identity.congress !== null) {
    const fetched = await fetchBillSource({
      ...identity,
      congress: identity.congress,
    });
    if (!fetched) return null;
    if (store) await writeBillText(db, bill.id, fetched);
    return fetched;
  }

  if (!bill.fullText?.trim()) return null;
  return parseFlatText(bill.fullText, {
    bill: identity,
    version: {
      code: "stored",
      label: "Bill text",
      date: null,
      url: bill.url,
    },
  });
}
