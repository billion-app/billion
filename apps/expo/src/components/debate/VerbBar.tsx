/**
 * The pinned verb bar: "Respond to the opponents' argument" over four plain
 * buttons, each marked by its verb's dot. "Respond" on a reply points it at
 * that reply; the label cross-fades and the bar never changes shape.
 */
import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ResponseVerb } from "@acme/validators";
import {
  ASK_PROOF_DAILY_CAP,
  GATED_KINDS,
  RESPONSE_VERBS,
} from "@acme/validators";

import type { AppStringKey } from "~/i18n/app-strings";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  D,
  DebateSymbol,
  DURATION,
  EASE_OUT,
  PressScale,
  SYMBOL,
  VERB,
} from "./kit";
import { VERB_NAME } from "./Post";

/** iOS's largest standard size is 1.35; anything above is an accessibility size. */
const COMPACT_FROM = 1.35;

const VERB_SHORT: Record<ResponseVerb, AppStringKey> = {
  challenge: "debate.verb.challenge.short",
  back_up: "debate.verb.back_up.short",
  ask_proof: "debate.verb.ask_proof.short",
  condition: "debate.verb.condition.short",
};

const crossIn = FadeIn.duration(DURATION.small)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.Never);
const crossOut = FadeOut.duration(DURATION.small).reduceMotion(
  ReduceMotion.Never,
);

export interface BarTarget {
  /** Changes whenever the target does; drives the cross-fade. */
  key: string;
  /** The bold part: "the opponents' argument", "Devon K.'s reply", "step 3". */
  name: string;
  mini: ReactNode;
  /** Pointing somewhere other than the screen's own post. */
  retargeted: boolean;
}

export function VerbBar({
  target,
  onClear,
  onVerb,
  locked,
  askProofLeft,
}: {
  target: BarTarget;
  onClear: () => void;
  onVerb: (verb: ResponseVerb) => void;
  /** Signed in but not past the skills check: gated verbs show a lock. */
  locked: boolean;
  askProofLeft: number | null;
}) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  // At accessibility text sizes the full bar would take a third of the
  // screen; four icon-over-label buttons in one row keep it near a fifth.
  const compact = fontScale > COMPACT_FROM;
  // Read outside the worklet: `target` holds a React element, which a worklet
  // can't copy.
  const retargeted = target.retargeted;
  const clear = useAnimatedStyle(() => ({
    opacity: withTiming(retargeted ? 1 : 0, {
      duration: DURATION.small,
    }),
  }));
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.labelRow}>
        <View style={styles.labelSlot}>
          <Animated.View
            key={target.key}
            entering={crossIn}
            exiting={crossOut}
            style={styles.label}
          >
            {target.mini}
            <Text
              style={styles.labelText}
              numberOfLines={1}
              maxFontSizeMultiplier={compact ? 1.3 : 1.6}
            >
              {t("debate.bar.respondTo")}{" "}
              <Text style={styles.labelName}>{target.name}</Text>
            </Text>
          </Animated.View>
        </View>
        <Animated.View
          style={clear}
          pointerEvents={target.retargeted ? "auto" : "none"}
        >
          <Pressable
            onPress={onClear}
            style={styles.clear}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("debate.bar.clear")}
            accessibilityElementsHidden={!target.retargeted}
            importantForAccessibility={
              target.retargeted ? "auto" : "no-hide-descendants"
            }
          >
            <DebateSymbol
              name={SYMBOL.close}
              size={12}
              color={D.muted}
              weight="semibold"
            />
          </Pressable>
        </Animated.View>
      </View>
      <View style={styles.grid}>
        {RESPONSE_VERBS.map((verb) => {
          const gated = locked && GATED_KINDS.has(verb);
          const left = verb === "ask_proof" ? askProofLeft : null;
          const label = t(VERB_NAME[verb]);
          const hint = gated
            ? t("debate.bar.locked")
            : left !== null
              ? t("debate.bar.askLeft", { left, cap: ASK_PROOF_DAILY_CAP })
              : undefined;
          if (compact)
            return (
              <PressScale
                key={verb}
                onPress={() => onVerb(verb)}
                style={[styles.verbCompact, left === 0 && styles.spent]}
                accessibilityRole="button"
                accessibilityLabel={t("debate.a11y.verbOn", {
                  verb: label,
                  target: target.name,
                })}
                accessibilityHint={hint}
              >
                <View style={styles.compactIcon}>
                  <DebateSymbol
                    name={VERB[verb].symbol}
                    size={20}
                    color={VERB[verb].color}
                  />
                  {gated ? (
                    <DebateSymbol
                      name={SYMBOL.lock}
                      size={10}
                      color={D.muted}
                      style={styles.compactLock}
                    />
                  ) : null}
                </View>
                <Text
                  style={styles.compactText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  maxFontSizeMultiplier={1.4}
                >
                  {t(VERB_SHORT[verb])}
                </Text>
              </PressScale>
            );
          return (
            <PressScale
              key={verb}
              onPress={() => onVerb(verb)}
              style={[styles.verb, left === 0 && styles.spent]}
              accessibilityRole="button"
              accessibilityLabel={t("debate.a11y.verbOn", {
                verb: label,
                target: target.name,
              })}
              accessibilityHint={hint}
            >
              <View
                style={[styles.dot, { backgroundColor: VERB[verb].color }]}
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={styles.verbText}
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.6}
                >
                  {label}
                </Text>
                {left !== null ? (
                  <Text
                    style={styles.left}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.4}
                  >
                    {t("debate.bar.askLeft", {
                      left,
                      cap: ASK_PROOF_DAILY_CAP,
                    })}
                  </Text>
                ) : null}
              </View>
              {gated ? (
                <DebateSymbol name={SYMBOL.lock} size={12} color={D.muted} />
              ) : null}
            </PressScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingTop: 10,
    paddingHorizontal: 20,
    backgroundColor: D.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.hair,
  },
  labelRow: {
    height: 32,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  labelSlot: { flex: 1, height: 32, justifyContent: "center" },
  label: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  labelText: { flex: 1, color: D.muted, fontSize: 15 },
  labelName: { color: D.text, fontWeight: "600" },
  clear: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: D.button,
    alignItems: "center",
    justifyContent: "center",
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  verb: {
    flexBasis: "47%",
    flexGrow: 1,
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: D.button,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  verbCompact: {
    flexBasis: 0,
    flexGrow: 1,
    minHeight: 52,
    borderRadius: 12,
    paddingHorizontal: 4,
    paddingVertical: 6,
    backgroundColor: D.button,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  compactIcon: { width: 24, height: 22, alignItems: "center" },
  compactLock: { position: "absolute", right: -6, top: -2 },
  compactText: { color: D.text, fontSize: 12, fontWeight: "600" },
  spent: { opacity: 0.45 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  verbText: { color: D.text, fontSize: 15, fontWeight: "600" },
  left: { color: D.muted, fontSize: 11, marginTop: 1 },
});

export const miniStyles = StyleSheet.create({
  doc: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: D.button,
    alignItems: "center",
    justifyContent: "center",
  },
});
