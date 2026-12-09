/**
 * The karma total: points to show off (owner, Dec 8). Tapping it opens how
 * karma is earned. It never ranks anyone (K2, K6).
 */
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { KARMA_POINTS } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  D,
  DebateSymbol,
  DURATION,
  EASE_OUT,
  enterRow,
  exitRow,
  haptic,
  listLayout,
  PressScale,
  RollingCount,
  SYMBOL,
} from "../kit";

const RULES = Object.keys(KARMA_POINTS) as (keyof typeof KARMA_POINTS)[];

export function KarmaTotal({ value }: { value: number }) {
  const { t, formatNumber } = useAppTranslation();
  const [open, setOpen] = useState(false);
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withTiming(open ? 1 : 0, {
      duration: DURATION.small,
      easing: EASE_OUT,
    });
  }, [open, turn]);
  const chevron = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.value * 90}deg` }],
  }));

  return (
    <Animated.View layout={listLayout}>
      <PressScale
        style={styles.total}
        scaleTo={0.96}
        onPress={() => {
          haptic.tap();
          setOpen((o) => !o);
        }}
        accessibilityRole="button"
        accessibilityLabel={t("karma.profile.karmaSpoken", { count: value })}
        accessibilityHint={t("karma.profile.karmaHint")}
        accessibilityState={{ expanded: open }}
      >
        <RollingCount
          value={value}
          format={(n) => formatNumber(n)}
          style={styles.number}
        />
        <Text style={styles.word}>{t("karma.profile.karma")}</Text>
        <Animated.View style={chevron}>
          <DebateSymbol name={SYMBOL.chevron} color={D.muted} size={14} />
        </Animated.View>
      </PressScale>
      {open ? (
        <Animated.View
          entering={enterRow}
          exiting={exitRow}
          style={styles.how}
          accessibilityLiveRegion="polite"
        >
          <Text style={styles.howTitle} accessibilityRole="header">
            {t("karma.profile.howTitle")}
          </Text>
          {RULES.map((rule) => {
            const points = KARMA_POINTS[rule];
            const text = t(`karma.profile.earn.${rule}`);
            return (
              <View
                key={rule}
                style={styles.rule}
                accessible
                accessibilityLabel={`${text}: ${t("karma.profile.pointsSpoken", { count: points })}`}
              >
                <Text style={styles.ruleText}>{text}</Text>
                <Text style={styles.points}>
                  {t("karma.profile.points", { count: points })}
                </Text>
              </View>
            );
          })}
          <Text style={styles.howNote}>{t("karma.profile.howNote")}</Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  total: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    minHeight: 44,
  },
  number: {
    color: D.text,
    fontSize: 44,
    fontWeight: "800",
    letterSpacing: -1,
    fontVariant: ["tabular-nums"],
  },
  word: { color: D.muted, fontSize: 20, marginTop: 8 },
  how: {
    marginTop: 12,
    backgroundColor: D.card,
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  howTitle: { color: D.text, fontSize: 16, fontWeight: "700" },
  rule: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  ruleText: { flex: 1, color: D.text, fontSize: 15, lineHeight: 20 },
  points: {
    color: D.accent,
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  howNote: { color: D.muted, fontSize: 14, lineHeight: 19 },
});
