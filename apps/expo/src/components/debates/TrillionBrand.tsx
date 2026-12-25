/**
 * The logo and name at the top of Trillion, which double as its loading sign.
 * Pulling the feed down drains their white, left to right being what remains;
 * while it reloads, ink fills the dull grey letters again and again.
 */
import type { SharedValue } from "react-native-reanimated";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { D } from "../debate/kit";
import { DebatesMark } from "./DebatesMark";

const DRY = "#48484A";

export function TrillionBrand({
  pull,
  loading,
}: {
  /** How far the feed is pulled, 0 to 1. At 1 it reloads. */
  pull: SharedValue<number>;
  loading: boolean;
}) {
  const [width, setWidth] = useState(0);
  const fill = useSharedValue(0);
  useEffect(() => {
    if (!loading) return;
    fill.value = 0;
    fill.value = withRepeat(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      -1,
    );
    return () => cancelAnimation(fill);
  }, [loading, fill]);

  const ink = useAnimatedStyle(() => ({
    width: width * (loading ? fill.value : 1 - pull.value),
  }));

  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="Trillion"
      accessibilityState={{ busy: loading }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <Name color={DRY} />
      <Animated.View style={[s.ink, width > 0 ? ink : s.full]}>
        {/* Held at full width, so the clip uncovers it rather than squeezes it. */}
        <View style={width > 0 ? { width } : null}>
          <Name color={D.text} />
        </View>
      </Animated.View>
    </View>
  );
}

function Name({ color }: { color: string }) {
  return (
    <View style={s.name}>
      <DebatesMark size={26} color={color} />
      <Text style={[s.wordmark, { color }]} maxFontSizeMultiplier={1.3}>
        Trillion
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  name: { flexDirection: "row", alignItems: "center", gap: 6 },
  wordmark: {
    fontSize: 24,
    fontWeight: "800",
    fontStyle: "italic",
    letterSpacing: -0.8,
    // Room for the italic's lean, which the clip would otherwise shave.
    paddingRight: 3,
  },
  ink: { position: "absolute", top: 0, bottom: 0, left: 0, overflow: "hidden" },
  full: { right: 0 },
});
