/**
 * The one switch between a tab screen's scrolling and the tab bar above it.
 */
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { useCallback, useRef, useSyncExternalStore } from "react";

import { SCROLL_START, trackScroll } from "~/utils/tab-bar-minimize";

let minimized = false;
/** Counts the times the reader asked for the whole bar by touching it. */
let reopened = 0;
const listeners = new Set<() => void>();

export function setTabBarMinimized(next: boolean) {
  if (next === minimized) return;
  minimized = next;
  listeners.forEach((listener) => listener());
}

/**
 * Brings the whole bar back on request. Scrolling has to travel afresh before
 * it can shrink the bar again, so it does not snap shut under the finger.
 */
export function expandTabBar() {
  reopened += 1;
  setTabBarMinimized(false);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const read = () => minimized;

export function useTabBarMinimized() {
  return useSyncExternalStore(subscribe, read, read);
}

/**
 * Give this to a tab screen's `onScroll`, with `scrollEventThrottle={16}`, so
 * the bar can make way for the page.
 */
export function useTabBarScroll() {
  const track = useRef(SCROLL_START);
  const seen = useRef(reopened);
  return useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    if (seen.current !== reopened) {
      seen.current = reopened;
      track.current = { y: contentOffset.y, travel: 0 };
    }
    const next = trackScroll(track.current, minimized, {
      y: contentOffset.y,
      contentHeight: contentSize.height,
      viewHeight: layoutMeasurement.height,
    });
    track.current = next.track;
    setTabBarMinimized(next.minimized);
  }, []);
}
