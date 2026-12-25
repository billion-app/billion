/**
 * The first screen of Trillion. Its art is our own: two threads, Yes blue and
 * No pink, that loop around each other and carry the two words a reader can say.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Text as SvgText, TextPath, TSpan } from "react-native-svg";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { Glyph } from "../debate/glyphs";
import { D, PressScale } from "../debate/kit";
import { DebatesMark } from "./DebatesMark";

/** Tall loops, so the threads hold the screen from the top to the name. */
const YES = "M-40 90 C 90 10 150 140 195 240 C 245 355 320 430 430 350";
const NO = "M-40 410 C 70 470 140 350 195 240 C 255 115 320 40 430 105";

function Thread({ id, d, color }: { id: string; d: string; color: string }) {
  const { t } = useAppTranslation();
  const word = t(
    id === "yes" ? "debate.position.agree" : "debate.position.disagree",
  );
  // Non-breaking spaces, so the SVG keeps the wider pink gap.
  const gap = id === "no" ? "\u00a0".repeat(4) : "\u00a0".repeat(2);
  return (
    <>
      <Path id={id} d={d} stroke={color} strokeWidth={46} fill="none" />
      <SvgText fill="#000000" fontSize={22} fontWeight="800" letterSpacing={2}>
        {/* Pink words are spaced and shifted so the crossing falls between two. */}
        <TextPath href={`#${id}`} startOffset={id === "no" ? -25 : 0}>
          <TSpan dy={8}>
            {`${word.toUpperCase()}${gap}·${gap}`.repeat(12)}
          </TSpan>
        </TextPath>
      </SvgText>
    </>
  );
}

export function TrillionCover({
  onContinue,
  onSignIn,
}: {
  onContinue: () => void;
  /** Absent for a reader who is already signed in. */
  onSignIn?: () => void;
}) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={s.screen} testID="trillion-cover">
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[s.art, { marginTop: insets.top }]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 390 480"
          preserveAspectRatio="xMidYMid meet"
        >
          <Thread id="no" d={NO} color="#FF4FA0" />
          <Thread id="yes" d={YES} color="#0A84FF" />
        </Svg>
      </View>
      <View style={s.name}>
        <DebatesMark size={40} />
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
        {onSignIn ? (
          <Pressable
            onPress={onSignIn}
            style={s.signIn}
            accessibilityRole="button"
            testID="trillion-cover-sign-in"
          >
            <Text style={s.signInText} maxFontSizeMultiplier={1.4}>
              {t("trillionWelcome.signIn")}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  art: { flex: 1 },
  name: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingBottom: 28,
  },
  title: {
    ...sf.heavy,
    color: D.text,
    fontSize: 44,
    fontStyle: "italic",
    letterSpacing: -1.4,
    paddingRight: 4,
  },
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
  signIn: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  signInText: { color: D.soft, fontSize: 15, fontWeight: "600" },
});
