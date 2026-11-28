import { StyleSheet, TouchableOpacity } from "react-native";

import { Text, View } from "~/components/Themed";
import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  DigestHair,
  DigestPalette,
  DigestRadii,
  DigestSpace,
  sf,
} from "~/styles";

interface ElectionBannerProps {
  daysUntil: number;
  electionName: string;
  onPress: () => void;
}

export function ElectionBanner({
  daysUntil,
  electionName,
  onPress,
}: ElectionBannerProps) {
  const { t } = useAppTranslation();
  return (
    <View style={styles.container}>
      <View style={styles.accent} />
      <View style={styles.content}>
        <View style={styles.textContainer}>
          <Text style={styles.headline}>
            <Text style={styles.days}>
              {t("elections.banner.days", { count: daysUntil })}
            </Text>{" "}
            {t("elections.banner.until", { election: electionName })}
          </Text>
          <Text style={styles.subtext}>{t("elections.banner.sub")}</Text>
        </View>
        <TouchableOpacity
          style={styles.cta}
          onPress={onPress}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <Text style={styles.ctaText}>{t("elections.banner.cta")}</Text>
          <Icon name="arrowRight" size={14} color={DigestPalette.ink} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    marginHorizontal: DigestSpace.screenPadX,
    marginBottom: 16,
    borderRadius: DigestRadii.card,
    overflow: "hidden",
    backgroundColor: DigestPalette.card,
    borderWidth: 1,
    borderColor: DigestHair.cardBorder,
  },
  accent: {
    width: 4,
    backgroundColor: DigestPalette.spark,
  },
  content: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: DigestSpace.cardBodyPadX,
  },
  textContainer: {
    flex: 1,
    marginRight: 14,
  },
  headline: {
    ...sf.medium,
    fontSize: 13.5,
    color: DigestPalette.inkOnNight,
    marginBottom: 4,
  },
  days: {
    ...sf.heavy,
    fontSize: 15,
    color: DigestPalette.spark,
  },
  subtext: {
    ...sf.regular,
    fontSize: 12,
    color: DigestPalette.quiet,
  },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: DigestPalette.paper,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: DigestRadii.menuRow,
    gap: 6,
  },
  ctaText: {
    ...sf.semibold,
    fontSize: 12,
    color: DigestPalette.ink,
  },
});
