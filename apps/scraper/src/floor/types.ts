import type { ChamberDecision, FloorChamber } from "@acme/validators";

export const MEASURE_TYPES = [
  "hr",
  "s",
  "hjres",
  "sjres",
  "hconres",
  "sconres",
  "hres",
  "sres",
] as const;

export type MeasureType = (typeof MEASURE_TYPES)[number];

export interface MeasureId {
  congress: number;
  billType: MeasureType;
  billNumber: number;
}

export interface FloorPassage {
  measure: MeasureId;
  chamber: FloorChamber;
  legislativeDay: string;
  actionDate: string;
  actionText: string;
  decision: ChamberDecision;
  sourceUrl: string;
}

const MEASURE_TYPE_SET: ReadonlySet<string> = new Set(MEASURE_TYPES);

export function parseMeasure(
  written: string,
  congress: number,
): MeasureId | null {
  const match = /^([a-z][a-z.\s]*?)[.\s]*(\d+)$/i.exec(written.trim());
  if (!match) return null;
  const billType = match[1]!.replace(/[.\s]/g, "").toLowerCase();
  if (!MEASURE_TYPE_SET.has(billType)) return null;
  return {
    congress,
    billType: billType as MeasureType,
    billNumber: Number(match[2]),
  };
}

export const measureKey = (measure: MeasureId): string =>
  `${measure.congress}/${measure.billType}/${measure.billNumber}`;

export function flattenLogText(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();
}
