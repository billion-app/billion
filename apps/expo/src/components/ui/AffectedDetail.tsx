/**
 * One group, up close: the kind of effect as a large emblem, then one idea at a
 * time down a line. A percentage is drawn as the share it is, and a sum of
 * money is set large, always next to the sentence it came from.
 */
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";

import type { BillBriefData } from "./BillBrief";
import type { EffectFigure } from "~/utils/effect-points";
import { useLanguage } from "~/hooks/useLanguage";
import { BillReaderPalette as R, sf } from "~/styles";
import { effectPoints } from "~/utils/effect-points";
import { DIRECTIONS } from "./change-kinds";
import { ReaderText } from "./ReaderText";

type Group = BillBriefData["affected"][number];

export const DIRECTION_SIGNS: Record<Group["direction"], string> = {
  gains: "+",
  loses: "−",
  mixed: "±",
  unclear: "?",
};

const RING = 132;
const STROKE = 18;

/** The share of a whole, as a ring filled that far. */
function Share({
  value,
  text,
  color,
}: {
  value: number;
  text: string;
  color: string;
}) {
  const radius = (RING - STROKE) / 2;
  const around = 2 * Math.PI * radius;
  return (
    <View
      style={s.share}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={RING} height={RING}>
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth={STROKE}
        />
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={STROKE}
          strokeDasharray={[(around * value) / 100, around]}
          rotation={-90}
          origin={`${RING / 2}, ${RING / 2}`}
        />
      </Svg>
      <Text style={s.shareText} allowFontScaling={false}>
        {text}
      </Text>
    </View>
  );
}

function Figure({ figure, color }: { figure: EffectFigure; color: string }) {
  if (figure.kind === "percent")
    return <Share value={figure.value} text={figure.text} color={color} />;
  return (
    <Text
      style={[s.money, { color }]}
      maxFontSizeMultiplier={1.2}
      numberOfLines={1}
      adjustsFontSizeToFit
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {figure.text}
    </Text>
  );
}

export function AffectedDetail({
  group,
  terms,
}: {
  group: Group;
  terms: BillBriefData["terms"];
}) {
  const { t } = useLanguage();
  const { color, label } = DIRECTIONS[group.direction];
  const points = effectPoints(group.effect);
  const dashed = group.direction === "unclear";

  return (
    <View>
      <View style={s.emblemRow}>
        <View
          style={[s.emblem, { backgroundColor: color }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text style={s.sign} allowFontScaling={false}>
            {DIRECTION_SIGNS[group.direction]}
          </Text>
        </View>
        <Text style={[s.direction, { color }]}>{t(label)}</Text>
      </View>

      {points.map((point, index) => (
        <View key={index} style={s.point}>
          <View
            style={s.rail}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <View style={[s.node, { borderColor: color }]}>
              <Text style={[s.number, { color }]} allowFontScaling={false}>
                {index + 1}
              </Text>
            </View>
            {index < points.length - 1 ? (
              <Svg width={3} style={s.thread}>
                <Line
                  x1={1.5}
                  y1={0}
                  x2={1.5}
                  y2="100%"
                  stroke={color}
                  strokeWidth={3}
                  strokeDasharray={dashed ? "7 8" : undefined}
                />
              </Svg>
            ) : null}
          </View>
          <View style={s.words}>
            {point.figure ? (
              <Figure figure={point.figure} color={color} />
            ) : null}
            <ReaderText text={point.text} terms={terms} style={s.text} />
          </View>
        </View>
      ))}
    </View>
  );
}

const NODE = 40;

const s = StyleSheet.create({
  emblemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 30,
  },
  emblem: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  sign: { ...sf.heavy, fontSize: 46, lineHeight: 54, color: "#000000" },
  direction: {
    ...sf.heavy,
    flex: 1,
    fontSize: 27,
    lineHeight: 32,
    letterSpacing: -0.6,
  },
  point: { flexDirection: "row", gap: 16 },
  rail: { width: NODE, alignItems: "center" },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  number: { ...sf.heavy, fontSize: 18 },
  thread: { flex: 1, marginVertical: 4 },
  words: { flex: 1, paddingTop: 6, paddingBottom: 30, gap: 14 },
  share: {
    width: RING,
    height: RING,
    alignItems: "center",
    justifyContent: "center",
  },
  shareText: {
    ...sf.heavy,
    position: "absolute",
    fontSize: 34,
    letterSpacing: -1,
    color: R.text,
  },
  money: { ...sf.heavy, fontSize: 46, lineHeight: 52, letterSpacing: -1.5 },
  text: { fontSize: 19, lineHeight: 28 },
});
