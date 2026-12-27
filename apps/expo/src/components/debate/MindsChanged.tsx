import { Pressable, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D, DebateSymbol, haptic, SYMBOL } from "./kit";

/**
 * "↻ 3 minds changed ›" at the end of the replies bar, opening what it means.
 * Hidden at zero. A label only: nothing is ordered by it.
 */
export function MindsChanged({ count }: { count: number }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  if (!count) return null;
  const label = t("debate.minds.count", { count, n: String(count) });
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        router.push("/debate/minds");
      }}
      style={({ pressed }) => [s.line, pressed && { opacity: 0.5 }]}
      hitSlop={{ top: 8, bottom: 8 }}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID="debate-minds"
    >
      <DebateSymbol name={SYMBOL.mindChanged} size={14} color={D.soft} />
      <Text style={s.text} maxFontSizeMultiplier={1.6}>
        {label}
      </Text>
      <DebateSymbol name={SYMBOL.chevron} size={11} color={D.soft} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 32,
    flexShrink: 1,
  },
  text: { color: D.soft, fontSize: 14, flexShrink: 1 },
});
