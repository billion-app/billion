/**
 * The place the reader chose, shared by every screen that shows it: picking
 * one in a header updates the others at once.
 */
import { useCallback, useSyncExternalStore } from "react";

import type { ContentJurisdiction } from "~/utils/jurisdiction";
import { preferenceStorage } from "~/utils/client-storage";
import { isContentJurisdiction } from "~/utils/jurisdiction";

const JURISDICTION_KEY = "content_jurisdiction";

const listeners = new Set<() => void>();

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

function read(): ContentJurisdiction {
  const stored = preferenceStorage.getItem(JURISDICTION_KEY);
  return isContentJurisdiction(stored) ? stored : "federal";
}

export function useContentJurisdiction() {
  const jurisdiction = useSyncExternalStore(subscribe, read, read);

  const setJurisdiction = useCallback((next: ContentJurisdiction) => {
    preferenceStorage.setItem(JURISDICTION_KEY, next);
    for (const notify of listeners) notify();
  }, []);

  return { jurisdiction, setJurisdiction };
}
