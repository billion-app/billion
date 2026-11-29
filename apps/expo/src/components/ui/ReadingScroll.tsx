/**
 * What a reading page does as it scrolls: it shares its position, so the
 * opening picture can stretch when pulled and a gold line can show how far the
 * reader has come.
 */
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { createContext, useCallback } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { DigestPalette as P, BillReaderPalette as R } from "~/styles";
import { readingProgress } from "~/utils/reading-progress";

/** The page's vertical offset; negative while pulled past the top. */
export const ScrollOffset = createContext<SharedValue<number> | null>(null);

export function useReadingScroll() {
  const offset = useSharedValue(0);
  const progress = useSharedValue(0);
  const shown = useSharedValue(0);
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } =
        event.nativeEvent;
      offset.set(contentOffset.y);
      const next = readingProgress(
        contentOffset.y,
        contentSize.height,
        layoutMeasurement.height,
      );
      progress.set(next.progress);
      shown.set(next.shown ? 1 : 0);
    },
    [offset, progress, shown],
  );
  return { offset, progress, shown, onScroll };
}

export function ReadingProgress({
  progress,
  shown,
  top,
}: {
  progress: SharedValue<number>;
  shown: SharedValue<number>;
  /** Where the line sits, under the page's controls. */
  top: number;
}) {
  const track = useAnimatedStyle(() => ({ opacity: shown.value }));
  const fill = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.value }],
  }));
  return (
    <View
      style={[s.place, { top }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[s.track, track]}>
        <Animated.View style={[s.fill, fill]} />
      </Animated.View>
    </View>
  );
}

/**
 * A solid band behind controls that float over the page. It stays clear while
 * the opening picture is under them and fades in as the words scroll up, so
 * text never runs beneath bare buttons.
 */
export function ReadingBacking({
  offset,
  height,
  fadeFrom = 120,
  fadeTo = 240,
}: {
  offset: SharedValue<number>;
  height: number;
  fadeFrom?: number;
  fadeTo?: number;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(
      offset.value,
      [fadeFrom, fadeTo],
      [0, 1],
      Extrapolation.CLAMP,
    ),
  }));
  return (
    <Animated.View
      style={[s.backing, { height }, style]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

const s = StyleSheet.create({
  backing: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9,
    backgroundColor: R.canvas,
  },
  place: { position: "absolute", left: 20, right: 20 },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  fill: {
    height: 4,
    width: "100%",
    backgroundColor: P.spark,
    transformOrigin: "left",
  },
});
