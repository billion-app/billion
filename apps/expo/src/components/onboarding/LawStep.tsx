/**
 * The lesson. The reader drags a dot round the ring and watches an idea become
 * law, one quarter and one photograph at a time. The button below does the same
 * for anyone who would rather tap.
 */
import { useEffect, useRef } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Line, Text as SvgText } from "react-native-svg";

import { Icon } from "~/components/ui/Icon";
import { accentAlpha } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import {
  followRing,
  fractionAt,
  LESSON_STEPS,
  restingStep,
  stepsReached,
} from "~/utils/law-lesson";
import { midAngle, pointAt } from "~/utils/ring-geometry";
import { LawScene } from "./art/LawScene";
import { step } from "./type";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const STAGES = [
  { title: "onboarding.law0Title", body: "onboarding.law0Body" },
  { title: "onboarding.law1Title", body: "onboarding.law1Body" },
  { title: "onboarding.law2Title", body: "onboarding.law2Body" },
  { title: "onboarding.law3Title", body: "onboarding.law3Body" },
  { title: "onboarding.law4Title", body: "onboarding.law4Body" },
] as const;

export function LawStep({
  reached,
  onReach,
}: {
  /** Steps completed so far, 0 to 4. */
  reached: number;
  onReach: (steps: number) => void;
}) {
  const { t } = useAppTranslation();
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const size = Math.min(width - 64, height * 0.38);
  const stroke = size * 0.12;
  const knob = stroke * 0.62;
  const radius = size / 2 - knob - 2;
  const ring = { size, radius, width: stroke, pull: 0 };
  const around = 2 * Math.PI * radius;
  const inset = size / 2 - radius + stroke / 2 + 8;

  const progress = useSharedValue(reached / LESSON_STEPS);
  /** The same place, readable at once on this thread while a finger is down. */
  const held = useRef({ dragging: false, at: reached / LESSON_STEPS });
  const finished = useSharedValue(reached === LESSON_STEPS ? 1 : 0);

  const rest = (steps: number) => {
    held.current.at = steps / LESSON_STEPS;
    progress.value = reduce
      ? steps / LESSON_STEPS
      : withTiming(steps / LESSON_STEPS, { duration: 420 });
  };

  useEffect(() => {
    if (!held.current.dragging) rest(reached);
    const done = reached === LESSON_STEPS ? 1 : 0;
    finished.value = reduce ? done : withSpring(done, { damping: 9 });
    // `rest` only moves shared values and the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follow the step
  }, [reached]);

  const report = (steps: number) => {
    if (steps !== reached) onReach(steps);
  };
  const move = (x: number, y: number) => {
    const next = followRing(held.current.at, fractionAt(size, x, y));
    held.current.at = next;
    progress.value = next;
    report(stepsReached(next));
  };

  const drag = Gesture.Pan()
    .runOnJS(true)
    .minDistance(2)
    .onStart((event) => {
      held.current.dragging = true;
      move(event.x, event.y);
    })
    .onUpdate((event) => move(event.x, event.y))
    .onFinalize(() => {
      if (!held.current.dragging) return;
      held.current.dragging = false;
      const steps = restingStep(held.current.at);
      rest(steps);
      report(steps);
    });

  const gold = useAnimatedProps(() => ({
    strokeDashoffset: around * (1 - progress.value),
    // A round cap would leave a gold dot behind at the very start.
    opacity: progress.value > 0.004 ? 1 : 0,
  }));
  const dot = useAnimatedProps(() => {
    const turn = progress.value * Math.PI * 2;
    return {
      cx: size / 2 + radius * Math.sin(turn),
      cy: size / 2 - radius * Math.cos(turn),
      opacity: progress.value > 0.995 ? 0 : 1,
    };
  });
  const medal = useAnimatedStyle(() => ({
    opacity: Math.min(finished.value * 2, 1),
    transform: [{ scale: finished.value }],
  }));

  const stage = STAGES[reached] ?? STAGES[0];
  const count = t("onboarding.lawStep", { step: reached });

  return (
    <View style={s.root}>
      <Text style={[step.headline, s.headline]} accessibilityRole="header">
        {t("onboarding.lawTitle")}
      </Text>

      <GestureDetector gesture={drag}>
        <View
          collapsable={false}
          style={[s.ring, { width: size, height: size }]}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t(stage.title)}
          accessibilityValue={{ text: count }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(event) =>
            report(
              Math.max(
                0,
                Math.min(
                  LESSON_STEPS,
                  reached +
                    (event.nativeEvent.actionName === "increment" ? 1 : -1),
                ),
              ),
            )
          }
        >
          <View style={{ position: "absolute", top: inset, left: inset }}>
            <LawScene stage={reached} size={size - inset * 2} />
          </View>
          <Svg width={size} height={size}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={accentAlpha(0.2)}
              strokeWidth={stroke}
            />
            <AnimatedCircle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={P.spark}
              strokeWidth={stroke}
              strokeDasharray={[around, around]}
              animatedProps={gold}
              rotation={-90}
              origin={`${size / 2}, ${size / 2}`}
            />
            {[0, 90, 180, 270].map((degrees) => {
              const from = pointAt(ring, degrees, radius - stroke / 2 - 1);
              const to = pointAt(ring, degrees, radius + stroke / 2 + 1);
              return (
                <Line
                  key={degrees}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="#000000"
                  strokeWidth={6}
                />
              );
            })}
            {[0, 1, 2, 3].map((index) => {
              const at = pointAt(ring, midAngle(index, LESSON_STEPS));
              return (
                <SvgText
                  key={index}
                  x={at.x}
                  y={at.y + stroke * 0.17}
                  fontSize={stroke * 0.5}
                  fontWeight="800"
                  textAnchor="middle"
                  fill={index < reached ? "#000000" : "#FFFFFF"}
                >
                  {index + 1}
                </SvgText>
              );
            })}
            <AnimatedCircle
              r={knob}
              fill="#FFFFFF"
              stroke="#000000"
              strokeWidth={4}
              animatedProps={dot}
            />
          </Svg>
          <Animated.View
            style={[s.medal, { top: radius * 0.02 }, medal]}
            pointerEvents="none"
          >
            <Icon name="check" size={30} color="#000000" />
          </Animated.View>
        </View>
      </GestureDetector>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.words}
        showsVerticalScrollIndicator={false}
        accessibilityLiveRegion="polite"
      >
        {reached > 0 ? <Text style={s.count}>{count}</Text> : null}
        <Text style={s.title}>{t(stage.title)}</Text>
        <Text style={step.dek}>{t(stage.body)}</Text>
        {reached === 0 ? (
          <Text style={s.hint}>{t("onboarding.lawHint")}</Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24, alignItems: "center" },
  headline: { fontSize: 32, lineHeight: 37 },
  ring: { marginTop: 24 },
  medal: {
    position: "absolute",
    alignSelf: "center",
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: P.spark,
    borderWidth: 4,
    borderColor: "#000000",
  },
  scroll: { alignSelf: "stretch", marginTop: 18 },
  words: { alignItems: "center", paddingBottom: 12 },
  count: { ...sf.bold, fontSize: 15, color: P.spark, marginBottom: 6 },
  title: {
    ...sf.heavy,
    fontSize: 26,
    lineHeight: 31,
    letterSpacing: -0.6,
    textAlign: "center",
    color: P.inkOnNight,
  },
  hint: {
    ...sf.bold,
    marginTop: 14,
    fontSize: 15,
    textAlign: "center",
    color: P.spark,
  },
});
