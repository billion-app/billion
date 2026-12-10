/**
 * A big number on an odometer: each digit is a strip of 0-9 that rolls to
 * its place. On a profile's first open the strips start at zero, so the
 * total counts up once. Under Reduce Motion the digits are simply there.
 */
import type { StyleProp, TextStyle } from "react-native";
import { useEffect, useRef } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { EASE_OUT } from "../kit";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const ROLL_MS = 900;
/** Later digits start a beat after the first, so the number settles left to right. */
const DIGIT_STAGGER_MS = 70;

/**
 * Places above the ones stay clear until the roll begins, so a count that
 * climbs to 29 reads "0" and then "29", never "00".
 */
function useLate(late: boolean, delay: number) {
  const seen = useSharedValue(late ? 0 : 1);
  useEffect(() => {
    if (!late) return;
    seen.value = withDelay(
      delay,
      withTiming(1, {
        duration: 160,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [late, delay, seen]);
  return useAnimatedStyle(() => ({ opacity: seen.value }));
}

function Digit({
  digit,
  size,
  color,
  fromZero,
  late,
  delay,
}: {
  digit: number;
  size: number;
  color: string;
  fromZero: boolean;
  late: boolean;
  delay: number;
}) {
  const height = Math.round(size * 1.08);
  const arrive = useLate(late, delay);
  const at = useSharedValue(fromZero ? 0 : digit);
  const rolled = useRef(false);
  useEffect(() => {
    const wait = rolled.current ? 0 : delay;
    rolled.current = true;
    at.value = withDelay(
      wait,
      withTiming(digit, {
        duration: ROLL_MS,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [digit, at, delay]);
  const strip = useAnimatedStyle(() => ({
    transform: [{ translateY: -at.value * height }],
  }));
  const face = [
    styles.digit,
    { color, fontSize: size, height, lineHeight: height },
  ];
  // The column is as wide as its own digit, so a 1 sits tight against its
  // neighbours. The clip reaches past it on both sides, or a wider digit
  // rolling through would lose its edges.
  const reach = Math.round(size * 0.2);
  return (
    <Animated.View
      style={[
        {
          height,
          overflow: "hidden",
          marginHorizontal: -reach,
          paddingHorizontal: reach,
        },
        arrive,
      ]}
    >
      <Text style={[face, styles.sizer]} allowFontScaling={false}>
        {digit}
      </Text>
      <Animated.View style={[styles.strip, strip]}>
        {DIGITS.map((d) => (
          <Text key={d} style={face} allowFontScaling={false}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </Animated.View>
  );
}

function Mark({
  char,
  face,
  late,
  delay,
}: {
  char: string;
  face: StyleProp<TextStyle>;
  late: boolean;
  delay: number;
}) {
  const arrive = useLate(late, delay);
  return (
    <Animated.Text style={[face, arrive]} allowFontScaling={false}>
      {char}
    </Animated.Text>
  );
}

export function RollUp({
  text,
  size: baseSize,
  color,
  fromZero = false,
  delay = 0,
}: {
  /** The formatted number, such as "1,204". */
  text: string;
  /** The digit size at the default text size. */
  size: number;
  color: string;
  fromZero?: boolean;
  delay?: number;
}) {
  // The digits are display type, already several times body size, so they
  // grow with the reader's text size only half as far again.
  const size = Math.round(
    baseSize * Math.min(useWindowDimensions().fontScale, 1.5),
  );
  const chars = [...text];
  const height = Math.round(size * 1.08);
  const lastDigit = chars.reduce(
    (last, char, i) => (/\d/.test(char) ? i : last),
    -1,
  );
  return (
    <View
      style={styles.row}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {chars.map((char, i) => {
        // Keyed from the right, so the ones column stays the ones column
        // when the number gains a digit.
        const key = chars.length - i;
        const digit = /\d/.test(char) ? Number(char) : null;
        const late = fromZero && i < lastDigit;
        return digit === null ? (
          <Mark
            key={key}
            char={char}
            face={[
              styles.digit,
              { color, fontSize: size, height, lineHeight: height },
            ]}
            late={late}
            delay={delay}
          />
        ) : (
          <Digit
            key={key}
            digit={digit}
            size={size}
            color={color}
            fromZero={fromZero}
            late={late}
            delay={delay + i * DIGIT_STAGGER_MS}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  digit: { fontWeight: "800", textAlign: "center" },
  sizer: { opacity: 0 },
  strip: { position: "absolute", top: 0, left: 0, right: 0 },
});
