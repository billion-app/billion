import { useSyncExternalStore } from "react";

import type { PostKind } from "@acme/validators";

function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next: T) => {
      value = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export interface Toast {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
  /** Runs when the toast leaves without its action: timeout or swipe. */
  onSettle?: () => void;
  durationMs: number;
}

const toasts = createStore<Toast | null>(null);
let nextToast = 1;

export const toast = {
  show(next: Omit<Toast, "id" | "durationMs"> & { durationMs?: number }) {
    toasts.get()?.onSettle?.();
    const shown = { durationMs: 3500, ...next, id: nextToast++ };
    toasts.set(shown);
    return shown.id;
  },
  /** The toast left: `acted` says whether its action ran. */
  settle(id: number, acted: boolean) {
    const current = toasts.get();
    if (current?.id !== id) return;
    toasts.set(null);
    if (!acted) current.onSettle?.();
  },
};

export function useToast() {
  return useSyncExternalStore(toasts.subscribe, toasts.get);
}

/**
 * How much of the bottom of the screen the toast covers, from the screen's
 * bottom edge to the toast's top, while one shows; 0 otherwise. Lists add it
 * to their bottom padding so the last row can scroll clear of the toast.
 */
const toastCover = createStore(0);

export const toastInset = {
  set: (points: number) => {
    if (toastCover.get() !== points) toastCover.set(points);
  },
};

export function useToastInset() {
  return useSyncExternalStore(toastCover.subscribe, toastCover.get);
}

/**
 * How tall the floating debate bar is from the screen's bottom edge while one
 * shows; 0 otherwise. Toasts rise above it instead of covering it.
 */
const barCover = createStore(0);
// Each mounted bar's height, so a bar leaving a stacked screen can't clear
// the one still showing.
const bars = new Map<symbol, number>();

export const barInset = {
  set: (bar: symbol, points: number | null) => {
    if (points === null) bars.delete(bar);
    else bars.set(bar, points);
    const tallest = Math.max(0, ...bars.values());
    if (barCover.get() !== tallest) barCover.set(tallest);
  },
};

export function useBarInset() {
  return useSyncExternalStore(barCover.subscribe, barCover.get);
}

/** The kind of the latest response someone posted on a step, by step id. */
const stepActivity = createStore<ReadonlyMap<string, PostKind>>(new Map());

export function markStepActivity(stepId: string, kind: PostKind) {
  stepActivity.set(new Map(stepActivity.get()).set(stepId, kind));
}

export function useStepActivity() {
  return useSyncExternalStore(stepActivity.subscribe, stepActivity.get);
}
