import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";

import type { ClashSide } from "~/components/debate/actions";
import {
  failWith,
  refreshDebates,
  usePosition,
} from "~/components/debate/actions";
import { D, fadeIn, haptic, PressScale } from "~/components/debate/kit";
import { useFitSheetStyle } from "~/components/debate/sheet-fit";
import { toast } from "~/components/debate/store";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpcClient } from "~/utils/api";

const parseSide = (raw: string | undefined): ClashSide | null => {
  try {
    return raw ? (JSON.parse(raw) as ClashSide) : null;
  } catch {
    return null;
  }
};

export default function ClashSheet() {
  const p = useLocalSearchParams<{
    line: string;
    item: string;
    other: string;
  }>();
  const { t } = useAppTranslation();
  const router = useRouter();
  const fit = useFitSheetStyle();
  const hold = usePosition();
  const item = parseSide(p.item);
  const other = parseSide(p.other);
  if (!item || !other) return null;

  const drop = (side: ClashSide) => {
    haptic.tap();
    if (side.how === "agreed") {
      hold(side.postId, null);
      router.back();
      return;
    }
    Alert.alert(t("debate.clash.removeTitle"), t("debate.clash.removeBody"), [
      { text: t("debate.compose.cancel"), style: "cancel" },
      {
        text: t("debate.clash.remove"),
        style: "destructive",
        onPress: () => {
          trpcClient.debate.remove
            .mutate({ postId: side.postId })
            .then(() => {
              haptic.commit();
              void refreshDebates();
              router.back();
              toast.show({ message: t("debate.toast.removed") });
            })
            .catch((error: unknown) => failWith(error, t));
        },
      },
    ]);
  };
  const sides = [
    { key: "item", side: item, drop: other },
    { key: "other", side: other, drop: item },
  ];
  return (
    <View style={[styles.sheet, fit]}>
      <Animated.View entering={fadeIn}>
        <Text style={styles.title} accessibilityRole="header">
          {t("debate.clash.title")}
        </Text>
        {p.line ? (
          <Text style={styles.line}>
            {p.line.charAt(0).toLocaleUpperCase() + p.line.slice(1)}
          </Text>
        ) : null}
        <Text style={styles.body}>{t("debate.clash.body")}</Text>
        {sides.map(({ key, side, drop: dropped }) => {
          const label = t(
            side.how === "posted"
              ? "debate.clash.posted"
              : "debate.clash.agreed",
          );
          return (
            <View key={key} style={styles.card}>
              <Text style={styles.label}>{label}</Text>
              {side.how === "agreed" ? (
                <Text style={styles.name}>{side.name}</Text>
              ) : null}
              <Text style={styles.words} numberOfLines={4}>
                {side.body}
              </Text>
              <PressScale
                onPress={() => drop(dropped)}
                accessibilityRole="button"
                accessibilityLabel={`${t("debate.clash.keep")}: ${label}`}
                style={styles.keep}
                testID={`debate-clash-keep-${key}`}
              >
                <Text style={styles.keepText}>{t("debate.clash.keep")}</Text>
              </PressScale>
            </View>
          );
        })}
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.both, pressed && { opacity: 0.5 }]}
          accessibilityRole="button"
          testID="debate-clash-both"
        >
          <Text style={styles.bothText}>{t("debate.clash.both")}</Text>
        </Pressable>
        <Text style={styles.private}>{t("debate.clash.private")}</Text>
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
  },
  line: {
    color: D.text,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 8,
  },
  body: {
    color: D.soft,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 6,
    marginBottom: 16,
  },
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
    backgroundColor: D.card,
    padding: 14,
    marginBottom: 10,
    gap: 4,
  },
  label: { color: D.soft, fontSize: 13, fontWeight: "500" },
  name: { color: D.name, fontSize: 15, fontWeight: "600" },
  words: { color: D.text, fontSize: 15, lineHeight: 21, fontWeight: "500" },
  keep: {
    alignSelf: "flex-start",
    marginTop: 8,
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
  keepText: { color: "#000000", fontSize: 14, fontWeight: "600" },
  both: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.edge,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  bothText: { color: D.text, fontSize: 16, fontWeight: "600" },
  private: {
    color: D.soft,
    fontSize: 13,
    textAlign: "center",
    marginTop: 12,
  },
});
