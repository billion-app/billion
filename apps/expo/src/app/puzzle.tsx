/**
 * The daily missing-step puzzle: an argument with one step
 * gone, a few candidate steps, three tries. A wrong try only says it's wrong;
 * the third try reveals the answer calmly, with why it works. No account.
 * When the day is done, the result can be shared as a story card that never
 * shows the answer.
 */
import { useState } from "react";
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNetworkState } from "expo-network";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { PuzzlePlay, PuzzleStreak } from "@acme/validators";
import { outcomeSquares, puzzleOutcome, puzzleTry } from "@acme/validators";

import type { RouterOutputs } from "~/utils/api";
import {
  D,
  DebateSymbol,
  enterRow,
  fadeIn,
  PressScale,
  SkeletonBlock,
  SYMBOL,
  useFlash,
} from "~/components/debate/kit";
import { usePop, useShake } from "~/components/puzzle/motion";
import { openSharePuzzle } from "~/components/share/navigation";
import { usePuzzlePlay } from "~/components/share/usePuzzlePlay";
import { Option } from "~/components/skills-check/parts";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";

type Puzzle = RouterOutputs["puzzle"]["today"];

export default function PuzzleRoute() {
  const { t, language, formatDate } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const puzzle = useQuery(trpc.puzzle.today.queryOptions({ language }));
  const network = useNetworkState();
  const offline =
    network.isConnected === false || network.isInternetReachable === false;

  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      <View style={s.nav}>
        <PressScale
          style={s.back}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t("puzzle.back")}
          hitSlop={10}
        >
          <DebateSymbol name={SYMBOL.back} size={20} weight="semibold" />
        </PressScale>
        {puzzle.data ? (
          <Text style={s.date} maxFontSizeMultiplier={1.6}>
            {t("puzzle.number", { n: puzzle.data.number })}
            {" · "}
            {formatDate(puzzle.data.date, { month: "short", day: "numeric" })}
          </Text>
        ) : null}
      </View>
      {puzzle.isPending ? (
        offline ? (
          <Notice text={t("shareDebate.offline")} symbol={SYMBOL.offline} />
        ) : (
          <PuzzleSkeleton />
        )
      ) : puzzle.isError ? (
        <Notice
          text={offline ? t("shareDebate.offline") : t("puzzle.loadError")}
          symbol={offline ? SYMBOL.offline : SYMBOL.error}
          retry={() => void puzzle.refetch()}
        />
      ) : (
        <PuzzleBoard
          key={puzzle.data.date}
          puzzle={puzzle.data}
          bottomInset={insets.bottom}
          onShare={(outcome, streak) =>
            openSharePuzzle(router, puzzle.data.date, outcome, streak)
          }
        />
      )}
    </View>
  );
}

