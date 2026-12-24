/**
 * The first screen of Trillion. Its art is our own: two threads, Yes blue and
 * No pink, that loop around each other and carry the two words a reader can say.
 */
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Text as SvgText, TextPath, TSpan } from "react-native-svg";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { D, PressScale } from "../debate/kit";

const YES =
  "M-30 250 C 70 250 150 210 190 140 C 235 60 150 10 115 70 C 80 135 190 240 420 200";
const NO =
  "M-30 40 C 90 30 120 130 200 190 C 285 255 380 190 330 130 C 285 80 205 150 215 340";

function Thread({ id, d, color }: { id: string; d: string; color: string }) {
  const { t } = useAppTranslation();
  const word = t(
    id === "yes" ? "debate.position.agree" : "debate.position.disagree",
  );
  return (
    <>
      <Path id={id} d={d} stroke={color} strokeWidth={38} fill="none" />
      <SvgText fill="#000000" fontSize={19} fontWeight="800" letterSpacing={2}>
        <TextPath href={`#${id}`}>
          <TSpan dy={7}>{`${word.toUpperCase()}  ·  `.repeat(12)}</TSpan>
        </TextPath>
      </SvgText>
    </>
  );
}

export function TrillionCover({ onContinue }: { onContinue: () => void }) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View style={s.screen} testID="trillion-cover">
      <View accessibilityElementsHidden style={{ marginTop: insets.top }}>
        <Svg width={width} height={width} viewBox="0 0 390 340">
          <Thread id="no" d={NO} color="#FF4FA0" />
          <Thread id="yes" d={YES} color="#0A84FF" />
        </Svg>
      </View>
      <View style={s.name}>
        <Text
          style={s.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.2}
        >
          Trillion
        </Text>
      </View>
      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, 20) }]}>
        <PressScale
          style={s.button}
          onPress={onContinue}
          accessibilityRole="button"
          testID="trillion-cover-continue"
        >
          <Text style={s.buttonText} maxFontSizeMultiplier={1.4}>
            {t("trillionWelcome.next")}
          </Text>
        </PressScale>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  name: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { ...sf.heavy, color: D.text, fontSize: 40, letterSpacing: -1.2 },
  foot: { paddingHorizontal: 24 },
  button: {
    minHeight: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.text,
  },
  buttonText: { color: "#000000", fontSize: 17, fontWeight: "700" },
});
