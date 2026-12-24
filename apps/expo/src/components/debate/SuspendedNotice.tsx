import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { D } from "./kit";

/**
 * Stays at the top of a debate while a moderator has suspended the reader,
 * so the reason doesn't vanish with a toast.
 */
export function SuspendedNotice() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const viewer = useQuery(trpc.debate.viewer.queryOptions());
  if (!viewer.data?.signedIn || !viewer.data.suspended) return null;
  return (
    <View style={styles.box} testID="debate-suspended">
      <Text style={styles.title}>{t("debate.suspended.title")}</Text>
      <Text style={styles.body}>{t("debate.problem.suspended")}</Text>
      <Pressable
        onPress={() => router.push("/settings/terms")}
        accessibilityRole="link"
        hitSlop={8}
      >
        <Text style={styles.link}>{t("debate.suspended.rules")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    gap: 6,
    borderRadius: 14,
    borderCurve: "continuous",
    backgroundColor: D.card,
    borderLeftWidth: 3,
    borderLeftColor: D.owed,
  },
  title: { color: D.name, fontSize: 16, fontWeight: "600" },
  body: { color: D.secondary, fontSize: 15, lineHeight: 21 },
  link: { color: D.text, fontSize: 15, fontWeight: "600", marginTop: 2 },
});
