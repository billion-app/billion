/**
 * The first screen of Trillion, drawn from our own art: two of the characters,
 * one to a side, send their ribbons into the pen nib, which writes the name.
 */
import type { SharedValue } from "react-native-reanimated";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  ReduceMotion,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Defs,
  G,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
  TextPath,
  TSpan,
} from "react-native-svg";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { Glyph } from "../debate/glyphs";
import { D, PressScale } from "../debate/kit";
import { MascotAt } from "../debate/Mascot";
import { NIB } from "./DebatesMark";
import { rise } from "./StepFrame";
import { LETTERS } from "./TrillionBrand";

const DriftingWords = Animated.createAnimatedComponent(TextPath);
/** How far the words slide along their thread before easing back. */
const DRIFT = 160;

/** One ribbon from each character down into the nib, on a 390-wide canvas. */
const AGREE = {
  words: "debate.position.agree",
  d: "M90 130 C 90 232 300 214 300 285 C 300 356 207 338 207 418",
  color: "#0A84FF",
  offset: 0,
} as const;
const DISAGREE = {
  words: "debate.position.disagree",
  d: "M300 130 C 300 232 90 214 90 285 C 90 356 183 338 183 418",
  color: "#FF4FA0",
  offset: -30,
} as const;

function Thread({ words, d, color, offset }: typeof AGREE | typeof DISAGREE) {
  const { t } = useAppTranslation();
  const id = words.replaceAll(".", "-");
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
      <Path d={d} stroke={D.bg} strokeWidth={42} fill="none" />
      <Path id={id} d={d} stroke={color} strokeWidth={30} fill="none" />
      <SvgText
        fill="url(#cover-words)"
        fontSize={13}
        fontWeight="800"
        letterSpacing={3}
      >
        <DriftingWords
          href={`#${id}`}
          startOffset={offset}
          animatedProps={moving}
        >
          <TSpan dy={4.6}>
            {/* Non-breaking spaces, which the SVG does not collapse. */}
            {`${t(words).toUpperCase()}${"\u00a0".repeat(8)}`.repeat(14)}
          </TSpan>
        </DriftingWords>
      </SvgText>
    </>
  );
}

const Ink = Animated.createAnimatedComponent(Path);

interface Stroke {
  d: string;
  length: number;
}

/** The line the ink takes from the point of the nib to the first letter. */
const SWASH: Stroke = {
  d: "M195 503 C 195 535 62 508 66 546",
  length: 190,
};
/** How much of the writing the swash takes; the letters share the rest. */
const LEAD = 0.2;
const WORD_LENGTH = LETTERS.reduce((total, stroke) => total + stroke.length, 0);
const WORD = LETTERS.map((stroke, index) => ({
  ...stroke,
  from:
    LEAD +
    ((1 - LEAD) *
      LETTERS.slice(0, index).reduce((total, s) => total + s.length, 0)) /
      WORD_LENGTH,
  share: ((1 - LEAD) * stroke.length) / WORD_LENGTH,
}));

/** A stroke that draws itself while `ink` passes through its share. */
function Written({
  stroke,
  from,
  share,
  width,
  ink,
}: {
  stroke: Stroke;
  from: number;
  share: number;
  width: number;
  ink: SharedValue<number>;
}) {
  const { d, length } = stroke;
  const props = useAnimatedProps(() => {
    const done = Math.max(0, Math.min(1, (ink.get() - from) / share));
    return {
      strokeDashoffset: length * (1 - done),
      // A round cap would otherwise leave a dot where nothing is written yet.
      strokeOpacity: done > 0 ? 1 : 0,
    };
  });
  return (
    <Ink
      d={d}
      animatedProps={props}
      stroke={D.text}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={[length, length + width]}
      fill="none"
    />
  );
}

/** Writes the name once, and leaves it written. */
function Signature() {
  const ink = useSharedValue(0);
  useEffect(() => {
    ink.set(
      withDelay(
        500,
        withTiming(1, { duration: 2600, reduceMotion: ReduceMotion.System }),
        ReduceMotion.System,
      ),
    );
  }, [ink]);
  return (
    <>
      <Written stroke={SWASH} from={0} share={LEAD} width={3} ink={ink} />
      <G transform="translate(68 540) scale(1.55)">
        <G transform="translate(10 0) skewX(-10)">
          {WORD.map((stroke) => (
            <Written
              key={stroke.d}
              stroke={stroke}
              from={stroke.from}
              share={stroke.share}
              width={7}
              ink={ink}
            />
          ))}
        </G>
      </G>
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
    <View
      style={[s.screen, { paddingTop: insets.top }]}
      testID="trillion-cover"
    >
      <Animated.View
        entering={FadeIn.duration(600).reduceMotion(ReduceMotion.System)}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={s.art}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 45 390 575"
          preserveAspectRatio="xMidYMid meet"
        >
          <Defs>
            {/* The words fade in below the faces, so none starts half cut. */}
            <LinearGradient
              id="cover-words"
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="195"
              x2="0"
              y2="265"
            >
              <Stop offset="0" stopColor="#000000" stopOpacity="0" />
              <Stop offset="1" stopColor="#000000" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Thread {...AGREE} />
          <Thread {...DISAGREE} />
          <MascotAt name="" mascot="drop" x={90} y={112} r={60} bare />
          <MascotAt name="" mascot="heart" x={300} y={112} r={60} bare />
          <G transform="translate(135 392) scale(2.5)">
            <Path d={NIB} fill={D.text} fillRule="evenodd" />
          </G>
          <Signature />
        </Svg>
      </Animated.View>
      <Animated.Text
        entering={rise(2)}
        style={s.line}
        accessibilityRole="header"
        accessibilityLabel={`Trillion. ${t("trillionWelcome.line")}`}
        maxFontSizeMultiplier={1.4}
      >
        {t("trillionWelcome.line")}
      </Animated.Text>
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
  line: {
    ...sf.semibold,
    color: D.soft,
    fontSize: 20,
    textAlign: "center",
    paddingHorizontal: 24,
    paddingBottom: 28,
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
