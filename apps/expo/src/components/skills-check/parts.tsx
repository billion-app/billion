import type { ReactNode } from "react";
import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import {
  D,
  DebateSymbol,
  DURATION,
  EASE_OUT,
  PressScale,
  SPRING,
  SYMBOL,
} from "~/components/debate/kit";

export const SIDE_MARGIN = 20;
const IDLE_RING = "#48484A";
/** Secondary text: explanations a person needs to read, above muted asides. */
export const SECONDARY = "#AEAEB2";
const WRONG = "#636366";

/** Header parts that come and go with a step fade, never cut. */
const headerIn = FadeIn.duration(DURATION.enter).reduceMotion(
  ReduceMotion.System,
);
const headerOut = FadeOut.duration(DURATION.small).reduceMotion(
  ReduceMotion.System,
);

export function Header({
  title,
  onClose,
  closeLabel,
  closeHint,
  onBack,
  backLabel,
}: {
  title?: string;
  onClose?: () => void;
  closeLabel: string;
  closeHint?: string;
  onBack?: () => void;
  backLabel?: string;
}) {
  return (
    <View style={s.header}>
      <View style={s.headerSide}>
        {onBack ? (
          <Animated.View entering={headerIn} exiting={headerOut}>
            <PressScale
              onPress={onBack}
              hitSlop={8}
              style={s.headerButton}
              accessibilityRole="button"
              accessibilityLabel={backLabel}
            >
              <DebateSymbol name={SYMBOL.back} color={D.muted} size={19} />
            </PressScale>
          </Animated.View>
        ) : null}
      </View>
      <Animated.Text
        key={title ?? ""}
        entering={headerIn}
        exiting={headerOut}
        style={s.headerTitle}
        numberOfLines={1}
        accessibilityRole="header"
        maxFontSizeMultiplier={1.6}
      >
        {title ?? ""}
      </Animated.Text>
      <View style={[s.headerSide, s.headerRight]}>
        {onClose ? (
          <Animated.View entering={headerIn} exiting={headerOut}>
            <PressScale
              onPress={onClose}
              hitSlop={8}
              style={s.headerButton}
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              accessibilityHint={closeHint}
            >
              <Text style={s.close} maxFontSizeMultiplier={1.6}>
                {closeLabel}
              </Text>
            </PressScale>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

export function ProgressBar({
  value,
  label,
  now,
  max,
}: {
  value: number;
  label: string;
  now: number;
  max: number;
}) {
  const scale = useSharedValue(value);
  useEffect(() => {
    scale.value = withSpring(value, SPRING);
  }, [value, scale]);
  const fill = useAnimatedStyle(() => ({
    transform: [{ scaleX: scale.value }],
  }));
  return (
    <Animated.View
      entering={headerIn}
      exiting={headerOut}
      style={s.barTrack}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now }}
    >
      <Animated.View style={[s.barFill, fill]} />
    </Animated.View>
  );
}

/**
 * How an option looks. `right` and `wrong` appear only in lessons, where the
 * practice answer is part of the lesson; the graded check uses only
 * `idle` and `selected`.
 */
export type OptionLook =
  | "idle"
  | "selected"
  | "right"
  | "wrong"
  | "dimmed"
  /** Eliminated by an earlier try: faded and struck through, never ringed like a pick. */
  | "ruledOut";

export function Option({
  text,
  look,
  note,
  onPress,
  disabled,
  accessibilityLabel,
}: {
  text: string;
  look: OptionLook;
  note?: string;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const reduce = useReducedMotion();
  const marked = look === "selected" || look === "right" || look === "wrong";
  const level = useSharedValue(marked ? 1 : 0);
  const faded = look === "dimmed" || look === "ruledOut";
  const fade = useSharedValue(faded ? 0.45 : 1);
  useEffect(() => {
    const timing = { duration: DURATION.small, easing: EASE_OUT };
    level.value = withTiming(marked ? 1 : 0, timing);
    fade.value = withTiming(faded ? 0.45 : 1, timing);
  }, [marked, faded, level, fade]);
  const ring = look === "wrong" ? WRONG : D.text;
  const card = useAnimatedStyle(() => ({
    borderColor: interpolateColor(level.value, [0, 1], ["rgba(0,0,0,0)", ring]),
    opacity: fade.value,
  }));
  const dotFill = useAnimatedStyle(() => ({
    opacity: level.value,
    transform: [{ scale: reduce ? 1 : 0.4 + 0.6 * level.value }],
  }));
  const mark =
    look === "right" ? SYMBOL.check : look === "wrong" ? SYMBOL.cross : null;
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.98}
      accessibilityRole="radio"
      accessibilityState={{
        selected: look === "selected" || look === "right" || look === "wrong",
        disabled,
      }}
      accessibilityLabel={accessibilityLabel ?? text}
      style={s.optionPress}
    >
      <Animated.View style={[s.option, card]}>
        <View style={[s.dot, { borderColor: marked ? ring : IDLE_RING }]}>
          {look === "ruledOut" ? (
            <DebateSymbol
              name={SYMBOL.cross}
              color={D.muted}
              size={11}
              weight="bold"
            />
          ) : null}
          <Animated.View
            style={[
              s.dotFill,
              { backgroundColor: look === "wrong" ? WRONG : D.text },
              dotFill,
            ]}
          >
            {mark ? (
              <DebateSymbol
                name={mark}
                color={D.onAccent}
                size={11}
                weight="bold"
              />
            ) : null}
          </Animated.View>
        </View>
        <View style={s.optionBody}>
          <Text style={[s.optionText, look === "ruledOut" && s.optionRuledOut]}>
            {text}
          </Text>
          {note ? <Text style={s.optionNote}>{note}</Text> : null}
        </View>
      </Animated.View>
    </PressScale>
  );
}

/** `secondary` is the quieter choice beside a white or accent button. */
export type ButtonTone = "accent" | "white" | "secondary";

export function Button({
  label,
  onPress,
  tone = "white",
  disabled,
  busy,
  busyLabel,
  dimmed,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  tone?: ButtonTone;
  disabled?: boolean;
  busy?: boolean;
  busyLabel?: string;
  /** Looks disabled but still answers a tap, to point at what's missing. */
  dimmed?: boolean;
  accessibilityHint?: string;
}) {
  const ink = tone === "secondary" ? D.text : D.onAccent;
  const shown = busy && busyLabel ? busyLabel : label;
  const off = (disabled ?? false) || (busy ?? false);
  return (
    <PressScale
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={shown}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: off, busy }}
      style={[
        s.button,
        tone === "accent" && { backgroundColor: D.accent },
        tone === "white" && { backgroundColor: D.text },
        tone === "secondary" && { backgroundColor: D.button },
        ((disabled ?? false) || (dimmed ?? false)) && !busy && s.buttonDisabled,
      ]}
    >
      {busy ? <ActivityIndicator color={ink} style={s.spinner} /> : null}
      <Text style={[s.buttonText, { color: ink }]} maxFontSizeMultiplier={1.8}>
        {shown}
      </Text>
    </PressScale>
  );
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[s.card, style]}>{children}</View>;
}

