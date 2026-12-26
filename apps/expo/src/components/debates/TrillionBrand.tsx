/**
 * The logo and name at the top of Trillion, which double as its loading sign.
 * Pulling the feed down unwrites them: each stroke draws back the way a pen
 * made it, from the last letter to the nib. Loading writes them again.
 */
import type { SharedValue } from "react-native-reanimated";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { G, Path } from "react-native-svg";

import { D } from "../debate/kit";
import { NIB } from "./DebatesMark";

const DRY = "#333336";
const HEIGHT = 30;
const BOX = { width: 228, height: 48 };

interface Stroke {
  d: string;
  length: number;
}

/** How much of the writing the nib takes: its bar first, then down to the point. */
const BAR = 42;
const BODY = 34;
/** The nib is drawn in a 48 box; the bar is everything above this line. */
const UNDER_BAR = 15;

/** "Trillion" in single pen strokes, in the order a hand would make them. */
export const LETTERS: Stroke[] = [
  { d: "M2 6H27", length: 25 },
  { d: "M15 6V40", length: 34 },
  { d: "M36 40V19", length: 21 },
  { d: "M36 28C37 21 42 18 48 19", length: 17.0 },
  { d: "M58 19V40", length: 21 },
  { d: "M59 8V8.5", length: 0.5 },
  { d: "M71 5V40", length: 35 },
  { d: "M84 5V40", length: 35 },
  { d: "M97 19V40", length: 21 },
  { d: "M98 8V8.5", length: 0.5 },
  {
    d: "M122 18C114 18 109 23 109 30C109 36 114 41 120 41C128 41 133 36 133 29C133 23 128 18 122 18",
    length: 74.3,
  },
  { d: "M145 40V19", length: 21 },
  { d: "M145 28C147 21 151 18 156 19C162 20 164 24 164 30V40", length: 41.0 },
];

const sum = (strokes: Stroke[]) => strokes.reduce((n, s) => n + s.length, 0);
/** The order everything is written in, with where each stroke begins. */
const TOTAL = BAR + BODY + sum(LETTERS);
const place = (strokes: Stroke[], from: number) =>
  strokes.map((s, i) => ({ ...s, start: from + sum(strokes.slice(0, i)) }));
const WORD_STROKES = place(LETTERS, BAR + BODY);

const Ink = Animated.createAnimatedComponent(Path);

interface Progress {
  pull: SharedValue<number>;
  /** 1 from the start of a reload until the writing has finished. */
  busy: SharedValue<number>;
  fill: SharedValue<number>;
}

/** How much of the stretch from `start`, `length` long, has been written. */
function written(
  { pull, busy, fill }: Progress,
  start: number,
  length: number,
) {
  "worklet";
  const level = busy.get() ? fill.get() : 1 - pull.get();
  return Math.max(0, Math.min(1, (level * TOTAL - start) / length));
}

/** The white nib, uncovered by a window that opens along the bar or downwards. */
function NibInk({
  part,
  progress,
}: {
  part: "bar" | "body";
  progress: Progress;
}) {
  const unit = HEIGHT / BOX.height;
  const size = 48 * unit;
  const top = part === "bar" ? 0 : UNDER_BAR * unit;
  const window = useAnimatedStyle(() =>
    part === "bar"
      ? { width: size * written(progress, 0, BAR), height: UNDER_BAR * unit }
      : {
          width: size,
          height: (size - top) * written(progress, BAR, BODY),
        },
  );
  return (
    <Animated.View
      style={[
        { position: "absolute", left: 0, top, overflow: "hidden" },
        window,
      ]}
    >
      <Svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        style={{ position: "absolute", left: 0, top: -top }}
      >
        <Path d={NIB} fill={D.text} fillRule="evenodd" />
      </Svg>
    </Animated.View>
  );
}

function Written({
  stroke,
  width,
  color,
  progress,
}: {
  stroke: Stroke & { start: number };
  width: number;
  color: string;
  progress: Progress;
}) {
  const { d, length, start } = stroke;
  const props = useAnimatedProps(() => {
    const done = written(progress, start, length);
    return {
      strokeDashoffset: length * (1 - done),
      // A round cap would otherwise leave a dot where nothing is written yet.
      strokeOpacity: done > 0 ? 1 : 0,
    };
  });
  return (
    <Ink
      d={d}
      animatedProps={props}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={[length, length + width]}
      fill="none"
    />
  );
}

/** Leans the upright strokes into an italic, to the right of the nib. */
const SLANT = "translate(62 3) skewX(-10)";

export function TrillionBrand({
  pull,
  loading,
}: {
  /** How far the feed is pulled, 0 to 1. At 1 it reloads. */
  pull: SharedValue<number>;
  loading: boolean;
}) {
  const busy = useSharedValue(0);
  const fill = useSharedValue(1);
  useEffect(() => {
    if (!loading) {
      // Finish the writing before going still.
      fill.set(
        withTiming(1, { duration: 450 }, (done) => {
          if (done) busy.set(0);
        }),
      );
      return;
    }
    busy.set(1);
    fill.set(0);
    fill.set(
      withRepeat(
        withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
        -1,
      ),
    );
    return () => cancelAnimation(fill);
  }, [loading, busy, fill]);

  const progress = { pull, busy, fill };
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="Trillion"
      accessibilityState={{ busy: loading }}
    >
      <Svg
        width={(HEIGHT * BOX.width) / BOX.height}
        height={HEIGHT}
        viewBox={`0 0 ${BOX.width} ${BOX.height}`}
      >
        <Path d={NIB} fill={DRY} fillRule="evenodd" />
        <G transform={SLANT}>
          {LETTERS.map((stroke) => (
            <Path
              key={stroke.d}
              d={stroke.d}
              stroke={DRY}
              strokeWidth={7}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
          {WORD_STROKES.map((stroke) => (
            <Written
              key={stroke.d}
              stroke={stroke}
              width={7}
              color={D.text}
              progress={progress}
            />
          ))}
        </G>
      </Svg>
      <NibInk part="bar" progress={progress} />
      <NibInk part="body" progress={progress} />
    </View>
  );
}
