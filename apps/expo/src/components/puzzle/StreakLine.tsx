/**
 * The streak under a finished puzzle: the flame and count the home card
 * shows. After a solve the count starts one lower and rolls up once the marks
 * have filled in, so the day visibly adds to the streak.
 */
import { useEffect, useState } from "react";
import { PixelRatio, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import type { PuzzleStreak } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D, DebateSymbol, RollingCount } from "../debate/kit";

/** Stands where the number goes, so the phrase can be cut around it. */
const SLOT = "\u0001";

export function StreakLine({
  streak,
  solved,
  rollFrom,
  rollAfterMs,
}: {
  streak: PuzzleStreak | null;
  solved: boolean;
  /** When set, the count starts here and rolls to the real one. */
  rollFrom?: number;
  rollAfterMs: number;
}) {
  const { t } = useAppTranslation();
  const reduce = useReducedMotion();
  const current = streak?.current ?? 0;
  const [shown, setShown] = useState(rollFrom ?? current);
  useEffect(() => {
    if (shown === current) return;
    const id = setTimeout(() => setShown(current), reduce ? 0 : rollAfterMs);
    return () => clearTimeout(id);
  }, [shown, current, reduce, rollAfterMs]);

  if (!streak) return null;
  if (streak.current === 0) {
    const text =
      solved || streak.best === 0
        ? t("puzzle.streakStart")
        : t("puzzle.streakBest", { n: streak.best });
    return (
      <Text style={s.text} accessibilityLiveRegion="polite">
        {text}
      </Text>
    );
  }

  const [before = "", after = ""] = t("puzzle.streak", { n: SLOT }).split(SLOT);
  const best =
    streak.best > streak.current
      ? t("puzzle.streakBest", { n: streak.best })
      : null;
  return (
    <View
      style={s.row}
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={[t("puzzle.streak", { n: streak.current }), best]
        .filter(Boolean)
        .join(". ")}
    >
      <DebateSymbol name="flame.fill" size={20} color={D.accent} />
      <View style={s.count} accessibilityElementsHidden>
        {before ? <Text style={s.text}>{before}</Text> : null}
        <RollingCount value={shown} style={s.text} />
        {after ? <Text style={s.text}>{after}</Text> : null}
        {best ? <Text style={s.best}>{` · ${best}`}</Text> : null}
      </View>
    </View>
  );
}

/**
 * The count is a row of separate texts, so it can't wrap. This scales the
 * sizes so the system text size grows them by at most 1.5x, enough to read
 * and still fit "1-day streak" on one line.
 */
const CAP = Math.min(1, 1.5 / PixelRatio.getFontScale());

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  count: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  text: {
    color: D.text,
    fontSize: 17 * CAP,
    lineHeight: 22 * CAP,
    fontWeight: "700",
  },
  best: {
    color: D.muted,
    fontSize: 15 * CAP,
    lineHeight: 22 * CAP,
    fontWeight: "600",
  },
});
