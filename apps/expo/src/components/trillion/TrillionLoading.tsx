import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { Icon } from "~/components/ui/Icon";
import { accent } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";

/**
 * Placeholders shaped like the reader's main case: the AI notice, the question,
 * what the measure does, the tabs, the views and the first rows. Keep the same
 * column width and reserve the main case's typical heights.
 */
export function TrillionLoading({
  number,
  electionDate,
  notice = true,
  onBack,
  showHeader = true,
}: {
  number?: string;
  electionDate?: string;
  notice?: boolean;
  onBack: () => void;
  showHeader?: boolean;
}) {
  const { t: tx, locale: appLocale } = useAppTranslation();

  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withTiming(0.55, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    return () => cancelAnimation(pulse);
  }, [pulse, reduceMotion]);
  const fade = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <View style={s.screen}>
      {showHeader && (
        <View style={s.header}>
          <Pressable
            style={s.back}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={tx("Back")}
            hitSlop={8}
          >
            <Icon name="chevL" size={20} color="#FFFFFF" />
          </Pressable>
          <View style={s.identity}>
            <Text style={s.eyebrow}>
              {electionDate
                ? tx("California · {value1}", {
                    value1: new Date(
                      `${electionDate}T12:00:00Z`,
                    ).toLocaleDateString(appLocale, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      timeZone: "UTC",
                    }),
                  })
                : tx("California")}
            </Text>
            <Text style={s.headerTitle}>
              {tx("Proposition {value1} · The debate", {
                value1: number ?? "",
              })}
            </Text>
          </View>
        </View>
      )}
      <Animated.View
        style={[s.stack, fade]}
        accessible
        accessibilityLabel={tx("Loading proposition")}
        accessibilityRole="progressbar"
        accessibilityState={{ busy: true }}
      >
        {notice && <View style={s.notice} />}
        <View style={s.titleBlock}>
          <View style={[s.title, { width: "78%" }]} />
          <View style={[s.title, { width: "52%" }]} />
        </View>
        <View style={s.summary}>
          <View style={s.line} />
          <View style={[s.line, { width: "60%" }]} />
        </View>
        <View style={s.tabs}>
          <View style={[s.pill, { width: 84 }]} />
          <View style={[s.pill, { width: 96 }]} />
          <View style={[s.pill, { width: 120 }]} />
        </View>
        <View style={s.views} />
        {[0, 1, 2].map((row) => (
          <View key={row} style={s.row}>
            <View style={[s.line, { width: "70%" }]} />
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

// Colors are the reader's: black page, gray lines for text, hairlines between.
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000", overflow: "hidden" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 12,
    paddingBottom: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 99,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1C1C1E",
  },
  identity: { flex: 1, minWidth: 0 },
  eyebrow: {
    ...sf.semibold,
    fontSize: 13,
    lineHeight: 17,
    color: accent.main,
  },
  headerTitle: {
    ...sf.heavy,
    fontSize: 17,
    lineHeight: 20.4,
    color: "#FFFFFF",
  },
  stack: { gap: 14, paddingTop: 12, paddingHorizontal: 16 },
  notice: {
    height: 17,
    width: "66%",
    marginVertical: 10,
    borderRadius: 5,
    backgroundColor: "#1C1C1E",
  },
  titleBlock: { gap: 4, paddingVertical: 4 },
  title: { height: 30, borderRadius: 6, backgroundColor: "#1C1C1E" },
  summary: {
    gap: 12,
  },
  line: { height: 15, borderRadius: 5, backgroundColor: "#1C1C1E" },
  tabs: { flexDirection: "row", gap: 6 },
  pill: { height: 38, borderRadius: 99, backgroundColor: "#1C1C1E" },
  views: {
    alignSelf: "flex-end",
    width: 120,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#1C1C1E",
  },
  row: {
    gap: 10,
    paddingVertical: 17,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
});
