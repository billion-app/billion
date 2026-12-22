import type { BillAction } from "@acme/validators";
import { classifyChamberDecision } from "@acme/validators";

import type { FloorPassage } from "./types";

const DAY_MS = 86_400_000;

export const FLOOR_PASSAGE_TTL_DAYS = 10;

/** Congress.gov can date a decision a day off the chamber's own day. */
const CORROBORATION_WINDOW_DAYS = 1;

const dayTime = (day: string): number =>
  Date.parse(`${day.slice(0, 10)}T00:00:00Z`);

const daysApart = (a: string, b: string): number =>
  Math.abs(dayTime(a) - dayTime(b)) / DAY_MS;

export function oldestLiveDay(today: Date): string {
  return new Date(today.getTime() - FLOOR_PASSAGE_TTL_DAYS * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

function corroborates(action: BillAction, passage: FloorPassage): boolean {
  if (action.source === "floor-log") return false;
  const decision = classifyChamberDecision(action.text);
  if (!decision) return false;
  if (decision.chamber !== passage.chamber) return false;
  if (decision.result !== passage.decision.result) return false;
  return [passage.actionDate, passage.legislativeDay].some(
    (day) => daysApart(action.date, day) <= CORROBORATION_WINDOW_DAYS,
  );
}

export function withFloorActions(
  official: {
    actions: readonly BillAction[];
    latestAction: string | undefined;
  },
  passages: readonly FloorPassage[],
  today: Date,
): { actions: BillAction[]; status: string } {
  const pending = new Map<string, BillAction>();
  for (const passage of passages) {
    if (passage.legislativeDay < oldestLiveDay(today)) continue;
    if (official.actions.some((action) => corroborates(action, passage))) {
      continue;
    }
    pending.set(
      `${passage.chamber}|${passage.actionDate}|${passage.actionText}`,
      {
        date: passage.actionDate,
        text: passage.actionText,
        source: "floor-log",
      },
    );
  }
  const fromFloor = [...pending.values()].sort((a, b) =>
    b.date.localeCompare(a.date),
  );

  const newestOfficial = official.actions.reduce<string | undefined>(
    (newest, action) =>
      newest === undefined || action.date > newest ? action.date : newest,
    undefined,
  );
  const leading = fromFloor[0];
  const floorLeads =
    leading !== undefined &&
    (newestOfficial === undefined ||
      leading.date.slice(0, 10) >= newestOfficial.slice(0, 10));

  return {
    actions: [...fromFloor, ...official.actions],
    status: floorLeads ? leading.text : (official.latestAction ?? "Unknown"),
  };
}
