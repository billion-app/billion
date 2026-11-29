/**
 * What matters, answered by building a town: each topic picked raises its part
 * of the picture.
 */
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import type { SymbolIconName } from "~/components/ui/Icon";
import type { Sector } from "~/utils/onboarding-store";
import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { choiceA11y } from "~/utils/choice-a11y";
import { Town, TOWN } from "./art/Town";
import { step } from "./type";

export interface Topic {
  id: Sector;
  label: string;
  icon: SymbolIconName;
  /** The colour of this topic's part of the town. */
  color: string;
}

export function TopicsStep({
  status,
  items,
  selected,
  onToggle,
}: {
  /** What to do, or how far along the reader is. */
  status: string;
  items: readonly Topic[];
  selected: readonly Sector[];
  onToggle: (id: Sector) => void;
}) {
  const { t } = useAppTranslation();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const town = Math.min(room.width, (room.height * TOWN.width) / TOWN.height);

  return (
    <ScrollView
      contentContainerStyle={s.page}
      showsVerticalScrollIndicator={false}
    >
      <View style={s.intro}>
        <Text style={[step.headline, s.headline]} accessibilityRole="header">
          {t("onboarding.topicsTitle")}
        </Text>
        <Text style={step.dek} accessibilityLiveRegion="polite">
          {status}
        </Text>
      </View>
      <View
        style={s.town}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setRoom({ width, height });
        }}
      >
        {town > 0 ? (
          <View style={s.fill}>
            <Town width={town} picks={selected} others="ghost" />
          </View>
        ) : null}
      </View>
      <View style={s.choices}>
        {items.map((item) => {
          const on = selected.includes(item.id);
          return (
            <TouchableOpacity
              key={item.id}
              style={[
                s.choice,
                on && { backgroundColor: item.color, borderColor: item.color },
              ]}
              activeOpacity={0.7}
              onPress={() => onToggle(item.id)}
              {...choiceA11y("checkbox", on)}
              accessibilityLabel={item.label}
            >
              <Icon
                name={on ? "check" : item.icon}
                size={20}
                color={on ? "#000000" : item.color}
              />
              <Text style={[s.label, on && s.labelOn]} numberOfLines={2}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flexGrow: 1, paddingBottom: 4 },
  intro: { paddingHorizontal: 24 },
  headline: { fontSize: 31, lineHeight: 36 },
  town: { flexGrow: 1, flexBasis: 0, minHeight: 190, marginVertical: 8 },
  // Out of the flow, so the drawing never changes the room it is sized from.
  fill: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingHorizontal: 20,
  },
  choice: {
    flexGrow: 1,
    flexBasis: "45%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 27,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.22)",
  },
  label: {
    ...sf.bold,
    flex: 1,
    fontSize: 16,
    lineHeight: 20,
    color: P.inkOnNight,
  },
  labelOn: { color: "#000000" },
});
