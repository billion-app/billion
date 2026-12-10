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
import { DigestPalette as P } from "~/styles";
import { trpc } from "~/utils/api";
import { D, DebateSymbol, enterRow, PressScale, SYMBOL } from "../debate/kit";
import { loadLocalPuzzle } from "./puzzle-days";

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
        <View style={s.top}>
          <Text style={s.kicker} maxFontSizeMultiplier={1.5} numberOfLines={2}>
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
        <View style={s.bottom}>
          <View style={s.squares} accessibilityElementsHidden>
            {squares.map((square, index) => (
              <View
                key={index}
                style={[
                  s.square,
                  square === "solved" && s.squareSolved,
                  square === "wrong" && s.squareWrong,
                ]}
              >
                {square === "wrong" ? (
                  <DebateSymbol
                    name={SYMBOL.cross}
                    size={10}
                    weight="bold"
                    color={P.card}
                  />
                ) : null}
              </View>
            ))}
          </View>
          <DebateSymbol
            name={SYMBOL.chevron}
            size={15}
            weight="semibold"
            color={D.muted}
          />
        </View>
      </PressScale>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingTop: 18 },
  card: {
    backgroundColor: P.card,
    borderRadius: 18,
    borderCurve: "continuous",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  kicker: { color: D.muted, fontSize: 13, fontWeight: "600", flexShrink: 1 },
  streak: { flexDirection: "row", alignItems: "center", gap: 4 },
  streakText: { color: D.text, fontSize: 13, fontWeight: "700" },
  title: { color: D.text, fontSize: 19, lineHeight: 25, fontWeight: "700" },
  bottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  squares: { flexDirection: "row", gap: 5 },
  square: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: D.button,
    alignItems: "center",
    justifyContent: "center",
  },
  squareSolved: { backgroundColor: D.accent },
  squareWrong: { backgroundColor: D.faint },
});
