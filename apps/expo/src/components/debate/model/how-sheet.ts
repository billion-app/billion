/** Whether the What Agree is sheet is open, and the tap waiting on it. */
import { useSyncExternalStore } from "react";

/** The Agree or Disagree that opened the sheet; recorded when it closes. */
export interface WaitingTap {
  postId: string;
  holds: boolean;
}

type Shown = { tap: WaitingTap | null } | null;

let shown: Shown = null;
const listeners = new Set<() => void>();
const set = (next: Shown) => {
  shown = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const debateHow = {
  /** Opens the sheet; with a tap, that tap waits until the sheet closes. */
  open: (tap: WaitingTap | null = null) => set({ tap }),
  close: () => set(null),
};

export function useDebateHow(): Shown {
  return useSyncExternalStore(subscribe, () => shown);
}
