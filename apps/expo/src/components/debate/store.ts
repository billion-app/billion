/**
 * Small app-wide stores the debate screens share across routes: the toast on
 * screen, one-tap answers waiting out their Undo window, and which steps
 * someone just answered (so the steps view can show it when you return).
 */
import { useSyncExternalStore } from "react";

import type { PostKind, Resolution } from "@acme/validators";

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

/** One-tap answers the viewer has made but not yet sent, or that are sending. */
const pending = createStore<
  ReadonlyMap<string, Exclude<Resolution, "answered">>
>(new Map());

export const pendingResolutions = {
  get: (requestId: string) => pending.get().get(requestId),
  set(requestId: string, resolution: Exclude<Resolution, "answered"> | null) {
    const next = new Map(pending.get());
    if (resolution) next.set(requestId, resolution);
    else next.delete(requestId);
    pending.set(next);
  },
};

export function usePendingResolutions() {
  return useSyncExternalStore(pending.subscribe, pending.get);
}

/** The kind of the latest response someone posted on a step, by step id. */
const stepActivity = createStore<ReadonlyMap<string, PostKind>>(new Map());

export function markStepActivity(stepId: string, kind: PostKind) {
  stepActivity.set(new Map(stepActivity.get()).set(stepId, kind));
}

export function useStepActivity() {
  return useSyncExternalStore(stepActivity.subscribe, stepActivity.get);
}
