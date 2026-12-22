/**
 * A reader who opens a shared link before setting up sees the link first.
 *
 * This holds that arrival in memory for the run of the app, and decides what
 * the onboarding gate does: nothing while they read, then one offer to set up
 * when they leave for home.
 */
import type { SharedLink } from "./shared-link";

export interface Arrival {
  kind: SharedLink["kind"];
  sender: string | null;
  /** The linked screen has been on screen, so leaving it can be noticed. */
  seen: boolean;
}

/** Where the reader is, as far as the gate cares. */
export type Place = "unknown" | "home" | "setup" | "reading";

export function placeOf(segments: readonly string[]): Place {
  switch (segments[0]) {
    case undefined:
      return "unknown";
    case "(tabs)":
      return "home";
    case "(onboarding)":
      return "setup";
    default:
      return "reading";
  }
}

export type GateStep = "stay" | "onboard" | "offer";

export function gateStep({
  completed,
  setupDeferred,
  arrival,
  place,
}: {
  completed: boolean;
  setupDeferred: boolean;
  arrival: Arrival | null;
  place: Place;
}): GateStep {
  if (completed || place === "setup") return "stay";
  if (arrival) {
    const left = arrival.seen && place === "home";
    return left && !setupDeferred ? "offer" : "stay";
  }
  return setupDeferred ? "stay" : "onboard";
}

let arrival: Arrival | null = null;
const listeners = new Set<() => void>();

function publish(next: Arrival | null) {
  arrival = next;
  for (const notify of listeners) notify();
}

export function subscribeArrival(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function getArrival(): Arrival | null {
  return arrival;
}

export function openArrival({ kind, sender }: SharedLink) {
  publish({ kind, sender, seen: false });
}

export function markArrivalSeen() {
  if (arrival && !arrival.seen) publish({ ...arrival, seen: true });
}

export function clearArrival() {
  if (arrival) publish(null);
}
