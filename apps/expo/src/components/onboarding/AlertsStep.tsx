/**
 * Alerts, shown as the messages themselves: choosing one drops an example of it
 * onto the screen.
 */
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { FadeInUp, FadeOut } from "react-native-reanimated";

import type { Sector } from "~/utils/onboarding-store";
import { GoldBillionMark } from "~/components/GoldBillionMark";
import { Glass } from "~/components/ui/Glass";
import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { choiceA11y } from "~/utils/choice-a11y";
import { Town } from "./art/Town";
import { step } from "./type";

/** The evening summary's delivery hour, shown in the reader's clock format. */
const EVENING_HOUR = 19;
const EXAMPLE_COUNT = 3;

export function AlertsStep({
  picks,
  instant,
  evening,
  onInstant,
  onEvening,
}: {
  picks: readonly Sector[];
  instant: boolean;
  evening: boolean;
  onInstant: () => void;
  onEvening: () => void;
}) {
  const { t, formatTime } = useAppTranslation();
  const { width } = useWindowDimensions();
  const at = new Date(2000, 0, 1, EVENING_HOUR, 0);
  const examples = [
    ...(instant
      ? [
          {
            key: "moves",
            title: t("onboarding.sampleMoveTitle"),
            body: t("onboarding.sampleMoveBody"),
          },
        ]
      : []),
    ...(evening
      ? [
          {
            key: "evening",
            title: t("onboarding.sampleEveningTitle"),
            body: t("onboarding.sampleEveningBody", { count: EXAMPLE_COUNT }),
          },
        ]
      : []),
  ];

  return (
    <ScrollView
      contentContainerStyle={step.page}
      showsVerticalScrollIndicator={false}
    >
      <Text style={step.headline} accessibilityRole="header">
        {t("onboarding.alertsTitle")}
      </Text>
      <Text style={step.dek}>{t("onboarding.alertsDek")}</Text>

      <View style={s.stage}>
        <View style={s.scene}>
          <Town width={Math.min(width - 24, 340)} picks={picks} />
        </View>
        {examples.length ? (
          examples.map((example) => (
            <Animated.View
              key={example.key}
              entering={FadeInUp.springify().damping(16)}
              exiting={FadeOut.duration(140)}
              accessible
              accessibilityLabel={`${t("onboarding.example")}. ${example.title}. ${example.body}`}
            >
              <Glass style={s.banner}>
                <View style={s.mark}>
                  <GoldBillionMark size={20} />
                </View>
                <View style={s.copy}>
                  <Text style={s.bannerTitle}>{example.title}</Text>
                  <Text style={s.bannerBody}>{example.body}</Text>
                </View>
              </Glass>
            </Animated.View>
          ))
        ) : (
          <View style={s.empty}>
            <Text style={s.emptyText}>{t("onboarding.sampleNone")}</Text>
          </View>
        )}
      </View>

      <Choice
        title={t("onboarding.instantTitle")}
        hint={t("onboarding.instantHint")}
        selected={instant}
        onPress={onInstant}
      />
      <Choice
        title={t("onboarding.eveningTitle", {
          time: formatTime(at, { hour: "numeric" }),
        })}
        hint={t("onboarding.eveningHint")}
        selected={evening}
        onPress={onEvening}
      />
    </ScrollView>
  );
}

function Choice({
  title,
  hint,
  selected,
  onPress,
}: {
  title: string;
  hint: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={s.choice}
      activeOpacity={0.7}
      onPress={onPress}
      {...choiceA11y("checkbox", selected)}
      accessibilityLabel={`${title}. ${hint}`}
    >
      <View style={[s.box, selected && s.boxOn]}>
        {selected ? <Icon name="check" size={18} color="#000000" /> : null}
      </View>
      <View style={s.copy}>
        <Text style={s.choiceTitle}>{title}</Text>
        <Text style={s.choiceHint}>{hint}</Text>
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  stage: {
    flexGrow: 1,
    gap: 10,
    minHeight: 300,
    paddingTop: 14,
    paddingBottom: 8,
  },
  scene: {
    position: "absolute",
    left: -24,
    right: -24,
    bottom: 0,
    alignItems: "center",
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 22,
    overflow: "hidden",
  },
  mark: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#000000",
  },
  copy: { flex: 1, gap: 2 },
  bannerTitle: { ...sf.bold, fontSize: 16, color: P.inkOnNight },
  bannerBody: { ...sf.regular, fontSize: 15, color: "#D1D1D1" },
  empty: {
    alignItems: "center",
    padding: 22,
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.22)",
  },
  emptyText: {
    ...sf.regular,
    fontSize: 16,
    textAlign: "center",
    color: "#AEAEB2",
  },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    minHeight: 76,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.16)",
  },
  box: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.32)",
  },
  boxOn: { backgroundColor: P.spark, borderColor: P.spark },
  choiceTitle: { ...sf.bold, fontSize: 19, color: P.inkOnNight },
  choiceHint: { ...sf.regular, fontSize: 15, color: "#AEAEB2" },
});
