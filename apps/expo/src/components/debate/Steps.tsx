/**
 * An argument in steps: numbered circles joined by a line, each step's words,
 * a step that is another debate, and how many responses each has. A step that
 * was just answered rolls its count and shows its verb's dot when you return.
 */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useIsFocused, useRouter } from "expo-router";

import type { PostKind } from "@acme/validators";

import type { RouterOutputs } from "~/utils/api";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  D,
  DebateSymbol,
  fadeIn,
  PressScale,
  RollingCount,
  SYMBOL,
  useFlash,
  VERB,
} from "./kit";

type Step = RouterOutputs["debate"]["stepThread"]["step"];

export function StepNumber({
  label,
  size = 28,
}: {
  label: string;
  size?: number;
}) {
  return (
    <View
      style={[
        styles.number,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Text
        style={[styles.numberText, { fontSize: size * 0.46 }]}
        maxFontSizeMultiplier={1}
      >
        {label}
      </Text>
    </View>
  );
}

/**
 * "Its own debate · 18 arguments ›" and why it applies here. In a list of
 * steps the whole row is the one tap target, so the card there is a plain
 * line; on the step's own screen it opens that debate.
 */
export function LinkedDebate({
  debate,
  reason,
  opens = true,
}: {
  debate: NonNullable<Step["linkedDebate"]>;
  reason: string | null;
  opens?: boolean;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const label = t("debate.steps.linked", { count: debate.argumentCount });
  const line = (
    <>
      <DebateSymbol name={SYMBOL.linkedDebate} size={14} color={D.secondary} />
      <Text
        style={styles.linkText}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
      >
        {label}
      </Text>
    </>
  );
  return (
    <View>
      {opens ? (
        <PressScale
          onPress={() =>
            router.push({
              pathname: "/debate/[id]",
              params: { id: debate.id },
            })
          }
          style={[styles.linkCard, styles.linkCardOpens]}
          accessibilityRole="link"
          accessibilityLabel={`${label}. ${debate.question}`}
        >
          {line}
          <DebateSymbol name={SYMBOL.chevron} size={12} color={D.secondary} />
        </PressScale>
      ) : (
        <View style={styles.linkCard}>{line}</View>
      )}
      {reason ? (
        <Text style={styles.why}>{t("debate.steps.why", { reason })}</Text>
      ) : null}
    </View>
  );
}

/**
 * A value that holds still while the screen is covered and catches up a
 * moment after it shows again, so the change happens where it can be seen.
 */
function useSeenValue<T>(value: T): T {
  const focused = useIsFocused();
  const [seen, setSeen] = useState(value);
  useEffect(() => {
    if (!focused || seen === value) return;
    const id = setTimeout(() => setSeen(value), 280);
    return () => clearTimeout(id);
  }, [focused, value, seen]);
  return seen;
}

export function StepRow({
  step,
  last,
  activity,
}: {
  step: Step;
  last: boolean;
  /** The kind of the latest response this viewer posted on it. */
  activity: PostKind | undefined;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const count = useSeenValue(step.responseCount);
  const shownActivity = useSeenValue(activity);
  const flash = useFlash(count);
  const n = String(step.position + 1);
  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/debate/step/[stepId]",
          params: { stepId: step.id },
        })
      }
      style={({ pressed }) => [
        styles.step,
        pressed && { backgroundColor: D.card },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${t("debate.step.title", { n })}. ${step.text}. ${
        step.responseCount
          ? t("debate.responses", { count: step.responseCount })
          : t("debate.noResponses")
      }`}
    >
      <View style={styles.rail}>
        <StepNumber label={n} />
        {!last ? <View style={styles.line} /> : null}
      </View>
      <View style={styles.stepMain}>
        <Text style={styles.stepText}>{step.text}</Text>
        {step.linkedDebate ? (
          <LinkedDebate
            debate={step.linkedDebate}
            reason={step.reason}
            opens={false}
          />
        ) : null}
        <View style={styles.metaRow}>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.flash, flash]}
          />
          {shownActivity ? (
            <Animated.View
              entering={fadeIn}
              style={[
                styles.dot,
                { backgroundColor: VERB[shownActivity].color },
              ]}
            />
          ) : null}
          {count ? (
            <>
              <RollingCount value={count} style={styles.meta} />
              <Text style={styles.meta}>
                {" "}
                {t("debate.responsesWord", { count })}
              </Text>
            </>
          ) : (
            <Text style={styles.meta}>{t("debate.noResponses")}</Text>
          )}
          {step.waitingOnYou ? (
            <Text style={[styles.meta, styles.due]}>
              {" · "}
              {t("debate.waiting", { count: step.waitingOnYou })}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.chevron}>
        <DebateSymbol name={SYMBOL.chevron} size={14} color={D.faint} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  number: {
    borderWidth: 1.5,
    borderColor: "#48484A",
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: { color: D.muted, fontWeight: "600" },
  linkCard: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
  },
  linkCardOpens: {
    alignSelf: "stretch",
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#3A3A3C",
  },
  linkText: { flexShrink: 1, color: D.text, fontSize: 14 },
  why: { color: D.muted, fontSize: 14, lineHeight: 20, marginTop: 8 },
  step: { flexDirection: "row", paddingLeft: 20, paddingRight: 14 },
  rail: { width: 36, alignItems: "center", paddingTop: 14 },
  line: { flex: 1, width: 1.5, backgroundColor: "#3A3A3C", marginTop: 4 },
  stepMain: { flex: 1, paddingLeft: 12, paddingTop: 16, paddingBottom: 18 },
  stepText: { color: D.text, fontSize: 17, lineHeight: 23, fontWeight: "600" },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginTop: 6,
  },
  meta: { color: D.muted, fontSize: 13 },
  due: { color: D.owed },
  flash: { borderRadius: 4, margin: -2 },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  chevron: { width: 16, alignItems: "flex-end", justifyContent: "center" },
});
