/**
 * The first screen of Trillion. Its art is our own: two threads, Yes blue and
 * No pink, that loop around each other and carry the two words a reader can say.
 */
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Text as SvgText, TextPath, TSpan } from "react-native-svg";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { Glyph } from "../debate/glyphs";
import { D, PressScale } from "../debate/kit";

const YES = "M-40 70 C 90 20 150 100 195 170 C 245 250 320 290 430 230";
const NO = "M-40 280 C 70 320 140 250 195 170 C 255 80 320 30 430 80";

function Thread({ id, d, color }: { id: string; d: string; color: string }) {
  const { t } = useAppTranslation();
  const word = t(
    id === "yes" ? "debate.position.agree" : "debate.position.disagree",
  );
  // Non-breaking spaces, so the SVG keeps the wider pink gap.
  const gap = id === "no" ? "\u00a0".repeat(4) : "\u00a0".repeat(2);
  return (
    <>
      <Path id={id} d={d} stroke={color} strokeWidth={38} fill="none" />
      <SvgText fill="#000000" fontSize={19} fontWeight="800" letterSpacing={2}>
        {/* Pink words are spaced and shifted so the crossing falls between two. */}
        <TextPath href={`#${id}`} startOffset={id === "no" ? -25 : 0}>
          <TSpan dy={7}>
            {`${word.toUpperCase()}${gap}·${gap}`.repeat(12)}
          </TSpan>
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
        <Svg width={width} height={width} viewBox="0 0 390 340" style={s.art}>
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
          <Glyph name="go" size={20} color={D.muted} />
        </PressScale>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  art: { marginTop: 24 },
  name: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    paddingTop: 8,
  },
  title: { ...sf.heavy, color: D.text, fontSize: 40, letterSpacing: -1.2 },
  foot: { paddingHorizontal: 24 },
  button: {
    minHeight: 64,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    backgroundColor: D.text,
  },
  buttonText: { color: "#000000", fontSize: 17, fontWeight: "700" },
});
