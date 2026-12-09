/**
 * "Share" for your own change of mind (#455 SH3), drawn as the same chip as
 * the other secondary actions. Render it only next to an entry that is yours;
 * the person chooses to press it, never automatic.
 */
import { StyleSheet } from "react-native";
import { useRouter } from "expo-router";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { haptic, SYMBOL } from "../debate/kit";
import { Chip } from "../debate/ui";
import { openShareMindChange } from "./navigation";

export function ShareMindButton({ postId }: { postId: string }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  return (
    <Chip
      symbol={SYMBOL.share}
      label={t("shareDebate.shareMind")}
      accessibilityLabel={t("shareDebate.shareMindA11y")}
      style={styles.chip}
      onPress={() => {
        haptic.tap();
        openShareMindChange(router, postId);
      }}
    />
  );
}

const styles = StyleSheet.create({
  chip: { marginTop: 4 },
});
