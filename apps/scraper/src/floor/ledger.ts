import type { FloorChamber } from "@acme/validators";
import { and, asc, eq, gte, isNull, lte } from "@acme/db";
import { db } from "@acme/db/client";
import { FloorPassage as FloorPassageRow } from "@acme/db/schema";
import { classifyChamberDecision } from "@acme/validators";

import type { RecordTextPointer } from "../bill-text/index.js";
import type { PassageOutcome } from "./settle";
import type { FloorPassage, MeasureId, MeasureType } from "./types";
import { restoreRecordTextPointer } from "../bill-text/index.js";
import { oldestLiveDay } from "./merge";
import { recheckDelayMinutes } from "./settle";
import { MEASURE_TYPES } from "./types";

export interface LedgerEntry {
  id: string;
  passage: FloorPassage;
  billId: string | null;
  checks: number;
  lastOutcome: string | null;
  recordSearch: RecordSearch;
}

export type RecordSearch =
  | { state: "unsearched" }
  | { state: "absent"; searchedAt: Date }
  | { state: "found"; pointer: RecordTextPointer };

export interface FloorRecord {
  passages: FloorPassage[];
  recordText: RecordTextPointer | null;
}

function recordSearchOf(row: Row): RecordSearch {
  const stored = row.recordText;
  if (stored?.found) {
    const pointer = restoreRecordTextPointer(stored.pointer);
    if (pointer) return { state: "found", pointer };
  }
  return stored && row.recordSearchedAt
    ? { state: "absent", searchedAt: row.recordSearchedAt }
    : { state: "unsearched" };
}

type Row = typeof FloorPassageRow.$inferSelect;

const storedType = (billType: MeasureType) => billType.toUpperCase();

function passageOf(row: Row): FloorPassage | null {
  const billType = MEASURE_TYPES.find(
    (type) => type === row.billType.toLowerCase(),
  );
  const decision = classifyChamberDecision(row.actionText, row.chamber);
  if (!billType || !decision) return null;
  return {
    measure: { congress: row.congress, billType, billNumber: row.billNumber },
    chamber: row.chamber,
    legislativeDay: row.legislativeDay,
    actionDate: row.actionDate,
    actionText: row.actionText,
    decision,
    sourceUrl: row.sourceUrl,
  };
}

const forMeasure = (measure: MeasureId) =>
  and(
    eq(FloorPassageRow.congress, measure.congress),
    eq(FloorPassageRow.billType, storedType(measure.billType)),
    eq(FloorPassageRow.billNumber, measure.billNumber),
  );

export async function recordPassages(
  passages: readonly FloorPassage[],
): Promise<number> {
  if (passages.length === 0) return 0;
  const inserted = await db
    .insert(FloorPassageRow)
    .values(
      passages.map((passage) => ({
        chamber: passage.chamber,
        congress: passage.measure.congress,
        billType: storedType(passage.measure.billType),
        billNumber: passage.measure.billNumber,
        legislativeDay: passage.legislativeDay,
        result: passage.decision.result,
        actionText: passage.actionText,
        actionDate: passage.actionDate,
        sourceUrl: passage.sourceUrl,
      })),
    )
    .onConflictDoNothing({
      target: [
        FloorPassageRow.chamber,
        FloorPassageRow.congress,
        FloorPassageRow.billType,
        FloorPassageRow.billNumber,
        FloorPassageRow.legislativeDay,
        FloorPassageRow.result,
      ],
    })
    .returning({ id: FloorPassageRow.id });
  return inserted.length;
}

export async function floorRecordFor(
  measure: MeasureId,
  now: Date = new Date(),
): Promise<FloorRecord> {
  const rows = await db
    .select()
    .from(FloorPassageRow)
    .where(
      and(
        forMeasure(measure),
        gte(FloorPassageRow.legislativeDay, oldestLiveDay(now)),
      ),
    );
  const pointers = rows
    .sort((a, b) => b.legislativeDay.localeCompare(a.legislativeDay))
    .flatMap((row) => {
      const search = recordSearchOf(row);
      return search.state === "found" ? [search.pointer] : [];
    });
  return {
    passages: rows.flatMap((row) => passageOf(row) ?? []),
    recordText: pointers[0] ?? null,
  };
}

export interface PassageFilter {
  chambers?: readonly FloorChamber[];
  days?: readonly string[];
  measures?: readonly Pick<MeasureId, "billType" | "billNumber">[];
}

export function passageMatches(
  passage: FloorPassage,
  filter: PassageFilter,
): boolean {
  if (filter.chambers && !filter.chambers.includes(passage.chamber)) {
    return false;
  }
  if (filter.days && !filter.days.includes(passage.legislativeDay)) {
    return false;
  }
  return (
    !filter.measures ||
    filter.measures.some(
      (measure) =>
        measure.billType === passage.measure.billType &&
        measure.billNumber === passage.measure.billNumber,
    )
  );
}

export async function duePassages(
  now: Date,
  filter: PassageFilter = {},
): Promise<LedgerEntry[]> {
  const rows = await db
    .select()
    .from(FloorPassageRow)
    .where(
      and(
        isNull(FloorPassageRow.handedOffAt),
        lte(FloorPassageRow.nextCheckAt, now),
        gte(FloorPassageRow.legislativeDay, oldestLiveDay(now)),
      ),
    )
    .orderBy(
      asc(FloorPassageRow.nextCheckAt),
      asc(FloorPassageRow.firstSeenAt),
    );
  return rows.flatMap((row) => {
    const passage = passageOf(row);
    return passage && passageMatches(passage, filter)
      ? [
          {
            id: row.id,
            passage,
            billId: row.billId,
            checks: row.checks,
            lastOutcome: row.lastOutcome,
            recordSearch: recordSearchOf(row),
          },
        ]
      : [];
  });
}

export async function settlePassages(
  entries: readonly LedgerEntry[],
  settlement: { outcome: PassageOutcome; billId: string | null },
  now: Date,
): Promise<void> {
  const handedOff = settlement.outcome === "handed-off";
  for (const entry of entries) {
    const checks = entry.checks + 1;
    await db
      .update(FloorPassageRow)
      .set({
        lastOutcome: settlement.outcome,
        checks,
        nextCheckAt: new Date(
          now.getTime() + recheckDelayMinutes(checks) * 60_000,
        ),
        ...(settlement.billId ? { billId: settlement.billId } : {}),
        ...(handedOff ? { handedOffAt: now } : {}),
      })
      .where(eq(FloorPassageRow.id, entry.id));
  }
}

export async function noteRecordSearch(
  entry: LedgerEntry,
  pointer: RecordTextPointer | null,
  now: Date,
): Promise<void> {
  await db
    .update(FloorPassageRow)
    .set({
      recordText: pointer ? { found: true, pointer } : { found: false },
      recordSearchedAt: now,
    })
    .where(eq(FloorPassageRow.id, entry.id));
}
