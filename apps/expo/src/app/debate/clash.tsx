/**
 * Billion's private question when two of a reader's agrees pull against each
 * other: a post, and a challenge to it. Picking one clears the other; "I agree
 * with both" keeps both. Nobody else ever sees this, and nothing is counted.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";

import { usePosition } from "~/components/debate/actions";
import { D, fadeIn, haptic, PressScale } from "~/components/debate/kit";
import { useFitSheetStyle } from "~/components/debate/sheet-fit";
import { useAppTranslation } from "~/hooks/useAppTranslation";

export default function ClashSheet() {
  const p = useLocalSearchParams<{
    claimId: string;
    claimName: string;
    claimBody: string;
    challengeId: string;
    challengeName: string;
    challengeBody: string;
  }>();
  const { t } = useAppTranslation();
  const router = useRouter();
  const fit = useFitSheetStyle();
  const hold = usePosition();
  const keep = (drop: string) => {
    haptic.tap();
    hold(drop, null);
    router.back();
  };
  const sides = [
    {
      key: "post",
      label: t("debate.clash.post"),
      name: p.claimName,
      body: p.claimBody,
      drop: p.challengeId,
    },
    {
      key: "challenge",
      label: t("debate.clash.challenge"),
      name: p.challengeName,
      body: p.challengeBody,
      drop: p.claimId,
    },
  ];
  return (
    <View style={[styles.sheet, fit]}>
      <Animated.View entering={fadeIn}>
        <Text style={styles.title} accessibilityRole="header">
          {t("debate.clash.title")}
        </Text>
        <Text style={styles.body}>{t("debate.clash.body")}</Text>
        {sides.map((side) => (
          <View key={side.key} style={styles.card}>
            <Text style={styles.label}>{side.label}</Text>
            <Text style={styles.name}>{side.name}</Text>
            <Text style={styles.words} numberOfLines={4}>
              {side.body}
            </Text>
            <PressScale
              onPress={() => keep(side.drop)}
              accessibilityRole="button"
              accessibilityLabel={`${t("debate.clash.keep")}: ${side.label}`}
              style={styles.keep}
              testID={`debate-clash-keep-${side.key}`}
            >
              <Text style={styles.keepText}>{t("debate.clash.keep")}</Text>
            </PressScale>
          </View>
        ))}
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
