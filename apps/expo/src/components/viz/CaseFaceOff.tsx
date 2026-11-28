import type { StyleProp, ViewStyle } from "react-native";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { DigestPalette as P, sf } from "~/styles";
import { caseSides, sideInitial } from "~/utils/case-sides";

/** A ring drawn in one pass, overshooting where the pen comes back round. */
const RING =
  "M64 7C95 6 114 30 113 60c-1 31-23 54-54 53C28 112 6 90 7 59 8 29 31 8 70 9";

function Monogram({
  letter,
  color,
  size,
}: {
  letter: string;
  color: string;
  size: number;
}) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 120 120" accessible={false}>
        <Path
          d={RING}
          fill="none"
          stroke={color}
          strokeWidth={size > 80 ? 4 : 6}
          strokeLinecap="round"
        />
      </Svg>
      <View style={s.letterWrap}>
        <Text
          allowFontScaling={false}
          style={[s.letter, { fontSize: size * 0.46, color }]}
        >
          {letter}
        </Text>
      </View>
    </View>
  );
}

/** Who against whom, for the top of a case that has no picture of its own. */
export function CaseFaceOff({ title }: { title: string }) {
  const sides = caseSides(title);
  if (!sides) return null;
  const [first, second] = sides;
  return (
    <View style={s.row} accessible accessibilityLabel={title}>
      <View style={s.side}>
        <Monogram letter={sideInitial(first)} color={P.spark} size={116} />
        <Text style={s.name} maxFontSizeMultiplier={1.4} numberOfLines={3}>
          {first}
        </Text>
      </View>
      <Text style={s.versus} allowFontScaling={false}>
        v.
      </Text>
      <View style={s.side}>
        <Monogram
          letter={sideInitial(second)}
          color={P.inkOnNight}
          size={116}
        />
        <Text style={s.name} maxFontSizeMultiplier={1.4} numberOfLines={3}>
          {second}
        </Text>
      </View>
    </View>
  );
}

/** The same two sides, set diagonally for a list thumbnail or a cover. */
export function CasePlate({
  title,
  style,
  size = 52,
}: {
  title: string;
  style?: StyleProp<ViewStyle>;
  size?: number;
}) {
  const sides = caseSides(title);
  const [first, second] = sides ?? [title, ""];
  return (
    <View style={[s.plate, style]} accessible={false}>
      <View style={{ alignSelf: sides ? "flex-start" : "center" }}>
        <Monogram letter={sideInitial(first)} color={P.spark} size={size} />
      </View>
      {sides ? (
        <View style={s.plateSecond}>
          <Monogram
            letter={sideInitial(second)}
            color={P.inkOnNight}
            size={size}
          />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  side: { flex: 1, alignItems: "center", gap: 12 },
  letterWrap: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  letter: { ...sf.heavy },
  versus: {
    ...sf.boldItalic,
    paddingTop: 34,
    fontSize: 40,
    color: P.quiet,
  },
  name: {
    ...sf.bold,
    fontSize: 18,
    lineHeight: 23,
    textAlign: "center",
    color: P.inkOnNight,
  },
  plate: { justifyContent: "center", padding: 4 },
  plateSecond: { alignSelf: "flex-end", marginTop: -10 },
});
