/**
 * The first screen: why the reader came. Either answer or both.
 */
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import type { Door } from "~/utils/onboarding-store";
import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { choiceA11y } from "~/utils/choice-a11y";
import { DOORS } from "~/utils/onboarding-store";
import { FittedTown } from "./art/FittedTown";
import { step } from "./type";

const COPY = {
  billion: {
    title: "onboarding.doorBillion",
    line: "onboarding.doorBillionLine",
    icon: "doc",
  },
  trillion: {
    title: "onboarding.doorTrillion",
    line: "onboarding.doorTrillionLine",
    icon: "message",
  },
} as const;

export function DoorsStep({
  selected,
  onToggle,
}: {
  selected: readonly Door[];
  onToggle: (door: Door) => void;
}) {
  const { t } = useAppTranslation();

  return (
    <ScrollView
      contentContainerStyle={[step.page, s.page]}
      showsVerticalScrollIndicator={false}
    >
      <FittedTown minHeight={120} linked />
      <View>
        <Text style={step.headline} accessibilityRole="header">
          {t("onboarding.doorsTitle")}
        </Text>
        <Text style={step.dek}>{t("onboarding.doorsDek")}</Text>
      </View>
      <View style={s.doors}>
        {DOORS.map((door) => {
          const on = selected.includes(door);
          const { title, line, icon } = COPY[door];
          return (
            <TouchableOpacity
              key={door}
              style={[s.door, on && s.doorOn]}
              activeOpacity={0.7}
              onPress={() => onToggle(door)}
              {...choiceA11y("checkbox", on)}
              accessibilityLabel={`${t(title)}. ${t(line)}`}
              testID={`onboarding-door-${door}`}
            >
              <Icon name={icon} size={24} color={on ? P.spark : "#AEAEB2"} />
              <View style={s.copy}>
                <Text style={s.title}>{t(title)}</Text>
                <Text style={s.line}>{t(line)}</Text>
              </View>
              <View style={[s.box, on && s.boxOn]}>
                {on ? <Icon name="check" size={16} color="#000000" /> : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { gap: 18, paddingBottom: 8 },
  doors: { gap: 12 },
  door: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    minHeight: 88,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.16)",
  },
  doorOn: { borderColor: P.spark, backgroundColor: "rgba(255,255,255,0.05)" },
  copy: { flex: 1, gap: 3 },
  title: { ...sf.bold, fontSize: 18, color: P.inkOnNight },
  line: { ...sf.regular, fontSize: 15, lineHeight: 20, color: "#AEAEB2" },
  box: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.32)",
  },
  boxOn: { backgroundColor: P.spark, borderColor: P.spark },
});
