/**
 * The first screen of Trillion. Its art is our own: two ribbons, Agree blue
 * and Disagree pink, woven into one knot with their words sliding along them.
 */
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  ReduceMotion,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Path,
  Text as SvgText,
  TextPath,
  TSpan,
} from "react-native-svg";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { Glyph } from "../debate/glyphs";
import { D, PressScale } from "../debate/kit";
import { DebatesMark } from "./DebatesMark";
import { rise } from "./StepFrame";

const DriftingWords = Animated.createAnimatedComponent(TextPath);
/** How far the words slide along their thread before easing back. */
const DRIFT = 160;

/**
 * Two mirrored ribbons on a 390-wide canvas, bleeding off both sides. Pink is
 * drawn over blue, then blue again around the middle, so they read as woven.
 */
const AGREE = {
  words: "debate.position.agree",
  d: "M-60 215 C 60 215 95 95 205 95 C 320 95 345 265 225 315 C 105 365 70 535 185 535 C 295 535 330 415 450 415",
  color: "#0A84FF",
  offset: 0,
} as const;
const DISAGREE = {
  words: "debate.position.disagree",
  d: "M450 215 C 330 215 295 95 185 95 C 70 95 45 265 165 315 C 285 365 320 535 205 535 C 95 535 60 415 -60 415",
  color: "#FF4FA0",
  offset: -30,
} as const;

function Thread({
  id,
  words,
  d,
  color,
  offset,
}: (typeof AGREE | typeof DISAGREE) & { id: string }) {
  const { t } = useAppTranslation();
  const drift = useSharedValue(0);
  useEffect(() => {
    drift.set(
      withRepeat(
        withTiming(-DRIFT, {
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          reduceMotion: ReduceMotion.System,
        }),
        -1,
        true,
      ),
    );
  }, [drift]);
  const moving = useAnimatedProps(() => ({
    startOffset: offset + drift.get(),
  }));
  return (
    <>
      {/* A rim of the background, so one thread reads as passing over another. */}
      <Path d={d} stroke={D.bg} strokeWidth={54} fill="none" />
      <Path id={id} d={d} stroke={color} strokeWidth={38} fill="none" />
      <SvgText fill="#000000" fontSize={17} fontWeight="800" letterSpacing={4}>
        <DriftingWords
          href={`#${id}`}
          startOffset={offset}
          animatedProps={moving}
        >
          <TSpan dy={6}>
            {/* Non-breaking spaces, which the SVG does not collapse. */}
            {`${t(words).toUpperCase()}${"\u00a0".repeat(8)}`.repeat(14)}
          </TSpan>
        </DriftingWords>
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
      <Animated.View
        entering={FadeIn.duration(600).reduceMotion(ReduceMotion.System)}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={s.art}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 40 390 550"
          preserveAspectRatio="xMidYMid meet"
        >
          <Defs>
            <ClipPath id="weave">
              <Circle cx={195} cy={315} r={48} />
            </ClipPath>
          </Defs>
          <Thread id="agree" {...AGREE} />
          <Thread id="disagree" {...DISAGREE} />
          <G clipPath="url(#weave)">
            <Thread id="agree-over" {...AGREE} />
          </G>
        </Svg>
      </Animated.View>
      <Animated.View entering={rise(2)} style={s.name}>
        <DebatesMark size={40} />
        <Text
          style={s.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.2}
        >
          Trillion
        </Text>
      </Animated.View>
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
  art: { flex: 1, overflow: "hidden", marginBottom: 12 },
  name: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingBottom: 24,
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
