import { Pressable, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D, DebateSymbol, haptic, SYMBOL } from "./kit";

/**
 * "↻ 3 minds changed" in a debate's header, opening what it means. Hidden at
 * zero. A label only: nothing is ordered by it.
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
      style={({ pressed }) => [s.tool, pressed && { opacity: 0.5 }]}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID="debate-minds"
    >
      <DebateSymbol name={SYMBOL.mindChanged} size={17} color={D.text} />
      <Text style={s.text} maxFontSizeMultiplier={1.4}>
        {label}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tool: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 8,
  },
  text: { color: D.soft, fontSize: 15, fontWeight: "500" },
});
