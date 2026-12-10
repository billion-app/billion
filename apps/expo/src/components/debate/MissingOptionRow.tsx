import { StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";

import type { MissingList } from "~/components/debate/model/missing-option";
import { D, DebateSymbol, haptic, PressScale } from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";

/** Opens the "tell Billion what's missing" form for one fixed list. */
export function useOpenMissing() {
  const router = useRouter();
  return (list: MissingList, targetId: string, replace = false) => {
    haptic.tap();
    const href = {
      pathname: "/debate/missing" as const,
      params: { list, targetId },
    };
    if (replace) router.replace(href);
    else router.push(href);
  };
}

/**
 * A control that sits last in a fixed list: someone can say "you missed an
 * option". `list` and `targetId` (the debate or post) travel with the message
 * so Billion knows which list it was. A chip ends a row of chips; a button
 * sits under a list.
 */
export function MissingOptionRow({
  list,
  targetId,
  variant,
}: {
  list: MissingList;
  targetId: string;
  variant: "chip" | "button";
}) {
  const { t } = useAppTranslation();
  const open = useOpenMissing();
  return (
    <PressScale
      onPress={() => open(list, targetId)}
      accessibilityRole="button"
      accessibilityLabel={t("debate.missing.row")}
      accessibilityHint={t("debate.missing.hint")}
      style={variant === "chip" ? styles.chip : styles.button}
    >
      <DebateSymbol name="plus.bubble" size={14} color={D.secondary} />
      <Text style={styles.text} maxFontSizeMultiplier={1.6}>
        {t("debate.missing.row")}
      </Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 34,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: D.faint,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    alignSelf: "flex-start",
  },
  button: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: D.button,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
  },
  text: { color: D.secondary, fontSize: 14, fontWeight: "600" },
});
