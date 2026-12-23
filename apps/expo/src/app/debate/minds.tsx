import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useRouter } from "expo-router";

import { D, fadeIn } from "~/components/debate/kit";
import { debateHow } from "~/components/debate/model/how-sheet";
import { useFitSheetStyle } from "~/components/debate/sheet-fit";
import { LinkLine } from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";

/** What the "minds changed" count in a debate's header means. */
export default function MindsSheet() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const fit = useFitSheetStyle();
  return (
    <View style={[styles.sheet, fit]}>
      <Animated.View entering={fadeIn}>
        <Text style={styles.title} accessibilityRole="header">
          {t("debate.minds.title")}
        </Text>
        <Text style={styles.line}>{t("debate.minds.what")}</Text>
        <Text style={styles.line}>{t("debate.minds.label")}</Text>
        <Text style={styles.line}>{t("debate.minds.where")}</Text>
        <View style={styles.link}>
          <LinkLine
            onPress={() => {
              router.back();
              debateHow.open();
            }}
          >
            <Text style={styles.linkText}>{t("debate.how.open")}</Text>
          </LinkLine>
        </View>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.ok, pressed && { opacity: 0.5 }]}
          accessibilityRole="button"
          testID="debate-minds-ok"
        >
          <Text style={styles.okText}>{t("debate.how.ok")}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: D.sheet,
    paddingTop: 24,
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  title: {
    color: D.name,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  line: { color: D.text, fontSize: 15, lineHeight: 21, marginTop: 8 },
  link: { marginTop: 14 },
  linkText: { color: D.soft, fontSize: 15, fontWeight: "500" },
  ok: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.edge,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
  },
  okText: { color: D.text, fontSize: 16, fontWeight: "600" },
});
