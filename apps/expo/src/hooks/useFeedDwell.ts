import type { ViewToken } from "react-native";
import { useCallback, useInsertionEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

import { recordSignal } from "~/hooks/useFeedSignals";

/**
 * Times how long each question stays on screen. The props it returns go on the
 * feed's list. Leaving the screen stops every clock.
 */
export function useFeedDwell(
  subjectOf: (key: string) => string | null,
  /** Told when a question leaves, with the furthest row then on screen. */
  onLeft: (furthest: number) => void,
) {
  const since = useRef(new Map<string, number>());
  const lookup = useRef(subjectOf);
  const left = useRef(onLeft);
  // The list reports what it shows from its own commit, before the screen's
  // effects and layout effects run. A handler from the render before would map
  // those rows onto the old order and pin it back in place, and the two orders
  // would swap forever. Insertion effects run first.
  useInsertionEffect(() => {
    lookup.current = subjectOf;
    left.current = onLeft;
  });
  const stop = useCallback((key: string) => {
    const start = since.current.get(key);
    since.current.delete(key);
    const subject = lookup.current(key);
    if (start !== undefined && subject)
      recordSignal({ kind: "dwell", key, subject, ms: Date.now() - start });
  }, []);
  useFocusEffect(
    useCallback(() => {
      const clocks = since.current;
      const now = Date.now();
      for (const key of clocks.keys()) clocks.set(key, now);
      return () => {
        for (const key of [...clocks.keys()]) stop(key);
      };
    }, [stop]),
  );
  // A list refuses a changed handler, so these are made once.
  const [props] = useState(() => ({
    viewabilityConfig: { itemVisiblePercentThreshold: 60 },
    onViewableItemsChanged: ({
      viewableItems,
      changed,
    }: {
      viewableItems: ViewToken[];
      changed: ViewToken[];
    }) => {
      for (const { key, isViewable } of changed) {
        if (isViewable) since.current.set(key, Date.now());
        else stop(key);
      }
      if (changed.some((token) => !token.isViewable))
        left.current(Math.max(0, ...viewableItems.map((v) => v.index ?? 0)));
    },
  }));
  return props;
}
