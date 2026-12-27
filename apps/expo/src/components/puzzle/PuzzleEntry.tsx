/**
 * The daily puzzle's front door on the home feed: today's number, whether it
 * is solved, and the streak. One tap opens the puzzle.
 */
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { PuzzleDays, PuzzlePlay } from "@acme/validators";
import { outcomeSquares, puzzleOutcome, puzzleStreak } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { D, DebateSymbol, enterRow, PressScale, SYMBOL } from "../debate/kit";
import { loadLocalPuzzle } from "./puzzle-days";
import { TryMarks } from "./TryMarks";

interface Local {
  play: PuzzlePlay | null;
  days: PuzzleDays;
}

export function PuzzleEntry() {
  const { t, language } = useAppTranslation();
  const router = useRouter();
  const today = useQuery(trpc.puzzle.today.queryOptions({ language }));
  const mine = useQuery({
    ...trpc.puzzle.mine.queryOptions({ language }),
    staleTime: 0,
  });
  const [local, setLocal] = useState<Local | null>(null);
  const date = today.data?.date;
  const refetchMine = mine.refetch;

  // Coming back from the puzzle should show the day as it now stands.
  useFocusEffect(
    useCallback(() => {
      if (!date) return;
      void refetchMine();
      void loadLocalPuzzle(date).then(setLocal);
    }, [date, refetchMine]),
  );

  if (!today.data || mine.isPending) return null;
  const { number, tries } = today.data;

  let outcome: ReturnType<typeof puzzleOutcome> = null;
  let spent = 0;
  let streak = { current: 0, best: 0 };
  if (mine.data) {
    spent = mine.data.wrong.length;
    outcome = mine.data.result
      ? mine.data.result.correct
        ? { solved: true, tries: spent + 1 }
        : { solved: false }
      : null;
    streak = mine.data.streak;
  } else if (local) {
    outcome = local.play ? puzzleOutcome(local.play) : null;
    spent = local.play?.wrong.length ?? 0;
    streak = puzzleStreak(local.days, today.data.date);
  }

  const squares = outcome
    ? outcomeSquares(outcome, tries)
    : Array.from({ length: tries }, (_, i) =>
        i < spent ? ("wrong" as const) : ("unused" as const),
      );
  const status = !outcome
    ? t("puzzle.entry.open")
    : outcome.solved
      ? t("puzzle.entry.solved", { n: outcome.tries })
      : t("puzzle.entry.missed");
  const streakText =
    streak.current > 0 ? t("puzzle.streak", { n: streak.current }) : null;

  return (
    <Animated.View entering={enterRow} style={s.wrap}>
      <PressScale
        style={s.card}
        onPress={() => router.push("/puzzle")}
        accessibilityRole="button"
        accessibilityLabel={[
          t("puzzle.entry.title"),
          t("puzzle.number", { n: number }),
          status,
          streakText,
        ]
          .filter(Boolean)
          .join(". ")}
        accessibilityHint={t("puzzle.entry.hint")}
        testID="puzzle-entry"
      >
        <View style={s.words}>
          <View style={s.top}>
            <Text
              style={s.kicker}
              maxFontSizeMultiplier={1.5}
              numberOfLines={2}
            >
              {t("puzzle.entry.title")} · {t("puzzle.number", { n: number })}
            </Text>
            {streakText ? (
              <View style={s.streak}>
                <DebateSymbol name="flame.fill" size={14} color={D.accent} />
                <Text style={s.streakText} maxFontSizeMultiplier={1.5}>
                  {streakText}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={s.title} maxFontSizeMultiplier={1.5}>
            {status}
          </Text>
          <TryMarks marks={squares} size={18} />
        </View>
        {outcome ? (
          <DebateSymbol
            name={SYMBOL.chevron}
            size={15}
            weight="semibold"
            color={D.muted}
          />
        ) : (
          <View style={s.play} accessibilityElementsHidden>
            <Text style={s.playText} maxFontSizeMultiplier={1.5}>
              {t("puzzle.play")}
            </Text>
          </View>
        )}
      </PressScale>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingTop: 26 },
  // A break between stories: ruled off above and below, not boxed.
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: D.line,
  },
  words: { flex: 1, gap: 8 },
  top: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  kicker: { color: D.muted, fontSize: 13, fontWeight: "600", flexShrink: 1 },
  streak: { flexDirection: "row", alignItems: "center", gap: 4 },
  streakText: { color: D.text, fontSize: 13, fontWeight: "700" },
  title: { color: D.text, fontSize: 22, lineHeight: 27, fontWeight: "800" },
  play: {
    backgroundColor: D.accent,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  playText: { color: D.onAccent, fontSize: 16, fontWeight: "700" },
});
