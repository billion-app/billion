/**
 * One part of your profile as a button that shows or hides it from others.
 * Shown, it is the real tile. Hidden, it sinks to a dashed outline with an
 * eye-slash and its name, and keeps its place so the layout reads as a map.
 */
import type { ReactNode } from "react";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  D,
  DebateSymbol,
  DURATION,
  EASE_OUT,
  haptic,
  PressScale,
} from "../kit";
import { TILE_RADIUS } from "./sections";

export function VisibilityTile({
  shown,
  name,
  hiddenLabel,
  onToggle,
  children,
}: {
  shown: boolean;
  /** The part's name for a screen reader: "Karma". */
  name: string;
  /** The words on the hidden outline, matching the tile's own label. */
  hiddenLabel: string;
  onToggle: () => void;
  children: ReactNode;
}) {
  const { t } = useAppTranslation();
  // The fade stays under Reduce Motion; the spring that lifts the tile
  // back up does not.
  const level = useSharedValue(shown ? 1 : 0);
  const lift = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    level.value = withTiming(shown ? 1 : 0, {
      duration: DURATION.enter,
      easing: EASE_OUT,
      reduceMotion: ReduceMotion.Never,
    });
    lift.value = withSpring(shown ? 1 : 0, {
      duration: 420,
      dampingRatio: shown ? 0.62 : 1,
      reduceMotion: ReduceMotion.System,
    });
  }, [shown, level, lift]);
  // One state leaves in the first half and the other arrives in the second,
  // so the dashed outline and the real tile are never both legible at once.
  const real = useAnimatedStyle(() => ({
    opacity: interpolate(level.value, [0.5, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ scale: 0.93 + 0.07 * lift.value }],
  }));
  const outline = useAnimatedStyle(() => ({
    opacity: interpolate(level.value, [0, 0.5], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <PressScale
      style={styles.button}
      scaleTo={0.97}
      onPress={() => {
        haptic.tap();
        onToggle();
      }}
      accessibilityRole="button"
      accessibilityLabel={t(
        shown ? "karma.settings.shownTo" : "karma.settings.hiddenFrom",
        { name },
      )}
      accessibilityHint={t(
        shown ? "karma.settings.tapToHide" : "karma.settings.tapToShow",
      )}
      accessibilityState={{ selected: shown }}
    >
      <Animated.View style={[styles.outline, outline]}>
        <View style={styles.hiddenMark}>
          <DebateSymbol name="eye.slash" size={20} color={D.muted} />
          <Text style={styles.hiddenMarkText} maxFontSizeMultiplier={1.6}>
            {t("karma.settings.markerHidden")}
          </Text>
        </View>
        <Text style={styles.hiddenLabel} numberOfLines={3}>
          {hiddenLabel}
        </Text>
      </Animated.View>
      <Animated.View style={[styles.real, real]} pointerEvents="none">
        {children}
      </Animated.View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  button: { flexGrow: 1 },
  real: { flexGrow: 1 },
  outline: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: TILE_RADIUS,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#3A3A3C",
    padding: 16,
    gap: 8,
    justifyContent: "center",
  },
  hiddenMark: { flexDirection: "row", alignItems: "center", gap: 6 },
  hiddenMarkText: { color: D.muted, fontSize: 13, fontWeight: "600" },
  hiddenLabel: { color: D.muted, fontSize: 15, lineHeight: 20 },
});
