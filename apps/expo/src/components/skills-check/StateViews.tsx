/** Waiting and failure states, shaped like what they stand in for. */
import { useEffect } from "react";
import { AccessibilityInfo, Text, View } from "react-native";

import type { ShownProblem } from "./problem";
import {
  D,
  DebateSymbol,
  haptic,
  SkeletonBlock,
  SYMBOL,
} from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { s } from "./parts";
import { PROBLEM_COPY } from "./problem";

const PROBLEM_SYMBOL: Record<
  ShownProblem,
  (typeof SYMBOL)[keyof typeof SYMBOL]
> = {
  offline: SYMBOL.offline,
  unreachable: SYMBOL.unreachable,
  grading_unavailable: SYMBOL.error,
  grading_limit: SYMBOL.error,
  retry_limit: SYMBOL.error,
  unknown: SYMBOL.error,
};

/** A question-shaped placeholder while a sitting starts or is scored. */
export function WaitingBody({ label }: { label: string }) {
  return (
    <View
      style={{ gap: 14 }}
      accessible
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
    >
      <SkeletonBlock width="35%" height={12} />
      <SkeletonBlock width="90%" height={20} />
      <SkeletonBlock width="60%" height={20} />
      <View style={{ gap: 8, marginTop: 6 }}>
        {[0, 1, 2].map((i) => (
          <SkeletonBlock key={i} width="100%" height={56} radius={14} />
        ))}
      </View>
      <Text style={[s.small, { marginTop: 4 }]}>{label}</Text>
    </View>
  );
}

export function ProblemBody({ problem }: { problem: ShownProblem }) {
  const { t } = useAppTranslation();
  const message = t(PROBLEM_COPY[problem]);
  useEffect(() => {
    haptic.error();
    AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
  return (
    <View style={{ gap: 14, paddingTop: 24, alignItems: "flex-start" }}>
      <DebateSymbol name={PROBLEM_SYMBOL[problem]} color={D.muted} size={28} />
      <Text style={s.lead} accessibilityRole="alert">
        {message}
      </Text>
    </View>
  );
}

/** Why an answer didn't save, docked above the button that sends it. */
export function ProblemBanner({ problem }: { problem: ShownProblem }) {
  const { t } = useAppTranslation();
  const message = t(PROBLEM_COPY[problem]);
  useEffect(() => {
    haptic.error();
    AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 10,
        alignItems: "flex-start",
        backgroundColor: D.card,
        borderRadius: 12,
        padding: 12,
      }}
      accessibilityRole="alert"
    >
      <DebateSymbol
        name={PROBLEM_SYMBOL[problem]}
        color={D.muted}
        size={17}
        style={{ marginTop: 1 }}
      />
      <Text style={[s.body, { flex: 1, fontSize: 15 }]}>{message}</Text>
    </View>
  );
}
