import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import type { DebateMascot } from "@acme/validators";
import { DEBATE_MASCOTS } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D } from "./kit";
import { Mascot } from "./Mascot";
import { M } from "./ui";

/**
 * Choosing a picture: every character, the chosen one ringed. `row` keeps them
 * on one sideways line, for a sheet that also has a keyboard to fit.
 */
export function MascotPicker({
  value,
  onChange,
  row,
}: {
  value: DebateMascot;
  onChange: (mascot: DebateMascot) => void;
  row?: boolean;
}) {
  const { t } = useAppTranslation();
  // The sideways row opens on the choice it starts with, so its ring is seen.
  const [first] = useState(() => (row ? DEBATE_MASCOTS.indexOf(value) : 0));
  const order = [
    ...DEBATE_MASCOTS.slice(first),
    ...DEBATE_MASCOTS.slice(0, first),
  ];
  const choices = order.map((mascot) => (
    <Pressable
      key={mascot}
      style={({ pressed }) => [
        s.choice,
        value === mascot && s.chosen,
        pressed && s.pressed,
      ]}
      onPress={() => onChange(mascot)}
      accessibilityRole="button"
      accessibilityState={{ selected: value === mascot }}
      accessibilityLabel={t("debate.picture.choice", {
        number: DEBATE_MASCOTS.indexOf(mascot) + 1,
        total: DEBATE_MASCOTS.length,
      })}
      testID={`debate-mascot-${mascot}`}
    >
      <Mascot name="" mascot={mascot} size={row ? 52 : 68} />
    </Pressable>
  ));
  return row ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={s.bleed}
      contentContainerStyle={s.row}
    >
      {choices}
    </ScrollView>
  ) : (
    <View style={s.grid}>{choices}</View>
  );
}

const s = StyleSheet.create({
  // Runs to the sheet's edges, past the page's side margins.
  bleed: { marginHorizontal: -M, flexGrow: 0 },
  row: { paddingHorizontal: M, gap: 4 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 6,
    maxWidth: 340,
    alignSelf: "center",
  },
  // The ring has its place held, so choosing moves nothing.
  choice: {
    padding: 3,
    borderWidth: 2,
    borderColor: "transparent",
    borderRadius: 22,
  },
  chosen: { borderColor: D.text },
  pressed: { transform: [{ scale: 0.92 }] },
});
