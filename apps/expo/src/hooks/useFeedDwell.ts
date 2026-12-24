import type { ViewToken } from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

import { recordSignal } from "~/hooks/useFeedSignals";

/**
 * Times how long each question stays on screen. The props it returns go on the
 * feed's list. Leaving the screen stops every clock.
 */
export function useFeedDwell(subjectOf: (key: string) => string | null) {
  const since = useRef(new Map<string, number>());
  const lookup = useRef(subjectOf);
  useEffect(() => {
    lookup.current = subjectOf;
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
    onViewableItemsChanged: ({ changed }: { changed: ViewToken[] }) => {
      for (const { key, isViewable } of changed) {
        if (isViewable) since.current.set(key, Date.now());
        else stop(key);
      }
    },
  }));
  return props;
}
