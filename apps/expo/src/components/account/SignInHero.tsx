/**
 * The picture at the top of the sign-in sheet: two people already arguing and
 * an empty seat for the reader. The lines are about arguing itself, never a
 * real question, so neither side is given a case.
 */
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";

import { D } from "~/components/debate/kit";
import { Mascot } from "~/components/debate/Mascot";
import { Text } from "~/components/Themed";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";

const FACE = 44;

/** Arrives once, one after another. */
const arrive = (order: number) =>
  FadeInDown.delay(120 + order * 180)
    .duration(320)
    .reduceMotion(ReduceMotion.System);

export function SignInHero() {
  const { t } = useAppTranslation();
  return (
    <View
      style={s.hero}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View entering={arrive(0)} style={s.row}>
        <Mascot name="yes" mascot="heart" size={FACE} />
        <View style={[s.bubble, s.left, { backgroundColor: `${D.yes}2B` }]}>
          <Text style={s.words} maxFontSizeMultiplier={1.3}>
            {t("account.signIn.heroYes")}
          </Text>
        </View>
      </Animated.View>
      <Animated.View entering={arrive(1)} style={[s.row, s.reverse]}>
        <Mascot name="no" mascot="moon" size={FACE} />
        <View style={[s.bubble, s.right, { backgroundColor: `${D.no}2B` }]}>
          <Text style={s.words} maxFontSizeMultiplier={1.3}>
            {t("account.signIn.heroNo")}
          </Text>
        </View>
      </Animated.View>
      <Animated.View entering={arrive(2)} style={s.row}>
        <View style={s.seat}>
          <Text style={s.plus}>+</Text>
        </View>
        <View style={[s.bubble, s.left, s.empty]}>
          <Text style={[s.words, s.yours]} maxFontSizeMultiplier={1.3}>
            {t("account.signIn.heroYou")}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { gap: 10, paddingBottom: 22 },
  row: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  reverse: { flexDirection: "row-reverse" },
  bubble: {
    flexShrink: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  left: { borderBottomLeftRadius: 6 },
  right: { borderBottomRightRadius: 6 },
  words: { ...sf.semibold, fontSize: 16, lineHeight: 21, color: "#FFFFFF" },
  empty: { borderWidth: 1.5, borderStyle: "dashed", borderColor: "#FFD60A" },
  yours: { color: "#FFD60A" },
  seat: {
    width: FACE,
    height: FACE,
    borderRadius: FACE / 2,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#FFD60A",
    alignItems: "center",
    justifyContent: "center",
  },
  plus: { ...sf.semibold, fontSize: 22, color: "#FFD60A" },
});
