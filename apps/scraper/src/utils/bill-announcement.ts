import { classifyChamberDecision } from "@acme/validators";

import type { BillData } from "./types.js";
import { createContentHash } from "./hash.js";

export function billHashFields(data: BillData): string {
  return JSON.stringify({
    title: data.title,
    description: data.description,
    status: data.status,
    summary: data.summary,
    textHash: data.source?.textHash,
  });
}

export interface FactsOnlyBill {
  row: Omit<BillData, "source" | "summary" | "description">;
  contentHash: string;
}

export function factsOnlyBill(data: BillData): FactsOnlyBill | null {
  const passed = (data.actions ?? []).some(
    (action) => classifyChamberDecision(action.text)?.result === "passed",
  );
  if (!passed) return null;
  const {
    source: _source,
    summary: _summary,
    description: _description,
    ...row
  } = data;
  return { row, contentHash: createContentHash(billHashFields(row)) };
}
