/** Passing is the app's one celebration; `pass-timeline.ts` paces it. */
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  interpolateColor,
  Keyframe,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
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
  SYMBOL,
  VERB,
} from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Card, Kicker, s } from "./parts";
import {
  DONE_AT,
  DONE_MS,
  OPEN_AT,
  ROW_AT,
  SETTLE_MS,
  SQUEEZE_MS,
  SUCCESS_AT,
} from "./pass-timeline";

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

/** A heavy, slightly damped spring: the title lands with weight, not snap. */
const HEAVY = { mass: 1.6, stiffness: 110, damping: 23 } as const;
/** Critically damped, for the verb symbol settling once its lock opens. */
const SETTLE = {
  duration: SETTLE_MS,
  dampingRatio: 1,
  reduceMotion: ReduceMotion.Never,
} as const;

const titleIn = FadeInDown.withInitialValues({
  opacity: 0,
  transform: [{ translateY: 26 }],
})
  .delay(PASS_CLEAR_MS)
  .springify()
  .mass(HEAVY.mass)
  .stiffness(HEAVY.stiffness)
  .damping(HEAVY.damping)
  .reduceMotion(ReduceMotion.Never);
const subtitleIn = FadeInDown.withInitialValues({
  opacity: 0,
  transform: [{ translateY: 12 }],
})
  .delay(PASS_CLEAR_MS + 600)
  .duration(480)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.Never);
const settle = FadeIn.delay(PASS_CLEAR_MS)
  .duration(DURATION.enter)
  .reduceMotion(ReduceMotion.Never);
/** Skipping the celebration lands the end state in one quick fade. */
export const jump = FadeIn.duration(120).reduceMotion(ReduceMotion.Never);

/**
 * The pass's Done button. It shows quietly as the title lands, so a tap can
 * close the check without waiting (iOS ignores touches on a view that is
 * fully transparent), then lifts to full strength last, as the success lands.
 */
const QUIET = { opacity: 0.4, transform: [{ translateY: 8 }] };
const doneTotal = DONE_AT + DONE_MS;
const at = (ms: number) => Math.round((ms / doneTotal) * 100);
export const passFooterIn = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 8 }] },
  [at(240)]: { ...QUIET, easing: EASE_OUT },
  [at(DONE_AT)]: QUIET,
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: EASE_OUT },
})
  .delay(PASS_CLEAR_MS)
  .duration(doneTotal)
  .reduceMotion(ReduceMotion.Never);

function UnlockedRow({
  label,
  kind,
  arriveAt,
  openAt,
  reduce,
  skipped,
}: {
  label: string;
  kind: PostKind;
  arriveAt: number;
  openAt: number;
  reduce: boolean;
  skipped: boolean;
}) {
  const look = VERB[kind];
  const [opened, setOpened] = useState(reduce);
  const squeeze = useSharedValue(1);
  const open = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    // The lock gives a little first, so opening it takes a moment of effort.
    const press = setTimeout(
      () => {
        squeeze.value = withTiming(0.84, {
          duration: SQUEEZE_MS,
          easing: Easing.out(Easing.quad),
          reduceMotion: ReduceMotion.Never,
        });
      },
      PASS_CLEAR_MS + openAt - SQUEEZE_MS,
    );
    const release = setTimeout(() => {
      setOpened(true);
      haptic.tap();
      squeeze.value = withSpring(1, SETTLE);
      open.value = withSpring(1, SETTLE);
    }, PASS_CLEAR_MS + openAt);
    return () => {
      clearTimeout(press);
      clearTimeout(release);
    };
  }, [open, squeeze, openAt, reduce]);
  const lock = useAnimatedStyle(() => ({
    opacity: 1 - open.value,
    transform: [{ scale: squeeze.value * (1 - 0.35 * open.value) }],
  }));
  const verb = useAnimatedStyle(() => ({
    opacity: open.value,
    transform: [{ scale: 0.7 + 0.3 * open.value }],
  }));
  const ink = useAnimatedStyle(() => ({
    color: interpolateColor(
      Math.min(open.value, 1),
      [0, 1],
      [D.muted, look.color],
    ),
  }));
  const entering = skipped
    ? jump
    : reduce
      ? settle
      : FadeInDown.withInitialValues({
          opacity: 0,
          transform: [{ translateY: 14 }],
        })
          .delay(PASS_CLEAR_MS + arriveAt)
          .duration(460)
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

export function PassedBody({ skipped }: { skipped: boolean }) {
  const { t } = useAppTranslation();
  const reduceMotion = useReducedMotion();
  const reduce = reduceMotion || skipped;
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(
      t("skillsCheck.passed.announce"),
    );
  }, [t]);
  // Under reduce motion, or once skipped, everything arrives in one fade, so
  // the success lands with it; otherwise it closes the wave of unlocks.
  useEffect(() => {
    if (reduce) {
      haptic.success();
      return;
    }
    const timer = setTimeout(
      () => haptic.success(),
      PASS_CLEAR_MS + SUCCESS_AT,
    );
    return () => clearTimeout(timer);
  }, [reduce]);
  return (
    <View key={skipped ? "skipped" : "playing"} style={{ gap: 12 }}>
      <Animated.Text
        entering={skipped ? jump : reduce ? settle : titleIn}
        style={[s.h1, { fontSize: 36, lineHeight: 42, letterSpacing: -0.8 }]}
        accessibilityRole="header"
      >
        {t("skillsCheck.passed.title")}
      </Animated.Text>
      <Animated.Text
        entering={skipped ? jump : reduce ? settle : subtitleIn}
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
            arriveAt={ROW_AT[i] ?? 0}
            openAt={OPEN_AT[i] ?? 0}
            reduce={reduce}
            skipped={skipped}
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
  children,
}: {
  skill: Skill;
  skillsPassed: readonly Skill[];
  missed?: Missed;
  children?: ReactNode;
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
      {children}
    </View>
  );
}
