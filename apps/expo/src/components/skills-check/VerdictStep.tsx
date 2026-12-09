/**
 * The verdict. Passing is the one celebration in the app: the title rises,
 * each unlocked verb arrives on an uneven beat and its lock turns into the
 * verb's own symbol. Not passing yet names one skill to practise and
 * explains the question that was missed.
 */
import { useEffect, useRef } from "react";
import { AccessibilityInfo, Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import type { PostKind, Skill } from "@acme/validators";
import { SKILLS } from "@acme/validators";

import type { Missed } from "./flow";
import type { LockedVerb } from "./navigation";
import {
  D,
  DebateSymbol,
  DURATION,
  EASE_OUT,
  haptic,
  SPRING_BOUNCE,
  SYMBOL,
  VERB,
} from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Card, Kicker, s } from "./parts";

const UNLOCKED: readonly { verb: LockedVerb; kind: PostKind }[] = [
  { verb: "challenge", kind: "challenge" },
  { verb: "back_up", kind: "back_up" },
  { verb: "condition", kind: "condition" },
  { verb: "argument", kind: "argument" },
];

/** Uneven gaps (55, 65, 50 ms) read as arriving, not as a metronome. */
const ROW_DELAYS = [160, 215, 280, 330] as const;
const MORPH_AFTER = 140;

const rise = FadeInDown.withInitialValues({
  opacity: 0,
  transform: [{ translateY: 14 }],
})
  .duration(340)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.Never);
const settle = FadeIn.duration(DURATION.enter).reduceMotion(ReduceMotion.Never);

function UnlockedRow({
  label,
  kind,
  delay,
  reduce,
}: {
  label: string;
  kind: PostKind;
  delay: number;
  reduce: boolean;
}) {
  const look = VERB[kind];
  const open = useSharedValue(0);
  useEffect(() => {
    open.value = reduce
      ? withTiming(1, {
          duration: DURATION.enter,
          reduceMotion: ReduceMotion.Never,
        })
      : withDelay(delay + MORPH_AFTER, withSpring(1, SPRING_BOUNCE));
  }, [open, delay, reduce]);
  const lock = useAnimatedStyle(() => ({
    opacity: 1 - open.value,
    transform: [{ scale: reduce ? 1 : 1 - 0.5 * open.value }],
  }));
  const verb = useAnimatedStyle(() => ({
    opacity: open.value,
    transform: [{ scale: reduce ? 1 : 0.5 + 0.5 * open.value }],
  }));
  const ink = useAnimatedStyle(() => ({
    color: interpolateColor(
      Math.min(open.value, 1),
      [0, 1],
      [D.muted, look.color],
    ),
  }));
  const entering = reduce
    ? settle
    : FadeInDown.withInitialValues({
        opacity: 0,
        transform: [{ translateY: 10 }],
      })
        .delay(delay)
        .duration(DURATION.screen)
        .easing(EASE_OUT)
        .reduceMotion(ReduceMotion.Never);
  return (
    <Animated.View
      entering={entering}
      style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
      accessible
      accessibilityLabel={label}
    >
      <View style={{ width: 24, height: 24 }}>
        <Animated.View style={[{ position: "absolute" }, lock]}>
          <DebateSymbol name={SYMBOL.lock} color={D.muted} size={20} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute" }, verb]}>
          <DebateSymbol name={look.symbol} color={look.color} size={22} />
        </Animated.View>
      </View>
      <Animated.Text
        style={[{ fontSize: 19, fontWeight: "600", flexShrink: 1 }, ink]}
      >
        {label}
      </Animated.Text>
    </Animated.View>
  );
}

export function PassedBody() {
  const { t } = useAppTranslation();
  const reduce = useReducedMotion();
  const celebrated = useRef(false);
  useEffect(() => {
    if (celebrated.current) return;
    celebrated.current = true;
    haptic.success();
    AccessibilityInfo.announceForAccessibility(
      t("skillsCheck.passed.announce"),
    );
  }, [t]);
  return (
    <View style={{ gap: 10, paddingTop: 8 }}>
      <Animated.Text
        entering={reduce ? settle : rise}
        style={s.h1}
        accessibilityRole="header"
      >
        {t("skillsCheck.passed.title")}
      </Animated.Text>
      <Animated.Text
        entering={reduce ? settle : rise.delay(60)}
        style={[s.muted, { fontSize: 16 }]}
      >
        {t("skillsCheck.passed.unlocked")}
      </Animated.Text>
      <View style={{ gap: 14, marginTop: 6 }}>
        {UNLOCKED.map(({ verb, kind }, i) => (
          <UnlockedRow
            key={verb}
            label={t(`skillsCheck.verb.${verb}`)}
            kind={kind}
            delay={ROW_DELAYS[i] ?? 0}
            reduce={reduce}
          />
        ))}
      </View>
    </View>
  );
}

export function NotYetBody({
  skill,
  skillsPassed,
  missed,
}: {
  skill: Skill;
  skillsPassed: readonly Skill[];
  missed?: Missed;
}) {
  const { t } = useAppTranslation();
  const left = SKILLS.length - skillsPassed.length;
  const done = t("skillsCheck.notYet.done", { count: skillsPassed.length });
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(
      t("skillsCheck.notYet.announce", { count: skillsPassed.length }),
    );
  }, [t, skillsPassed.length]);
  return (
    <View style={{ gap: 18, paddingTop: 8 }}>
      <View style={{ gap: 4 }}>
        <Kicker>{done}</Kicker>
        <Text style={s.h1} accessibilityRole="header">
          {t(
            left <= 1
              ? "skillsCheck.notYet.oneMore"
              : "skillsCheck.notYet.next",
            { skill: t(`skillsCheck.skill.${skill}`) },
          )}
        </Text>
      </View>
      {missed ? (
        <Card style={{ gap: 8 }}>
          {missed.context ? (
            <Text style={s.small}>{missed.context}</Text>
          ) : null}
          <Text style={s.small}>{missed.prompt}</Text>
          {missed.type === "choice" ? (
            <Text style={s.body}>
              {t("skillsCheck.notYet.youPicked", {
                answer: missed.yourAnswer,
              })}
            </Text>
          ) : (
            <View style={{ gap: 2 }}>
              <Kicker>{t("skillsCheck.notYet.yourAnswer")}</Kicker>
              <Text style={[s.body, { fontWeight: "600" }]}>
                {missed.yourAnswer}
              </Text>
            </View>
          )}
          <View style={{ gap: 2 }}>
            <Kicker>{t("skillsCheck.notYet.better")}</Kicker>
            <Text style={s.body}>{missed.rightAnswer}</Text>
          </View>
          <Text style={[s.muted, { fontSize: 15 }]}>{missed.why}</Text>
        </Card>
      ) : null}
      <Text style={s.small}>{t("skillsCheck.notYet.kept")}</Text>
    </View>
  );
}
