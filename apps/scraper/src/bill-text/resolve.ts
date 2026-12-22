import { billTextOrigin } from "@acme/validators";

import type { RecordTextPointer } from "./record";
import type { BillIdentity, BillSource } from "./types";
import { createLogger } from "../utils/log.js";
import { fetchBillSource } from "./fetch";
import { fetchRecordSource } from "./record";
import { loadBillSource } from "./store";

const logger = createLogger("bill-text");

export interface ResolveDeps {
  fetchOfficial: typeof fetchBillSource;
  loadStored: typeof loadBillSource;
  fetchRecord: typeof fetchRecordSource;
}

const REAL: ResolveDeps = {
  fetchOfficial: fetchBillSource,
  loadStored: loadBillSource,
  fetchRecord: fetchRecordSource,
};

export async function resolveBillSource(
  id: BillIdentity & { congress: number },
  known: { billId: string | null; recordText: RecordTextPointer | null },
  deps: ResolveDeps = REAL,
): Promise<BillSource | undefined> {
  const official = await deps.fetchOfficial(id);
  if (official) return official;

  if (known.billId) {
    const stored = await deps.loadStored(known.billId);
    const origin = stored && billTextOrigin(stored.version.code);
    if (
      stored &&
      (origin === "official" || origin === "congressional-record")
    ) {
      return stored;
    }
  }

  if (!known.recordText) return undefined;
  try {
    return await deps.fetchRecord(id, known.recordText);
  } catch (error) {
    logger.warn(
      `${id.billType}${id.billNumber}: Congressional Record text unavailable this run (${error instanceof Error ? error.message : String(error)})`,
    );
    return undefined;
  }
}
