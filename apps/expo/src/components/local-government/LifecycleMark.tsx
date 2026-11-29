/**
 * Where a local decision stands: a pen-drawn mark, then the same fact in
 * words. Shape carries the state (filled, ring, cross), so colour never has to.
 */
import { StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import type { LifecycleMarkData, MarkTone } from "~/utils/local-government";
import { Icon } from "~/components/ui/Icon";
import { DigestPalette as P, sf, stoppedColor } from "~/styles";
import { inkBlob, inkNoise, inkStroke } from "~/utils/ink";

/** The one place a tone becomes a colour. */
const TONE_COLOR: Record<MarkTone, string> = {
  ahead: P.spark,
  settled: P.spark,
  open: P.inkOnNight,
  stopped: stoppedColor,
  quiet: P.quiet,
};

const SIZE = { row: { box: 16, radius: 5.5 }, lg: { box: 28, radius: 12 } };

export function LifecycleMark({
  mark,
  seed,
  size = "row",
}: {
  mark: LifecycleMarkData;
  seed: string;
  size?: "row" | "lg";
}) {
  const { box, radius } = SIZE[size];
  const color = TONE_COLOR[mark.tone];
  const noise = inkNoise(seed);
  const centre = { x: box / 2, y: box / 2 };
  const reach = radius * 0.8;
  const filled = mark.tone === "settled";
  return (
    <View style={s.mark}>
      <View style={{ width: box, height: box }}>
        <Svg
          width={box}
          height={box}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {mark.tone === "stopped" && size === "row" ? (
            <Path
              d={
                inkStroke(
                  { x: centre.x - reach, y: centre.y - reach },
                  { x: centre.x + reach, y: centre.y + reach },
                  noise,
                ) +
                inkStroke(
                  { x: centre.x + reach, y: centre.y - reach },
                  { x: centre.x - reach, y: centre.y + reach },
                  noise,
                )
              }
              stroke={color}
              strokeWidth={2.6}
              strokeLinecap="round"
              fill="none"
            />
          ) : (
            <Path
              d={inkBlob(centre, radius, noise)}
              fill={filled ? color : P.canvas}
              stroke={color}
              strokeWidth={1.8}
            />
          )}
        </Svg>
        {size === "lg" ? (
          <View style={s.glyph} pointerEvents="none">
            <Icon
              name={mark.icon}
              size={14}
              color={filled ? P.canvas : color}
            />
          </View>
        ) : null}
      </View>
      <Text
        style={[
          s.words,
          size === "lg" && s.wordsLarge,
          mark.tone === "stopped" && s.stopped,
        ]}
        maxFontSizeMultiplier={1.4}
      >
        {mark.words}
        {mark.when ? <Text style={s.when}>{` · ${mark.when}`}</Text> : null}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  mark: { flexDirection: "row", alignItems: "center", gap: 8 },
  glyph: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  words: {
    ...sf.semibold,
    flexShrink: 1,
    fontSize: 13,
    lineHeight: 18,
    color: P.inkOnNight,
  },
  wordsLarge: { fontSize: 16, lineHeight: 22 },
  stopped: { color: stoppedColor },
  when: { ...sf.medium, color: P.quiet },
});
