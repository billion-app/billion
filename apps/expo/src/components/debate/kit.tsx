/**
 * Colour rules: blue and pink only ever mean Yes and No; green and red only
 * ever mean "backs up" and "challenges". Buttons are neutral; colour marks
 * what a response *is*. Anything that animates a side animates both sides the
 * same way.
 */
import type { SymbolViewProps } from "expo-symbols";
import type { ReactNode } from "react";
import type {
  PressableProps,
  StyleProp,
  TextStyle,
  ViewStyle,
} from "react-native";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused } from "expo-router";
import { SymbolView } from "expo-symbols";

import type { PostKind, Side } from "@acme/validators";

import { accent } from "~/design/accent";

type SFName = Extract<SymbolViewProps["name"], string>;

export const D = {
  bg: "#101010",
  card: "#1C1C1E",
  button: "#2C2C2E",
  sheet: "#121213",
  hair: "#2A2A2C",
  text: "#F3F5F7",
  muted: "#8E8E93",
  /** Text that carries meaning or opens something: brighter than `muted`. */
  secondary: "#AEAEB2",
  faint: "#636366",
  accent: accent.main,
  onAccent: "#000000",
  /** Amber is for what someone owes: "2 waiting on you". */
  owed: "#FF9F0A",
  yes: "#0A84FF",
  no: "#FF4FA0",
  danger: "#FF453A",
  /** Nacho's greys: names stay pure white, quiet words a warmer grey. */
  name: "#FFFFFF",
  soft: "#A1A1AA",
  line: "rgba(243,245,247,0.13)",
  edge: "rgba(255,255,255,0.22)",
  /** The line joining a post to the faces of who replied. */
  thread: "#35383B",
} as const;

export const SIDE_COLOR: Record<Side, string> = { yes: D.yes, no: D.no };

/**
 * Trillion's mark: the Yes blue and the No pink, always half and half. It is
 * decoration that says "this is an argument", never a score or a tally.
 * Text near it stays white or grey.
 */
export const TRILLION_SPLIT = [D.yes, D.no] as const;

/** An even blue and pink bar. */
export function SplitMark({ height = 4 }: { height?: number }) {
  return (
    <View
      style={[styles.split, { height, borderRadius: height / 2 }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View
        style={[styles.splitHalf, { backgroundColor: TRILLION_SPLIT[0] }]}
      />
      <View
        style={[styles.splitHalf, { backgroundColor: TRILLION_SPLIT[1] }]}
      />
    </View>
  );
}

/** A count on Trillion's blue-to-pink pill, as on the bill reader's Debate tab. */
export function TrillionBadge({ count }: { count: number }) {
  return (
    <LinearGradient
      colors={TRILLION_SPLIT}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={styles.badge}
    >
      <Text style={styles.badgeText} allowFontScaling={false}>
        {count}
      </Text>
    </LinearGradient>
  );
}

export interface VerbLook {
  color: string;
  symbol: SFName;
}

/**
 * The symbols are one family (speech bubbles) so the verb bar reads as one
 * set of four.
 */
export const VERB: Record<PostKind, VerbLook> = {
  argument: { color: D.text, symbol: "text.bubble" },
  challenge: { color: "#FF453A", symbol: "exclamationmark.bubble" },
  back_up: { color: "#30D158", symbol: "checkmark.bubble" },
  // Red and green mark only challenged and backed up; amber is what you owe.
  ask_proof: { color: "#A1A1AA", symbol: "questionmark.bubble" },
  condition: { color: "#A1A1AA", symbol: "arrow.triangle.branch" },
  // Green is reserved for "backs up", so proof stays neutral.
  proof: { color: D.text, symbol: "doc.text.magnifyingglass" },
};

export const SYMBOL = {
  mindChanged: "arrow.triangle.2.circlepath",
  lock: "lock.fill",
  unlocked: "lock.open.fill",
  framework: "scalemass",
  share: "square.and.arrow.up",
  inbox: "tray",
  inboxFull: "tray.full",
  source: "doc.text",
  steps: "list.number",
  linkedDebate: "arrow.triangle.turn.up.right.diamond",
  more: "ellipsis",
  close: "xmark",
  chevron: "chevron.right",
  back: "chevron.left",
  check: "checkmark",
  cross: "xmark",
  offline: "wifi.slash",
  unreachable: "icloud.slash",
  error: "exclamationmark.triangle",
} as const satisfies Record<string, SFName>;

export function DebateSymbol({
  name,
  color = D.text,
  size = 17,
  weight = "regular",
  style,
}: {
  name: SFName;
  color?: string;
  size?: number;
  weight?: SymbolViewProps["weight"];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <SymbolView
      name={name}
      tintColor={color}
      size={size}
      weight={weight}
      style={[{ width: size, height: size }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}

export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

export const DURATION = {
  press: 120,
  small: 180,
  enter: 220,
  screen: 260,
} as const;

/** For anything not thrown by a finger. */
export const SPRING = {
  duration: 380,
  dampingRatio: 1,
  reduceMotion: ReduceMotion.System,
} as const;

export const enterRow = FadeInDown.withInitialValues({
  opacity: 0,
  transform: [{ translateY: 8 }],
})
  .duration(DURATION.enter)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.System);

export const exitRow = FadeOut.duration(DURATION.small).reduceMotion(
  ReduceMotion.System,
);

export const fadeIn = FadeIn.duration(DURATION.enter).reduceMotion(
  ReduceMotion.System,
);

export const listLayout = LinearTransition.duration(DURATION.enter)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.System);

/**
 * Content that opens and closes in place. Its height grows from nothing, so
 * what follows is pushed down (or pulled back up) on every frame while the
 * content fades with it; nothing ever draws over its neighbours.
 */
export function Unfold({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  const [height, setHeight] = useState(0);
  const progress = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, {
      duration: DURATION.screen,
      easing: EASE_OUT,
      reduceMotion: ReduceMotion.System,
    });
  }, [open, progress]);
  const clip = useAnimatedStyle(() => ({ height: progress.value * height }));
  const content = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (progress.value - 1) * 8 }],
  }));
  return (
    <Animated.View
      style={[styles.unfoldClip, clip]}
      pointerEvents={open ? "auto" : "none"}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? "auto" : "no-hide-descendants"}
    >
      <Animated.View
        style={[styles.unfoldContent, content]}
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

