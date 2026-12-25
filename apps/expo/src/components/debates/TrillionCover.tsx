/**
 * The first screen of Trillion. Its art is our own: a knot of threads saying
 * what people say in a debate, with Agree blue and Disagree pink woven on top.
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
import Svg, { Path, Text as SvgText, TextPath, TSpan } from "react-native-svg";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { Glyph } from "../debate/glyphs";
import { D, PressScale } from "../debate/kit";
import { DebatesMark } from "./DebatesMark";
import { rise } from "./StepFrame";

const DriftingWords = Animated.createAnimatedComponent(TextPath);
/** How far the words slide along their thread before easing back. */
const DRIFT = 160;

type Words =
  | "debate.position.agree"
  | "debate.position.disagree"
  | "trillionWelcome.why"
  | "trillionWelcome.proof"
  | "trillionWelcome.mind";

/** Back to front, on a 390 by 640 canvas that bleeds off every side. */
const THREADS: {
  words: Words;
  d: string;
  color: string;
  /** Slides the words along, so crossings fall between them. */
  offset: number;
}[] = [
  {
    words: "trillionWelcome.proof",
    d: "M-60 150 C 80 -20 330 20 300 170 C 270 310 40 250 60 130 C 80 45 290 75 450 250",
    color: "#FFFFFF",
    offset: -20,
  },
  {
    words: "trillionWelcome.mind",
    d: "M450 40 C 250 60 130 260 210 390 C 290 520 430 430 370 330 C 290 200 60 420 -60 620",
    color: "#FFFFFF",
    offset: -60,
  },
  {
    words: "trillionWelcome.why",
    d: "M-60 330 C 80 260 210 440 150 540 C 90 640 -20 540 40 450 C 130 320 330 640 450 560",
    color: "#FFFFFF",
    offset: -10,
  },
  {
    words: "debate.position.disagree",
    d: "M-50 540 C 90 620 140 430 200 320 C 270 190 330 80 450 140",
    color: "#FF4FA0",
    offset: -25,
  },
  {
    words: "debate.position.agree",
    d: "M-50 220 C 90 150 150 250 200 330 C 260 440 320 540 450 450",
    color: "#0A84FF",
    offset: 0,
  },
];

function Thread({ words, d, color, offset }: (typeof THREADS)[number]) {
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
      <Path d={d} stroke={D.bg} strokeWidth={52} fill="none" />
      <Path id={words} d={d} stroke={color} strokeWidth={42} fill="none" />
      <SvgText fill="#000000" fontSize={20} fontWeight="800" letterSpacing={2}>
        <DriftingWords
          href={`#${words}`}
          startOffset={offset}
          animatedProps={moving}
        >
          <TSpan dy={7}>
            {/* Non-breaking spaces, which the SVG does not collapse. */}
            {`${t(words).toUpperCase()}\u00a0\u00a0·\u00a0\u00a0`.repeat(16)}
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
          viewBox="0 -45 390 695"
          preserveAspectRatio="xMidYMid meet"
        >
          {THREADS.map((thread) => (
            <Thread key={thread.words} {...thread} />
          ))}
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
