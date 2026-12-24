/** A question's running score: minds changed by each side. */
import { StyleSheet, Text, View } from "react-native";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D } from "./kit";

export function FlipScore({ yes, no }: { yes: number; no: number }) {
  const { t } = useAppTranslation();
  const total = yes + no;
  if (!total)
    return (
      <Text style={s.none} maxFontSizeMultiplier={1.6}>
        {t("debatesTab.noFlips")}
      </Text>
    );
  return (
    <View style={s.score} accessible>
      <Text style={s.line} maxFontSizeMultiplier={1.6}>
        <Text style={{ color: D.yes }}>
          {t("debate.tab.yes")} {yes}
        </Text>
        <Text style={s.label}> {t("debatesTab.minds")} </Text>
        <Text style={{ color: D.no }}>
          {no} {t("debate.tab.no")}
        </Text>
      </Text>
      <View style={s.bar}>
        <View style={{ flex: yes, backgroundColor: D.yes }} />
        <View style={{ flex: no, backgroundColor: D.no }} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  score: { gap: 6, marginTop: 12 },
  line: { fontSize: 14, fontWeight: "600", textAlign: "center" },
  label: { color: D.muted, fontWeight: "400" },
  bar: {
    flexDirection: "row",
    gap: 2,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  none: { color: D.muted, fontSize: 14, marginTop: 12 },
});
