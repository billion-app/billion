/**
 * The logo and name at the top of Trillion, which double as its loading sign.
 * Their white is ink: pulling the feed down drains it from right to left, and
 * while the feed reloads it flows back into the dull grey letters.
 *
 * The liquid front is built from thin level slices of the white copy, each cut
 * at its own length, so it needs no mask or extra native module.
 */
import type { SharedValue } from "react-native-reanimated";
import { useEffect, useState } from "react";
import { PixelRatio, StyleSheet, Text, View } from "react-native";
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
const SLICES = 32;
const TAU = Math.PI * 2;

interface Liquid {
  pull: SharedValue<number>;
  /** 1 from the start of a reload until the ink has settled. */
  busy: SharedValue<number>;
  fill: SharedValue<number>;
  wave: SharedValue<number>;
}

/** How far across the ink reaches, 0 to 1, at a height `y` down the letters. */
function front(y: number, { pull, busy, fill, wave }: Liquid) {
  "worklet";
  const level = busy.value ? fill.value : 1 - pull.value;
  if (level >= 1) return 1;
  if (level <= 0) return 0;
  // Waves die away as the letters come to empty or full.
  const swell = Math.sin(Math.PI * level);
  const t = busy.value ? wave.value : pull.value * 9;
  const ripple =
    0.05 * Math.sin(y * TAU * 0.9 + t) +
    0.018 * Math.sin(y * TAU * 2.1 - t * 2);
  // Ink is thick: it hangs on in soft streaks as the rest runs off.
  const cling = (at: number, depth: number) =>
    Math.exp(-(((y - at) / depth) ** 2));
  const streaks = 0.09 * cling(0.3, 0.09) + 0.14 * cling(0.74, 0.08);
  return Math.max(0, Math.min(1, level + swell * (ripple + streaks)));
}

export function TrillionBrand({
  pull,
  loading,
}: {
  /** How far the feed is pulled, 0 to 1. At 1 it reloads. */
  pull: SharedValue<number>;
  loading: boolean;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const busy = useSharedValue(0);
  const fill = useSharedValue(1);
  const wave = useSharedValue(0);
  useEffect(() => {
    if (!loading) {
      // Top the letters up before going still.
      fill.value = withTiming(1, { duration: 350 }, (done) => {
        if (done) busy.value = 0;
      });
      return;
    }
    busy.value = 1;
    fill.value = 0;
    fill.value = withRepeat(
      withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
      -1,
    );
    wave.value = 0;
    wave.value = withRepeat(
      withTiming(TAU, { duration: 650, easing: Easing.linear }),
      -1,
    );
    return () => {
      cancelAnimation(fill);
      cancelAnimation(wave);
    };
  }, [loading, busy, fill, wave]);

  const liquid = { pull, busy, fill, wave };
  // Whole letters when still, so no seams show; slices only while it moves.
  const still = useAnimatedStyle(() => ({
    opacity: busy.value || pull.value > 0 ? 0 : 1,
  }));
  const moving = useAnimatedStyle(() => ({
    opacity: busy.value || pull.value > 0 ? 1 : 0,
  }));
  const step = size.height / SLICES;

  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="Trillion"
      accessibilityState={{ busy: loading }}
      onLayout={(e) => setSize(e.nativeEvent.layout)}
    >
      <Name color={DRY} />
      <Animated.View style={[StyleSheet.absoluteFill, still]}>
        <Name color={D.text} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, moving]}>
        {size.width > 0
          ? Array.from({ length: SLICES }, (_, i) => (
              <Slice
                key={i}
                y={(i + 0.5) / SLICES}
                top={PixelRatio.roundToNearestPixel(i * step)}
                step={step}
                width={size.width}
                height={size.height}
                liquid={liquid}
              />
            ))
          : null}
      </Animated.View>
    </View>
  );
}

function Slice({
  y,
  top,
  step,
  width,
  height,
  liquid,
}: {
  y: number;
  top: number;
  step: number;
  width: number;
  height: number;
  liquid: Liquid;
}) {
  const reach = useAnimatedStyle(() => ({
    width: width * front(y, liquid),
  }));
  return (
    // Overlaps the one below a hair, so no gap shows between them.
    <Animated.View style={[s.slice, { top, height: step + 0.5 }, reach]}>
      <View style={[s.within, { top: -top, width, height }]}>
        <Name color={D.text} />
      </View>
    </Animated.View>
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
    // Room for the italic's lean, which a slice would otherwise shave.
    paddingRight: 3,
  },
  slice: { position: "absolute", left: 0, overflow: "hidden" },
  within: { position: "absolute", left: 0 },
});