function PuzzleBoard({
  puzzle,
  bottomInset,
  onShare,
}: {
  puzzle: Puzzle;
  bottomInset: number;
  onShare: (
    outcome: NonNullable<ReturnType<typeof puzzleOutcome>>,
    streak: number,
  ) => void;
}) {
  const { t, language } = useAppTranslation();
  const reduce = useReducedMotion();
  const { play, pick, submit, streak, ready } = usePuzzlePlay(
    puzzle.date,
    puzzle.tries,
    language,
  );
  const [notice, setNotice] = useState<"wrong" | "checkError" | null>(null);
  // Counted by what just happened, not by the saved day coming back, so a
  // reopened puzzle doesn't replay its shake or pop.
  const [wrongTries, setWrongTries] = useState(0);
  const [solves, setSolves] = useState(0);
  const flash = useFlash(wrongTries, D.muted);
  const shake = useShake(wrongTries);
  const pop = usePop(solves);
  const outcome = puzzleOutcome(play);
  const optionText = (id: string | null) =>
    puzzle.options.find((o) => o.id === id)?.text ?? null;
  const slotText =
    play.phase === "solved" || play.phase === "missed"
      ? optionText(play.answerId)
      : optionText(play.picked);
  const canCheck = play.phase === "choosing" && play.picked !== null;

  const onCheck = async () => {
    setNotice(null);
    const event = await submit();
    if (!event) return;
    if (event.type === "failed") {
      setNotice("checkError");
      AccessibilityInfo.announceForAccessibility(t("puzzle.checkError"));
    } else if (event.correct) {
      setSolves((n) => n + 1);
      AccessibilityInfo.announceForAccessibility(
        t("puzzle.solved", { n: play.wrong.length + 1 }),
      );
    } else if (play.wrong.length + 1 >= puzzle.tries || event.answerId) {
      AccessibilityInfo.announceForAccessibility(t("puzzle.missed"));
    } else {
      setNotice("wrong");
      setWrongTries((n) => n + 1);
      AccessibilityInfo.announceForAccessibility(t("puzzle.wrong"));
    }
  };

  if (!ready) return <PuzzleSkeleton />;

  return (
    <ScrollView
      contentContainerStyle={[s.content, { paddingBottom: bottomInset + 32 }]}
    >
      <Text style={s.title} accessibilityRole="header">
        {t("puzzle.title")}
      </Text>
      <Text style={s.intro}>{t("puzzle.intro")}</Text>

      <View style={s.argument}>
        <StepRow badge="1" text={puzzle.given} />
        <View style={s.row}>
          <Badge label="2" color={D.accent} />
          <Animated.View style={[s.slot, outcome && s.slotFilled, shake, pop]}>
            <Animated.View
              style={[StyleSheet.absoluteFill, s.slotFlash, flash]}
              pointerEvents="none"
            />
            {slotText ? (
              <Animated.Text
                key={`${play.phase}:${slotText}`}
                entering={reduce ? undefined : fadeIn}
                style={[s.slotText, outcome && s.slotTextDone]}
              >
                {slotText}
              </Animated.Text>
            ) : (
              <Text
                style={s.slotMark}
                accessibilityLabel={t("puzzle.pickFirst")}
              >
                ?
              </Text>
            )}
          </Animated.View>
        </View>
        <StepRow badge={t("shareDebate.card.so")} text={puzzle.conclusion} />
      </View>

      {outcome ? (
        <Animated.View entering={enterRow} style={s.result}>
          <Squares squares={outcomeSquares(outcome, puzzle.tries)} />
          <Text style={s.resultTitle} accessibilityLiveRegion="polite">
            {outcome.solved
              ? t("puzzle.solved", { n: outcome.tries })
              : t("puzzle.missed")}
          </Text>
          {(play.phase === "solved" || play.phase === "missed") && play.why ? (
            <View style={s.why}>
              <Text style={s.whyLabel}>{t("puzzle.why")}</Text>
              <Text style={s.whyText}>{play.why}</Text>
            </View>
          ) : null}
          <StreakLine streak={streak} solved={outcome.solved} />
          {play.phase === "solved" || play.phase === "missed" ? (
            <Notes
              notes={play.notes}
              answerId={play.answerId}
              puzzle={puzzle}
            />
          ) : null}
          <PressScale
            style={s.primary}
            onPress={() => onShare(outcome, streak?.current ?? 0)}
            accessibilityRole="button"
            accessibilityLabel={t("puzzle.share")}
            accessibilityHint={t("puzzle.shareHint")}
            testID="puzzle-share"
          >
            <DebateSymbol
              name={SYMBOL.share}
              size={17}
              color={D.onAccent}
              weight="semibold"
            />
            <Text style={s.primaryText} maxFontSizeMultiplier={1.6}>
              {t("puzzle.share")}
            </Text>
          </PressScale>
          <Text style={s.tomorrow}>{t("puzzle.tomorrow")}</Text>
        </Animated.View>
      ) : (
        <>
          <View style={s.options}>
            {puzzle.options.map((option) => (
              <PuzzleOption
                key={option.id}
                text={option.text}
                play={play}
                id={option.id}
                onPick={pick}
              />
            ))}
          </View>
          <View style={s.tryRow}>
            <Squares
              squares={Array.from({ length: puzzle.tries }, (_, i) =>
                i < play.wrong.length ? "wrong" : "unused",
              )}
            />
            <Text style={s.tryText}>
              {t("puzzle.tryOf", { n: puzzleTry(play), tries: puzzle.tries })}
            </Text>
          </View>
          {notice ? (
            <Animated.Text
              key={`${notice}:${play.wrong.length}`}
              entering={fadeIn}
              style={s.notice}
            >
              {notice === "wrong" ? t("puzzle.wrong") : t("puzzle.checkError")}
            </Animated.Text>
          ) : null}
          <PressScale
            style={[s.primary, !canCheck && s.primaryDisabled]}
            onPress={() => void onCheck()}
            disabled={!canCheck}
            accessibilityRole="button"
            accessibilityLabel={
              play.phase === "checking"
                ? t("puzzle.checking")
                : t("puzzle.check")
            }
            accessibilityState={{
              disabled: !canCheck,
              busy: play.phase === "checking",
            }}
            testID="puzzle-check"
          >
            <Text style={s.primaryText} maxFontSizeMultiplier={1.6}>
              {play.phase === "checking"
                ? t("puzzle.checking")
                : !canCheck
                  ? t("puzzle.pickFirst")
                  : t("puzzle.check")}
            </Text>
          </PressScale>
        </>
      )}
    </ScrollView>
  );
}