/** Initials in a grey disc, for the made-up people in lesson posts. */
export function Initials({ name }: { name: string }) {
  const letters = name
    .replace(/\./g, "")
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2);
  return (
    <View style={s.avatar} accessibilityElementsHidden>
      <Text style={s.avatarText} maxFontSizeMultiplier={1.4}>
        {letters}
      </Text>
    </View>
  );
}

export function Kicker({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
}) {
  return <Text style={[s.kicker, style]}>{children}</Text>;
}

export const s = StyleSheet.create({
  header: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  headerSide: { width: 76, justifyContent: "center" },
  headerRight: { alignItems: "flex-end" },
  headerButton: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    color: D.text,
    fontSize: 16,
    fontWeight: "600",
  },
  close: { color: D.muted, fontSize: 16 },
  barTrack: {
    marginHorizontal: SIDE_MARGIN,
    marginTop: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: D.button,
    overflow: "hidden",
  },
  barFill: {
    flex: 1,
    borderRadius: 2,
    backgroundColor: D.text,
    transformOrigin: "left",
  },
  option: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    backgroundColor: D.card,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
  },
  optionPress: { marginBottom: 8 },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    marginTop: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  dotFill: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  optionBody: { flex: 1, gap: 6 },
  optionText: { color: D.text, fontSize: 16, lineHeight: 22 },
  optionRuledOut: { color: D.muted, textDecorationLine: "line-through" },
  optionNote: { color: SECONDARY, fontSize: 14, lineHeight: 20 },
  button: {
    minHeight: 52,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { fontSize: 17, fontWeight: "600", textAlign: "center" },
  spinner: { marginRight: 8 },
  card: {
    backgroundColor: D.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#545458",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: D.text, fontSize: 13, fontWeight: "600" },
  kicker: { color: D.muted, fontSize: 13 },
  h1: {
    color: D.text,
    fontSize: 26,
    lineHeight: 31,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  prompt: {
    color: D.text,
    fontSize: 19,
    lineHeight: 25,
    fontWeight: "600",
  },
  lead: { color: D.text, fontSize: 17, lineHeight: 25 },
  body: { color: D.text, fontSize: 16, lineHeight: 22 },
  muted: { color: D.muted, fontSize: 15, lineHeight: 21 },
  small: { color: D.muted, fontSize: 13, lineHeight: 18 },
  secondary: { color: SECONDARY, fontSize: 14, lineHeight: 19 },
  list: { backgroundColor: D.card, borderRadius: 14, overflow: "hidden" },
  listRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    alignItems: "flex-start",
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: D.hair,
    marginLeft: 14,
  },
});
