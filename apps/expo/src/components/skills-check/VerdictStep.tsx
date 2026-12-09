/**
 * The verdict. Passing is the one celebration in the app: the title rises,
 * each unlocked verb arrives on an uneven beat, then each lock opens with a
 * light tick and turns into the verb's own symbol, and one success haptic
 * closes it. Not passing yet names one skill to practise and
 * explains the question that was missed.
 */
import { useEffect, useRef, useState } from "react";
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
  withSequence,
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

/**
 * How long the screen the pass replaces takes to fade out. Everything on the
 * pass waits for it, so the two never show at once.
 */
export const PASS_CLEAR_MS = 140;
/** Rows arrive on uneven gaps (55, 65, 50 ms) so they read as arriving. */
const ROW_DELAYS = [160, 215, 280, 330].map((ms) => ms + PASS_CLEAR_MS);
/**
 * Once every row has landed, the locks open one after another, each gap a
 * little shorter, so the wave speeds up into the success haptic.
 */
const UNLOCK_AT = [470, 580, 675, 755].map((ms) => ms + PASS_CLEAR_MS);
/** How long an open lock shows before it turns into the verb's symbol. */
const OPEN_HOLD = 130;
/** When the last symbol has settled: the one success haptic. */
const DONE_AT = (UNLOCK_AT[3] ?? 0) + OPEN_HOLD + 260;

const rise = FadeInDown.withInitialValues({
  opacity: 0,
  transform: [{ translateY: 18 }],
})
  .delay(PASS_CLEAR_MS)
  .duration(380)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.Never);
const settle = FadeIn.delay(PASS_CLEAR_MS)
  .duration(DURATION.enter)
  .reduceMotion(ReduceMotion.Never);

function UnlockedRow({
  label,
  kind,
  delay,
  unlockAt,
  reduce,
}: {
  label: string;
  kind: PostKind;
  delay: number;
  unlockAt: number;
  reduce: boolean;
}) {
  const look = VERB[kind];
  const [opened, setOpened] = useState(reduce);
  const pop = useSharedValue(1);
  const open = useSharedValue(0);
  useEffect(() => {
    if (reduce) {
      open.value = withTiming(1, {
        duration: DURATION.enter,
        reduceMotion: ReduceMotion.Never,
      });
      return;
    }
    const timer = setTimeout(() => {
      setOpened(true);
      haptic.tap();
      pop.value = withSequence(
        withTiming(1.18, { duration: 90, easing: EASE_OUT }),
        withTiming(1, { duration: 140, easing: EASE_OUT }),
      );
      open.value = withDelay(OPEN_HOLD, withSpring(1, SPRING_BOUNCE));
    }, unlockAt);
    return () => clearTimeout(timer);
  }, [open, pop, unlockAt, reduce]);
  const lock = useAnimatedStyle(() => ({
    opacity: 1 - open.value,
    transform: [{ scale: pop.value * (reduce ? 1 : 1 - 0.4 * open.value) }],
  }));
  const verb = useAnimatedStyle(() => ({
    opacity: open.value,
    transform: [{ scale: reduce ? 1 : 0.6 + 0.4 * open.value }],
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
      style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
      accessible
      accessibilityLabel={label}
    >
      <View style={{ width: 26, height: 26, alignItems: "center" }}>
        <Animated.View style={[{ position: "absolute", top: 2 }, lock]}>
          <DebateSymbol
            name={opened ? SYMBOL.unlocked : SYMBOL.lock}
            color={D.muted}
            size={21}
          />
        </Animated.View>
        <Animated.View style={[{ position: "absolute", top: 1 }, verb]}>
          <DebateSymbol name={look.symbol} color={look.color} size={24} />
        </Animated.View>
      </View>
      <Animated.Text
        style={[{ fontSize: 21, fontWeight: "600", flexShrink: 1 }, ink]}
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
    AccessibilityInfo.announceForAccessibility(
      t("skillsCheck.passed.announce"),
    );
    // Under reduce motion everything arrives at once, so the success lands
    // with it; otherwise it closes the wave of unlocks.
    if (reduce) {
      haptic.success();
      return;
    }
    const timer = setTimeout(() => haptic.success(), DONE_AT);
    return () => clearTimeout(timer);
  }, [t, reduce]);
  return (
    <View style={{ gap: 12 }}>
      <Animated.Text
        entering={reduce ? settle : rise}
        style={[s.h1, { fontSize: 36, lineHeight: 42, letterSpacing: -0.8 }]}
        accessibilityRole="header"
      >
        {t("skillsCheck.passed.title")}
      </Animated.Text>
      <Animated.Text
        entering={reduce ? settle : rise.delay(PASS_CLEAR_MS + 70)}
        style={[s.muted, { fontSize: 17 }]}
      >
        {t("skillsCheck.passed.unlocked")}
      </Animated.Text>
      <View style={{ gap: 18, marginTop: 10 }}>
        {UNLOCKED.map(({ verb, kind }, i) => (
          <UnlockedRow
            key={verb}
            label={t(`skillsCheck.verb.${verb}`)}
            kind={kind}
            delay={ROW_DELAYS[i] ?? 0}
            unlockAt={UNLOCK_AT[i] ?? 0}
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
            <Text style={s.secondary}>{missed.context}</Text>
          ) : null}
          <Text style={s.secondary}>{missed.prompt}</Text>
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
          <Text style={[s.secondary, { fontSize: 15, lineHeight: 21 }]}>
            {missed.why}
          </Text>
        </Card>
      ) : null}
      <Text style={s.secondary}>{t("skillsCheck.notYet.kept")}</Text>
    </View>
  );
}
