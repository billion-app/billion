import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";

import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useSavedContent } from "~/hooks/useSavedContent";
import { DigestPalette as P, sf } from "~/styles";

/** Following is device-local; the line says so once alerts are on. */
export function LocalDecisionFollow({
  id,
  title,
}: {
  id: string;
  title: string;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const { isSaved, toggleSave } = useSavedContent();
  const saved = isSaved(id);
  const toggle = () => toggleSave({ id, title, type: "local_decision" });
  return (
    <View style={s.wrap}>
      {saved ? (
        <View style={s.row}>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.push("/settings/notifications")}
            style={s.main}
          >
            <Icon name="bookmarkFill" size={18} color={P.spark} />
            <Text style={s.line}>{t("localDetail.followingLine")}</Text>
            <Icon name="chevR" size={14} color={P.quiet} />
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ selected: true }}
            onPress={toggle}
            style={s.side}
          >
            <Text style={s.sideText}>{t("localDetail.unfollow")}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t("localDetail.follow")}
          accessibilityState={{ selected: false }}
          onPress={toggle}
          style={s.main}
        >
          <Icon name="bookmark" size={18} color={P.spark} />
          <Text style={s.line}>{t("localDetail.followLine")}</Text>
        </TouchableOpacity>
      )}
      {saved ? <Text style={s.note}>{t("localDetail.savedNote")}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  main: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  line: { ...sf.semibold, flexShrink: 1, fontSize: 15, color: P.spark },
  side: { minHeight: 44, justifyContent: "center" },
  sideText: { ...sf.semibold, fontSize: 14, color: P.quiet },
  note: { ...sf.regular, fontSize: 13, lineHeight: 19, color: P.quiet },
});
