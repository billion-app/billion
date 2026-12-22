import { useEffect } from "react";
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { LanguageButton } from "~/components/LanguageButton";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useArrival } from "~/hooks/useArrival";
import { useOnboarding } from "~/hooks/useOnboarding";
import { DigestPalette as P, sf } from "~/styles";
import { clearArrival } from "~/utils/arrival";
import { Town } from "./art/Town";
import { step } from "./type";

export function SetupOffer() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const onboarding = useOnboarding();

  const arrival = useArrival();
  // A shared puzzle is made up, so there are no bills behind it.
  const title = t(
    arrival?.kind === "puzzle"
      ? "onboarding.offerTitlePuzzle"
      : "onboarding.offerTitle",
  );
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(title);
  }, [title]);

  return (
    <View style={[s.screen, { paddingTop: insets.top + 6 }]}>
      <StatusBar style="light" />
      <View style={s.top}>
        <LanguageButton />
      </View>
      <ScrollView
        contentContainerStyle={[step.page, s.page]}
        showsVerticalScrollIndicator={false}
      >
        <Town width={Math.min(width, height * 0.5)} linked />
        <View>
          <Text style={step.headline} accessibilityRole="header">
            {title}
          </Text>
          <Text style={step.dek}>{t("onboarding.offerDek")}</Text>
        </View>
      </ScrollView>
      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity
          style={s.cta}
          activeOpacity={0.85}
          onPress={() =>
            router.replace({
              pathname: "/(onboarding)/welcome",
              params: { setup: "news" },
            })
          }
          accessibilityRole="button"
        >
          <Text style={s.ctaText}>{t("onboarding.offerAccept")}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={s.quiet}
          onPress={() => {
            onboarding.update({ setupDeferred: true });
            clearArrival();
            router.replace("/(tabs)");
          }}
          accessibilityRole="button"
        >
          <Text style={s.quietText}>{t("onboarding.offerDecline")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  top: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: 24,
  },
  page: {
    alignItems: "center",
    justifyContent: "space-evenly",
    gap: 20,
  },
  bar: { paddingHorizontal: 24, paddingTop: 8 },
  cta: {
    minHeight: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    backgroundColor: P.spark,
  },
  ctaText: { ...sf.heavy, fontSize: 18, color: "#000000" },
  quiet: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  quietText: { ...sf.semibold, fontSize: 16, color: "#AEAEB2" },
});
