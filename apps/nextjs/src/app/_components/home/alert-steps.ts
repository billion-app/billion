/**
 * The alerts the app really sends, and how far through the scene each arrives.
 * Delivery rules live in `packages/api/src/lib/notifications`.
 */
export const ALERTS = [
  {
    id: "follow",
    choice: "Bills you follow",
    title: "Heat Workforce Standards Act of 2026",
    body: "H.R. 6213 — Passed committee.",
  },
  {
    id: "orders",
    choice: "New executive orders",
    title: "New executive order",
    body: "Open it to read it in plain words.",
  },
  {
    id: "bills",
    choice: "New bills in Congress",
    title: "New bill in Congress",
    body: "Open it to see what it would do.",
  },
] as const;

export type AlertId = (typeof ALERTS)[number]["id"] | "quiet";

/** One step per alert, then one for quiet hours. */
export const LAST_STEP = ALERTS.length + 1;
const STARTS = [0.03, 0.22, 0.42, 0.66];

/** How many things have happened at this far (0 to 1) through the scene. */
export function alertStep(progress: number) {
  return STARTS.filter((start) => progress >= start).length;
}

export interface AlertView {
  /** Which alert switches are on. */
  switches: Record<AlertId, boolean>;
  showing: AlertId[];
  night: boolean;
}

/**
 * What the lock screen shows. A reader's own choice outranks the scroll: a
 * switch turned off stays off, and quiet hours can be tried at any point.
 * `still` is for screens that do not play the scene.
 */
export function alertView(
  step: number,
  chosen: Partial<Record<AlertId, boolean>>,
  still: boolean,
): AlertView {
  const night = chosen.quiet ?? (!still && step >= LAST_STEP);
  const switches = {
    follow: chosen.follow ?? true,
    orders: chosen.orders ?? true,
    bills: chosen.bills ?? true,
    quiet: night,
  };
  const showing = night
    ? []
    : ALERTS.filter(
        (alert, index) => switches[alert.id] && (still || step > index),
      ).map((alert) => alert.id);
  return { switches, showing, night };
}