/** The skills check's answer option, so a pick looks the same everywhere. */
function PuzzleOption({
  id,
  text,
  play,
  onPick,
}: {
  id: string;
  text: string;
  play: PuzzlePlay;
  onPick: (id: string) => void;
}) {
  const { t } = useAppTranslation();
  const ruledOut = play.wrong.includes(id);
  const picked =
    (play.phase === "choosing" || play.phase === "checking") &&
    play.picked === id;
  return (
    <Option
      text={text}
      look={ruledOut ? "wrong" : picked ? "selected" : "idle"}
      onPress={() => onPick(id)}
      disabled={ruledOut || play.phase !== "choosing"}
      accessibilityLabel={
        ruledOut ? t("puzzle.ruledOut", { text }) : t("puzzle.option", { text })
      }
    />
  );
}

function StreakLine({
  streak,
  solved,
}: {
  streak: PuzzleStreak | null;
  solved: boolean;
}) {
  const { t } = useAppTranslation();
  if (!streak) return null;
  const text =
    streak.current > 0
      ? streak.best > streak.current
        ? `${t("puzzle.streak", { n: streak.current })} · ${t("puzzle.streakBest", { n: streak.best })}`
        : t("puzzle.streak", { n: streak.current })
      : solved || streak.best === 0
        ? t("puzzle.streakStart")
        : t("puzzle.streakBest", { n: streak.best });
  return (
    <View style={s.streak}>
      {streak.current > 0 ? (
        <DebateSymbol name="flame.fill" size={17} color={D.accent} />
      ) : null}
      <Text style={s.streakText} accessibilityLiveRegion="polite">
        {text}
      </Text>
    </View>
  );
}

