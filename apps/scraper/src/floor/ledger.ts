import type { FloorChamber } from "@acme/validators";
import { and, asc, eq, gte, isNull, lte } from "@acme/db";
import { db } from "@acme/db/client";
import { FloorPassage as FloorPassageRow } from "@acme/db/schema";
import { classifyChamberDecision } from "@acme/validators";

import type { PassageOutcome } from "./settle";
import type { FloorPassage, MeasureId, MeasureType } from "./types";
import { oldestLiveDay } from "./merge";
import { recheckDelayMinutes } from "./settle";
import { MEASURE_TYPES } from "./types";

/** A ledger row as the watcher works on it. */
export interface LedgerEntry {
  id: string;
  passage: FloorPassage;
  billId: string | null;
  /** Checks already made, which sets how long the next one waits. */
  checks: number;
}

/** Everything the ledger holds about one measure that is still worth showing. */
export interface FloorRecord {
  passages: FloorPassage[];
}

type Row = typeof FloorPassageRow.$inferSelect;

const storedType = (billType: MeasureType) => billType.toUpperCase();

/** Null for a row whose line no longer reads as a decision or whose type is unknown. */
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

/**
 * Record floor decisions. One row per chamber, measure, legislative day and
 * result, so reading the same log again adds nothing. Returns how many rows
 * are new.
 */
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
    .onConflictDoNothing()
    .returning({ id: FloorPassageRow.id });
  return inserted.length;
}

/** The floor decisions on one measure that are young enough to show. */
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
  return {
    passages: rows.flatMap((row) => passageOf(row) ?? []),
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

/** Rows that have not been handed off, are due a check and are still live, longest-waiting first. */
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
      ? [{ id: row.id, passage, billId: row.billId, checks: row.checks }]
      : [];
  });
}

/**
 * Close one check of some rows: note what it found, link the bill once there
 * is one, and schedule the next check or hand the rows off for good.
 */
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