/* Haptics: only on meaningful moments (commit, success, error), on the same
 * frame as the visual change. Never on scroll or on every press. */

const canBuzz = Platform.OS === "ios" || Platform.OS === "android";

export const haptic = {
  /** Opening a composer, choosing a verb or a part. */
  tap() {
    if (canBuzz) void Haptics.selectionAsync();
  },
  /** A post sent, a mind change recorded. */
  commit() {
    if (canBuzz) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  },
  /** Passing the skills check. */
  success() {
    if (canBuzz)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  },
  /** A locked verb, a rejected post. */
  warning() {
    if (canBuzz)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  },
  error() {
    if (canBuzz)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  },
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function PressScale({
  children,
  style,
  onPressIn,
  onPressOut,
  scaleTo = 0.97,
  ...props
}: Omit<PressableProps, "children" | "style"> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
}) {
  const reduce = useReducedMotion();
  const pressed = useSharedValue(0);
  // The animated opacity replaces the style's own, so a dimmed (disabled)
  // style would otherwise render at full strength.
  const styleOpacity = (StyleSheet.flatten(style) as ViewStyle | undefined)
    ?.opacity;
  const restOpacity = typeof styleOpacity === "number" ? styleOpacity : 1;
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - scaleTo) * pressed.value }],
    opacity: restOpacity * (reduce ? 1 - 0.25 * pressed.value : 1),
  }));
  return (
    <AnimatedPressable
      {...props}
      style={[style, animated]}
      onPressIn={(event) => {
        pressed.value = withTiming(1, {
          duration: DURATION.press,
          easing: EASE_OUT,
        });
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.value = withTiming(0, {
          duration: DURATION.small,
          easing: EASE_OUT,
        });
        onPressOut?.(event);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}

/**
 * How long a count's digits take to roll over. A sine ease-in-out leaves the
 * digits visibly still for the first and last sixth of it, so the travel
 * the eye sees is about 270 ms. A steeper curve (cubic, or an ease-out)
 * moves them in about half the time and reads as a swap.
 */
const ROLL_MS = 400;
const ROLL_EASING = Easing.bezier(0.37, 0, 0.63, 1);

/**
 * The number the words beside a RollingCount should agree with: it changes
 * halfway through the roll, when the new digits have mostly arrived, so a
 * line never reads "1 responses" while the 1 is still leaving.
 */
export function useRolledCount(value: number): number {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (shown === value) return;
    const id = setTimeout(() => setShown(value), ROLL_MS / 2);
    return () => clearTimeout(id);
  }, [value, shown]);
  return shown;
}

