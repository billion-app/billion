/**
 * The logo and name at the top of Trillion, which double as its loading sign.
 * Their white is ink: pulling the feed down drains it, and while the feed
 * reloads it pours back into the dull grey letters.
 *
 * The liquid surface is built from thin upright slices of the white copy, each
 * cut at its own height, so it needs no mask or extra native module.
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
const SLICES = 72;
const TAU = Math.PI * 2;

interface Liquid {
  pull: SharedValue<number>;
  /** 1 from the start of a reload until the ink has settled. */
  busy: SharedValue<number>;
  fill: SharedValue<number>;
  wave: SharedValue<number>;
}

/** How high the ink stands, 0 to 1, at a point `x` of the way across. */
function surface(x: number, { pull, busy, fill, wave }: Liquid) {
  "worklet";
  const level = busy.value ? fill.value : 1 - pull.value;
  if (level >= 1) return 1;
  if (level <= 0) return 0;
  // Waves die away as the letters come to empty or full.
  const swell = Math.sin(Math.PI * level);
  const t = busy.value ? wave.value : pull.value * 9;
  const ripple =
    0.16 * Math.sin(x * TAU * 1.2 + t) + 0.05 * Math.sin(x * TAU * 2.6 - t * 2);
  // Ink is thick: it hangs on in soft humps as the rest runs off.
  const cling = (at: number, width: number) =>
    Math.exp(-(((x - at) / width) ** 2));
  const tongues =
    0.18 * cling(0.14, 0.08) +
    0.12 * cling(0.52, 0.11) +
    0.2 * cling(0.86, 0.07);
  return Math.max(0, Math.min(1, level + swell * (ripple + tongues)));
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
  const step = size.width / SLICES;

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
                x={(i + 0.5) / SLICES}
                left={PixelRatio.roundToNearestPixel(i * step)}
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
  x,
  left,
  step,
  width,
  height,
  liquid,
}: {
  x: number;
  left: number;
  step: number;
  width: number;
  height: number;
  liquid: Liquid;
}) {
  const level = useAnimatedStyle(() => ({
    height: height * surface(x, liquid),
  }));
  return (
    // Overlaps its neighbour a hair, so no gap shows between them.
    <Animated.View style={[s.slice, { left, width: step + 0.7 }, level]}>
      <View style={[s.within, { left: -left, width, height }]}>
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
  slice: { position: "absolute", bottom: 0, overflow: "hidden" },
  within: { position: "absolute", bottom: 0 },
});
