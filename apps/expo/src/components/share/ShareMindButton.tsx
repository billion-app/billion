/**
 * A quiet "Share" for your own change of mind (#455 SH3). Render it only next
 * to an entry that is yours; the person chooses to press it, never automatic.
 */
import { StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D, haptic, PressScale } from "../debate/kit";
import { openShareMindChange } from "./navigation";

export function ShareMindButton({ postId }: { postId: string }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  return (
    <PressScale
      style={styles.button}
      onPress={() => {
        haptic.tap();
        openShareMindChange(router, postId);
      }}
      accessibilityRole="button"
      accessibilityLabel={t("shareDebate.shareMindA11y")}
      hitSlop={8}
    >
      <Text style={styles.text}>{t("shareDebate.shareMind")}</Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  text: { color: D.muted, fontSize: 15, fontWeight: "600" },
});
