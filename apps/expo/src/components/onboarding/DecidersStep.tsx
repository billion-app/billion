/**
 * Who to hear about, answered by turning on the lights of the places that
 * decide things.
 */
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

import type { TrackingVector } from "~/utils/onboarding-store";
import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { choiceA11y } from "~/utils/choice-a11y";
import { Building, BUILDING } from "./art/Building";
import { step } from "./type";

export interface Decider {
  id: TrackingVector;
  label: string;
  /** One plain line saying what happens there. */
  line: string;
}

export function DecidersStep({
  items,
  selected,
  onToggle,
}: {
  items: readonly Decider[];
  selected: readonly TrackingVector[];
  onToggle: (id: TrackingVector) => void;
}) {
  const { t } = useAppTranslation();
  const { width, fontScale } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const columns = fontScale > 1.35 ? 1 : 2;
  const cell = (width - 32) / columns;
  // Leaves room for the question above and two lines under each drawing.
  const art = Math.round(
    Math.min(
      cell - 8,
      Math.max(
        ((page - 150) / 2 - 76) * (BUILDING.width / BUILDING.height),
        118,
      ),
    ),
  );

  return (
    <ScrollView
      contentContainerStyle={s.page}
      showsVerticalScrollIndicator={false}
      onLayout={(event) => setPage(event.nativeEvent.layout.height)}
    >
      <View style={s.intro}>
        <Text style={[step.headline, s.headline]} accessibilityRole="header">
          {t("onboarding.decidersTitle")}
        </Text>
        <Text style={step.dek}>{t("onboarding.decidersDek")}</Text>
      </View>
      <View style={s.grid}>
        {items.map((item) => {
          const on = selected.includes(item.id);
          return (
            <TouchableOpacity
              key={item.id}
              style={[s.cell, { width: cell }]}
              activeOpacity={0.7}
              onPress={() => onToggle(item.id)}
              {...choiceA11y("checkbox", on)}
              accessibilityLabel={`${item.label}. ${item.line}`}
            >
              <Building kind={item.id} lit={on} width={art} />
              <View style={[s.name, on && s.nameOn]}>
                {on ? <Icon name="check" size={14} color="#000000" /> : null}
                <Text style={[s.label, on && s.labelOn]}>{item.label}</Text>
              </View>
              <Text style={s.line}>{item.line}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 4 },
  intro: { paddingHorizontal: 8 },
  headline: { fontSize: 31, lineHeight: 36 },
  grid: {
    flexGrow: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "space-evenly",
    rowGap: 14,
  },
  cell: { alignItems: "center", paddingHorizontal: 4 },
  name: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
  },
  nameOn: { backgroundColor: P.spark },
  label: { ...sf.bold, fontSize: 18, color: P.inkOnNight },
  labelOn: { color: "#000000" },
  line: {
    ...sf.regular,
    marginTop: 2,
    fontSize: 14,
    lineHeight: 18,
    textAlign: "center",
    color: "#AEAEB2",
  },
});