/** Why each step does or doesn't work, once the day is over. */
function Notes({
  notes,
  answerId,
  puzzle,
}: {
  notes: readonly { id: string; text: string }[];
  answerId: string | null;
  puzzle: Puzzle;
}) {
  const { t } = useAppTranslation();
  if (notes.length === 0) return null;
  return (
    <View style={s.why}>
      <Text style={s.whyLabel}>{t("puzzle.notes")}</Text>
      {notes.map((note) => {
        const text = puzzle.options.find((o) => o.id === note.id)?.text;
        return (
          <View key={note.id} style={s.note}>
            <DebateSymbol
              name={note.id === answerId ? SYMBOL.check : SYMBOL.cross}
              size={13}
              weight="bold"
              color={note.id === answerId ? D.accent : D.faint}
              style={s.noteMark}
            />
            <View style={s.noteBody}>
              <Text style={s.noteStep}>{text}</Text>
              <Text style={s.noteText}>{note.text}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Badge({ label, color = D.faint }: { label: string; color?: string }) {
  return (
    <View style={[s.badge, { borderColor: color }]} accessibilityElementsHidden>
      <Text
        style={[s.badgeText, { color }]}
        maxFontSizeMultiplier={1.6}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

function StepRow({ badge, text }: { badge: string; text: string }) {
  return (
    <View style={s.row}>
      <Badge label={badge} />
      <Text style={s.stepText}>{text}</Text>
    </View>
  );
}

function Squares({ squares }: { squares: ("solved" | "wrong" | "unused")[] }) {
  return (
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
              size={12}
              weight="bold"
              color={D.card}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

function PuzzleSkeleton() {
  return (
    <View style={s.content}>
      <SkeletonBlock width="70%" height={30} />
      <SkeletonBlock width="90%" height={16} style={s.gap} />
      {[0, 1, 2].map((i) => (
        <SkeletonBlock
          key={i}
          width="100%"
          height={52}
          radius={12}
          style={s.gap}
        />
      ))}
    </View>
  );
}

function Notice({
  text,
  symbol,
  retry,
}: {
  text: string;
  symbol: (typeof SYMBOL)[keyof typeof SYMBOL];
  retry?: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    <View style={s.noticeBox} accessibilityLiveRegion="polite">
      <DebateSymbol name={symbol} size={26} color={D.muted} />
      <Text style={s.noticeText}>{text}</Text>
      {retry ? (
        <PressScale
          style={s.retry}
          onPress={retry}
          accessibilityRole="button"
          accessibilityLabel={t("shareDebate.retry")}
        >
          <Text style={s.retryText}>{t("shareDebate.retry")}</Text>
        </PressScale>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  nav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    height: 48,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  date: { color: D.muted, fontSize: 15, marginRight: 8 },
  content: { paddingHorizontal: 20, paddingTop: 4 },
  title: {
    color: D.text,
    fontSize: 30,
    lineHeight: 35,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  intro: { color: D.muted, fontSize: 16, lineHeight: 22, marginTop: 8 },
  argument: { marginTop: 18 },
  row: {
    flexDirection: "row",
    gap: 14,
    paddingVertical: 9,
    alignItems: "flex-start",
  },
  badge: {
    minWidth: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: { fontSize: 13, fontWeight: "700" },
  stepText: {
    flex: 1,
    color: D.text,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600",
  },
  slot: {
    flex: 1,
    minHeight: 46,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: D.accent,
    borderRadius: 12,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  slotFilled: {
    borderStyle: "solid",
    backgroundColor: "rgba(255,214,10,0.08)",
  },
  slotMark: {
    color: D.accent,
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  slotText: {
    color: D.accent,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "600",
  },
  slotTextDone: { color: D.text },
  slotFlash: { borderRadius: 10 },
  options: { marginTop: 22 },
  tryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 20,
  },
  tryText: { color: D.muted, fontSize: 14 },
  squares: { flexDirection: "row", gap: 6 },
  square: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: D.button,
    alignItems: "center",
    justifyContent: "center",
  },
  squareSolved: { backgroundColor: D.accent },
  squareWrong: { backgroundColor: D.faint },
  notice: { color: D.muted, fontSize: 15, lineHeight: 21, marginTop: 14 },
  primary: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.text,
    borderRadius: 999,
    paddingVertical: 15,
    marginTop: 22,
  },
  primaryDisabled: { opacity: 0.4 },
  primaryText: { color: D.onAccent, fontSize: 17, fontWeight: "600" },
  result: { marginTop: 22 },
  resultTitle: {
    color: D.text,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
    marginTop: 12,
  },
  why: {
    marginTop: 14,
    backgroundColor: D.card,
    borderRadius: 14,
    padding: 14,
  },
  whyLabel: {
    color: D.muted,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 4,
  },
  whyText: { color: D.text, fontSize: 16, lineHeight: 22 },
  tomorrow: {
    color: D.faint,
    fontSize: 13,
    textAlign: "center",
    marginTop: 14,
  },
  streak: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
  },
  streakText: { color: D.text, fontSize: 16, fontWeight: "600" },
  note: { flexDirection: "row", gap: 10, marginTop: 12 },
  noteMark: { marginTop: 4 },
  noteBody: { flex: 1 },
  noteStep: { color: D.text, fontSize: 15, lineHeight: 21, fontWeight: "600" },
  noteText: { color: D.secondary, fontSize: 15, lineHeight: 21, marginTop: 2 },
  gap: { marginTop: 14 },
  noticeBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    paddingHorizontal: 32,
  },
  noticeText: {
    color: D.text,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
  },
  retry: {
    backgroundColor: D.button,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryText: { color: D.text, fontSize: 15, fontWeight: "600" },
});
