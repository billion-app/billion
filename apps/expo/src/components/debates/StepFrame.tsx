/**
 * One welcome step: a big headline, the thing itself laid out like the feed, one
 * white button and a quiet way past it. Each part rises in after the last.
 */
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { sf } from "~/styles";
import { D, PressScale } from "../debate/kit";

export const rise = (order: number) =>
  FadeInDown.delay(order * 90)
    .duration(380)
    .reduceMotion(ReduceMotion.System);

export function StepFrame({
  title,
  children,
  action,
  onAction,
  skip,
  onSkip,
  accent,
  testID,
}: {
  /** The words between asterisks take the accent colour. */
  title: string;
  accent: string;
  children: ReactNode;
  action: string;
  onAction: () => void;
  skip?: string;
  onSkip?: () => void;
  testID: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[s.screen, { paddingTop: insets.top + 24 }]}
      accessibilityViewIsModal
      testID={testID}
    >
      <Animated.View entering={rise(0)}>
        <Text
          style={s.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.3}
        >
          {title.split("*").map((part, i) => (
            <Text key={i} style={i % 2 ? { color: accent } : undefined}>
              {part}
            </Text>
          ))}
        </Text>
      </Animated.View>
      <Animated.View entering={rise(1)} style={s.body}>
        <ScrollView contentContainerStyle={s.content} bounces={false}>
          {children}
        </ScrollView>
      </Animated.View>
      <Animated.View
        entering={rise(2)}
        style={[s.foot, { paddingBottom: Math.max(insets.bottom, 20) }]}
      >
        <PressScale
          style={s.button}
          onPress={onAction}
          accessibilityRole="button"
          testID={`${testID}-continue`}
        >
          <Text style={s.buttonText} maxFontSizeMultiplier={1.4}>
            {action}
          </Text>
        </PressScale>
        {/* Keeps the button at one height when there is nothing to skip. */}
        <Pressable
          onPress={onSkip}
          disabled={!onSkip}
          style={s.skip}
          accessibilityRole={onSkip ? "button" : undefined}
          testID={`${testID}-skip`}
        >
          <Text style={s.skipText} maxFontSizeMultiplier={1.4}>
            {skip}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  title: {
    ...sf.heavy,
    paddingHorizontal: 24,
    color: D.text,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.8,
    textAlign: "center",
  },
  body: { flex: 1, marginTop: 20 },
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 20 },
  foot: { paddingHorizontal: 24, paddingTop: 16 },
  button: {
    minHeight: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.text,
  },
  buttonText: { color: "#000000", fontSize: 17, fontWeight: "700" },
  skip: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  skipText: { color: D.soft, fontSize: 15, fontWeight: "600" },
});
