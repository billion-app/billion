import type { Href } from "expo-router";
import { StyleSheet, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";

import { Icon } from "~/components/ui";
import { posthog } from "~/config/posthog";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette } from "~/styles";

/** The bookmark that opens saved articles, shared by the Browse and Home mastheads. */
export function SavedButton({
  source,
  testID,
}: {
  source: string;
  testID: string;
}) {
  const router = useRouter();
  const { t } = useAppTranslation();
  return (
    <TouchableOpacity
      style={styles.button}
      onPress={() => {
        posthog.capture("saved_articles_opened", { source });
        router.push("/settings/saved-articles" as Href);
      }}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={t("browse.openSaved")}
      testID={testID}
    >
      <Icon name="bookmark" size={23} color={DigestPalette.spark} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    marginRight: -6,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
