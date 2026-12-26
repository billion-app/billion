/** Two people disagreeing, and the box where the reader would answer. */
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D } from "../debate/kit";
import { Mascot } from "../debate/Mascot";
import { rise } from "./StepFrame";

export function JoinPreview() {
  const { t } = useAppTranslation();
  const posts = [
    ["yes", "heart", "Devon", D.yes, t("account.signIn.heroYes")],
    ["no", "moon", "Maya", D.no, t("account.signIn.heroNo")],
  ] as const;
  return (
    <View
      style={s.list}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {posts.map(([id, mascot, name, color, words], i) => (
        <Animated.View
          key={id}
          entering={rise(i + 2)}
          style={[s.row, i > 0 && s.divided]}
        >
          <Mascot name={name} mascot={mascot} size={40} />
          <View style={s.words}>
            <Text style={s.name} maxFontSizeMultiplier={1.3}>
              {name}
              <Text style={s.arrow}> › </Text>
              <Text style={{ color }}>{t(`debate.side.${id}`)}</Text>
            </Text>
            <Text style={s.body} maxFontSizeMultiplier={1.3}>
              {words}
            </Text>
          </View>
        </Animated.View>
      ))}
      <Animated.View entering={rise(5)} style={[s.row, s.divided, s.reply]}>
        <View style={s.plus}>
          <Text style={s.plusText}>+</Text>
        </View>
        <Text style={s.yours} maxFontSizeMultiplier={1.3}>
          {t("account.signIn.heroYou")}
        </Text>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  list: {},
  row: { flexDirection: "row", gap: 12, paddingVertical: 18 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: D.line },
  words: { flex: 1, gap: 4 },
  name: { color: D.text, fontSize: 16, fontWeight: "700" },
  arrow: { color: D.muted, fontWeight: "400" },
  body: { color: D.text, fontSize: 17, lineHeight: 23 },
  reply: { alignItems: "center" },
  plus: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.text,
  },
  plusText: { color: "#000000", fontSize: 24, fontWeight: "700" },
  yours: { color: "#FFD60A", fontSize: 18, fontWeight: "800" },
});
