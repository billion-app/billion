/**
 * Who a bill could touch, sorted by how. Each kind of effect is said once, as a
 * heading, and its groups hang from the line beneath it. The line is dashed
 * when the effect is not known yet.
 */
import { StyleSheet, Text, View } from "react-native";
import Svg, { Line } from "react-native-svg";

import type { BillBriefData } from "./BillBrief";
import { useLanguage } from "~/hooks/useLanguage";
import { BillReaderPalette as R, sf } from "~/styles";
import { DIRECTION_SIGNS } from "./AffectedDetail";
import { DIRECTIONS } from "./change-kinds";
import { Icon } from "./Icon";
import { ReaderPressable } from "./ReaderPressable";

type Direction = BillBriefData["affected"][number]["direction"];

const ORDER: readonly Direction[] = ["gains", "loses", "mixed", "unclear"];

export function AffectedGroups({
  affected,
  selected,
  onSelect,
}: {
  affected: BillBriefData["affected"];
  selected: number | null;
  /** Receives the group's place in the brief. */
  onSelect: (index: number) => void;
}) {
  const { t } = useLanguage();
  return ORDER.map((direction) => {
    const groups = affected
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.direction === direction);
    if (!groups.length) return null;
    const { color, label } = DIRECTIONS[direction];
    return (
      <View key={direction} style={s.kind}>
        <View style={s.head}>
          <View
            style={[s.disc, { backgroundColor: color }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Text style={s.sign} allowFontScaling={false}>
              {DIRECTION_SIGNS[direction]}
            </Text>
          </View>
          <Text style={[s.label, { color }]} accessibilityRole="header">
            {t(label)}
          </Text>
        </View>
        <View>
          <Svg width={3} height="100%" style={s.spine}>
            <Line
              x1={1.5}
              y1={0}
              x2={1.5}
              y2="100%"
              stroke={color}
              strokeWidth={3}
              strokeDasharray={direction === "unclear" ? "7 8" : undefined}
            />
          </Svg>
          {groups.map(({ item, index }) => {
            const takeaway = item.takeaway?.replaceAll("**", "").trim();
            return (
              <ReaderPressable
                key={index}
                style={s.group}
                onPress={() => onSelect(index)}
                accessibilityRole="button"
                accessibilityState={{ selected: selected === index }}
                accessibilityLabel={[item.group, t(label), takeaway]
                  .filter(Boolean)
                  .join(". ")}
                testID={"overview-person-" + index}
              >
                <View style={s.words}>
                  <Text style={s.name}>{item.group}</Text>
                  {takeaway ? (
                    <Text style={s.takeaway} numberOfLines={2}>
                      {takeaway}
                    </Text>
                  ) : null}
                </View>
                <Icon name="chevR" size={18} color={color} />
              </ReaderPressable>
            );
          })}
        </View>
      </View>
    );
  });
}

const DISC = 40;

const s = StyleSheet.create({
  kind: { marginTop: 28 },
  head: { flexDirection: "row", alignItems: "center", gap: 14 },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  sign: { ...sf.heavy, fontSize: 25, lineHeight: 30, color: "#000000" },
  label: { ...sf.heavy, flex: 1, fontSize: 20, lineHeight: 25 },
  spine: { position: "absolute", top: 0, bottom: 0, left: DISC / 2 - 1.5 },
  group: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
    paddingTop: 16,
    paddingLeft: DISC + 14,
  },
  words: { flex: 1, gap: 4 },
  name: {
    ...sf.bold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.3,
    color: R.text,
  },
  takeaway: {
    ...sf.regular,
    fontSize: 16,
    lineHeight: 23,
    color: R.reading,
  },
});
