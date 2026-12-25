/**
 * The first screen of Trillion. Its art is our own pen nib, drawn large in two
 * halves: Yes and No slide in from either side to make one point, and a drop
 * of ink falls from it.
 */
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeInLeft,
  FadeInRight,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { Glyph } from "../debate/glyphs";
import { D, PressScale } from "../debate/kit";
import { DebatesMark } from "./DebatesMark";
import { rise } from "./StepFrame";

/** The two halves of the mark's nib, on its 48 box, with the slit between. */
const LEFT = "M6 6H23.5V43L17 30V15H6Z";
const RIGHT = "M42 6H24.5V43L31 30V15H42Z";
const WIDTH = 240;
/** The drop's own box, under the point, in the same units as the nib. */
const DROP = "M24 46C24 46 27 50.2 27 52.2a3 3 0 0 1-6 0C21 50.2 24 46 24 46Z";

function Half({ d, color }: { d: string; color: string }) {
  return (
    <Svg width={WIDTH} height={WIDTH} viewBox="0 0 48 48">
      <Path
        d={d}
        fill={color}
        stroke={color}
        strokeWidth={0.8}
        strokeLinejoin="round"
      />
      {/* The breather hole, cut from both halves at once. */}
      <Circle cx={24} cy={22} r={3.6} fill={D.bg} />
    </Svg>
  );
}

function Nib() {
  const fall = useSharedValue(0);
  useEffect(() => {
    fall.set(
      withDelay(
        1100,
        withRepeat(
          withSequence(
            withTiming(1, {
              duration: 1800,
              easing: Easing.in(Easing.quad),
              reduceMotion: ReduceMotion.System,
            }),
            withTiming(0, { duration: 0 }),
          ),
          -1,
        ),
      ),
    );
  }, [fall]);
  const drop = useAnimatedStyle(() => {
    const at = fall.get();
    return {
      opacity: at === 0 ? 0 : at < 0.7 ? 1 : (1 - at) / 0.3,
      transform: [{ translateY: at * 36 }],
    };
  });
  const join = (from: typeof FadeInLeft) =>
    from.duration(800).delay(150).reduceMotion(ReduceMotion.System);

  return (
    <View
      style={s.nib}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={s.halves}>
        <Animated.View entering={join(FadeInLeft)} style={s.half}>
          <Half d={LEFT} color={"#0A84FF"} />
        </Animated.View>
        <Animated.View entering={join(FadeInRight)} style={s.half}>
          <Half d={RIGHT} color={"#FF4FA0"} />
        </Animated.View>
      </View>
      <Animated.View style={drop}>
        <Svg width={WIDTH} height={WIDTH / 4} viewBox="0 45 48 12">
          <Path d={DROP} fill={D.text} />
        </Svg>
      </Animated.View>
    </View>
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
      <View style={s.art}>
        <Nib />
      </View>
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
      <Animated.Text
        entering={rise(3)}
        style={s.line}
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
  art: { flex: 1, alignItems: "center", justifyContent: "center" },
  nib: { alignItems: "center" },
  halves: { width: WIDTH, height: WIDTH },
  half: { position: "absolute" },
  line: {
    ...sf.semibold,
    color: D.soft,
    fontSize: 19,
    textAlign: "center",
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  name: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingBottom: 10,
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