/**
 * A count that rolls when it changes: the old number leaves upward and the
 * new one rises in from below when it grows, the reverse when it shrinks,
 * each travelling one full line. Under reduce motion they cross-fade in
 * place. Screen readers hear only the final text.
 */
export function RollingCount({
  value,
  format = String,
  style,
}: {
  value: number;
  format?: (n: number) => string;
  style?: StyleProp<TextStyle>;
}) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState<{
    value: number;
    previous: number | null;
    direction: 1 | -1;
  }>({ value, previous: null, direction: 1 });
  if (shown.value !== value)
    setShown({
      value,
      previous: shown.value,
      direction: value > shown.value ? 1 : -1,
    });
  const [lineHeight, setLineHeight] = useState(16);
  const progress = useSharedValue(1);
  // A layout effect resets progress before the new digit is painted, so the
  // new value never shows for a frame before it rolls in.
  useLayoutEffect(() => {
    if (shown.previous === null) return;
    progress.value = 0;
    progress.value = withTiming(1, {
      duration: ROLL_MS,
      easing: ROLL_EASING,
    });
  }, [shown, progress]);
  const travel = reduce ? 0 : lineHeight * shown.direction;
  const incoming = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * travel }],
  }));
  const outgoing = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: -progress.value * travel }],
  }));
  return (
    <View
      style={styles.rollClip}
      onLayout={(event) => setLineHeight(event.nativeEvent.layout.height)}
    >
      <Animated.Text style={[style, incoming]}>{format(value)}</Animated.Text>
      {shown.previous !== null ? (
        <Animated.Text
          style={[style, styles.rollOut, outgoing]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {format(shown.previous)}
        </Animated.Text>
      ) : null}
    </View>
  );
}

/**
 * A value that holds still while the screen is covered (by a sheet or another
 * screen) and catches up `delayMs` after it shows again, so a count rolls
 * where it can be seen instead of under the sheet that changed it.
 */
export function useSeenValue<T>(value: T, delayMs: number): T {
  const focused = useIsFocused();
  const [seen, setSeen] = useState(value);
  useEffect(() => {
    if (!focused || seen === value) return;
    const id = setTimeout(() => setSeen(value), delayMs);
    return () => clearTimeout(id);
  }, [focused, value, seen, delayMs]);
  return seen;
}

/**
 * How long after the screen regains focus a form sheet or modal finishes
 * leaving: focus returns the moment the sheet starts to go, and a modal takes
 * 9-10 frames at 30fps to clear.
 */
export const AFTER_SHEET_MS = 320;

/**
 * A brief highlight behind something that just changed (a step that was
 * challenged, a quote that got answered): fades in fast, out slowly. It marks
 * the change without moving anything.
 */
export function useFlash(trigger: unknown, color: string = D.accent) {
  const level = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    level.value = withSequence(
      withTiming(1, { duration: DURATION.small, easing: EASE_OUT }),
      withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) }),
    );
  }, [trigger, level]);
  return useAnimatedStyle(() => ({
    backgroundColor: color,
    opacity: level.value * 0.22,
  }));
}

/** A placeholder block for loading skeletons. Holds still under reduce motion. */
export function SkeletonBlock({
  width,
  height = 14,
  radius = 6,
  style,
}: {
  width: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    pulse.value = withTiming(1, { duration: 900, easing: EASE_IN_OUT });
    const id = setInterval(() => {
      pulse.value = withTiming(pulse.value > 0.5 ? 0 : 1, {
        duration: 900,
        easing: EASE_IN_OUT,
      });
    }, 900);
    return () => clearInterval(id);
  }, [reduce, pulse]);
  const animated = useAnimatedStyle(() => ({
    opacity: 0.5 + 0.3 * pulse.value,
  }));
  return (
    <Animated.View
      style={[
        { width, height, borderRadius: radius, backgroundColor: D.button },
        animated,
        style,
      ]}
    />
  );
}

export function SideLabel({ side, label }: { side: Side; label: string }) {
  return (
    <Text
      style={[styles.side, { color: SIDE_COLOR[side] }]}
      maxFontSizeMultiplier={1.6}
    >
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  rollClip: { overflow: "hidden" },
  unfoldClip: { overflow: "hidden" },
  unfoldContent: { position: "absolute", left: 0, right: 0, top: 0 },
  rollOut: { position: "absolute", left: 0, top: 0 },
  side: { fontSize: 13, fontWeight: "600" },
  split: { flexDirection: "row", overflow: "hidden", alignSelf: "stretch" },
  splitHalf: { flex: 1 },
  badge: {
    minWidth: 20,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
});
