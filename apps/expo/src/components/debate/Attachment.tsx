/**
 * What a claim carries between its words and its moves: the writer's chart,
 * with where its numbers come from, or a poll readers can answer. A poll shows
 * its result only after you choose, and counts for nothing in the argument.
 */
import { useEffect } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import type { DebateClaim } from "~/hooks/useDebate";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { D, Glyph } from "./parts";

/** Two neutral bars: a comparison's numbers are not the question's answers. */
const BARS = [D.text, D.faded] as const;

/** A result bar that grows to its share. */
function PollFill({ share, picked }: { share: number; picked: boolean }) {
  const grown = useSharedValue(0);
  useEffect(() => {
    grown.value = withTiming(share, { duration: 420 });
  }, [grown, share]);
  const width = useAnimatedStyle(() => ({ width: `${grown.value}%` }));
  return <Reanimated.View style={[s.fill, picked && s.fillPicked, width]} />;
}

export function Attachment({
  claim,
  onVote,
}: {
  claim: DebateClaim;
  onVote: (option: number) => void;
}) {
  const { t, formatNumber } = useAppTranslation();
  const attachment = claim.attachment;
  if (!attachment) return null;

  if (attachment.type === "poll") {
    const shares = claim.poll?.shares;
    return (
      <View style={s.poll}>
        {attachment.options.map((option, index) => {
          const picked = claim.poll?.choice === index;
          const share = shares?.[index];
          return (
            <Pressable
              key={option}
              style={({ pressed }) => [s.option, pressed && { opacity: 0.6 }]}
              onPress={() => onVote(index)}
              accessibilityRole="button"
              accessibilityState={{ selected: picked }}
              accessibilityLabel={
                share === undefined ? option : `${option}. ${share}%`
              }
              testID={`debate-poll-${claim.id}-${index}`}
            >
              {share === undefined ? null : (
                // Its own full-size layer, so 100% reaches past the padding.
                <View style={StyleSheet.absoluteFill}>
                  <PollFill share={share} picked={picked} />
                </View>
              )}
              <Text style={s.optionText} numberOfLines={2}>
                {option}
              </Text>
              {picked ? (
                <Glyph name="checked" size={15} color={D.name} />
              ) : null}
              {share === undefined ? null : (
                <Text style={s.share}>{share}%</Text>
              )}
            </Pressable>
          );
        })}
      </View>
    );
  }

  const total = attachment.rows.reduce((sum, row) => sum + row.value, 0);
  const shown = (value: number) =>
    `${formatNumber(value)}${attachment.unit ?? ""}`;
  return (
    <View style={s.compare}>
      <Text style={s.title}>{attachment.title}</Text>
      <View style={s.numbers}>
        {attachment.rows.map((row, index) => (
          <View
            key={row.label}
            style={[s.side, index === 1 && s.right]}
            accessible
            accessibilityLabel={`${row.label}: ${shown(row.value)}`}
          >
            <Text style={[s.number, { color: BARS[index] }]} numberOfLines={1}>
              {shown(row.value)}
            </Text>
            <Text style={s.label} numberOfLines={1}>
              {row.label}
            </Text>
          </View>
        ))}
      </View>
      {/* One line split in proportion; equal halves when both are zero. */}
      <View style={s.split}>
        {attachment.rows.map((row, index) => (
          <View
            key={row.label}
            style={[
              s.part,
              { flex: total ? row.value / total : 1 },
              { backgroundColor: BARS[index] },
            ]}
          />
        ))}
      </View>
      <Pressable
        style={s.cite}
        onPress={() => void Linking.openURL(attachment.source)}
        hitSlop={6}
        accessibilityRole="link"
      >
        <Glyph name="link" size={13} color={D.soft} />
        <Text style={s.source} numberOfLines={1}>
          {new URL(attachment.source).hostname.replace(/^www\./, "")} ·{" "}
          {t("debate.chart.unchecked")}
        </Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  poll: { marginTop: 12, gap: 8 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: D.line,
    overflow: "hidden",
    minHeight: 44,
    paddingHorizontal: 14,
  },
  fill: {
    height: "100%",
    backgroundColor: "#26282B",
  },
  fillPicked: { backgroundColor: "#3A3B40" },
  optionText: { ...sf.semibold, flex: 1, fontSize: 15, color: D.name },
  share: { ...sf.semibold, fontSize: 15, color: D.name },
  compare: { gap: 10, marginTop: 12 },
  title: { ...sf.medium, fontSize: 15, lineHeight: 20, color: D.text },
  numbers: { flexDirection: "row", justifyContent: "space-between", gap: 16 },
  side: { flexShrink: 1 },
  right: { alignItems: "flex-end" },
  number: { ...sf.semibold, fontSize: 20, lineHeight: 25 },
  label: { ...sf.medium, fontSize: 13, color: D.soft },
  split: { flexDirection: "row", gap: 3, height: 6 },
  part: { minWidth: 6, borderRadius: 3 },
  cite: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    minHeight: 20,
  },
  source: { ...sf.medium, flexShrink: 1, fontSize: 13, color: D.soft },
});
