import type { SharedLink } from "./shared-link";

export interface Arrival {
  kind: SharedLink["kind"];
  sender: string | null;
  shown: boolean;
  setupUnderneath: boolean;
}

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
    const left = arrival.shown && place === "home";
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

export function recordArrival({ kind, sender }: SharedLink) {
  publish({ kind, sender, shown: false, setupUnderneath: false });
}

export function noteArrivalPlace(place: Place) {
  if (!arrival || arrival.shown) return;
  if (place === "reading") publish({ ...arrival, shown: true });
  if (place === "setup" && !arrival.setupUnderneath)
    publish({ ...arrival, setupUnderneath: true });
}

export function clearArrival() {
  if (arrival) publish(null);
}
