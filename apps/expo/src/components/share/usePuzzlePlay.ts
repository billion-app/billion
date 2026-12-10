/**
 * Drives one day's puzzle: the shared state machine, the server check, and the
 * place the day is remembered. A signed-in person's tries and streak live on
 * the server, so a second device or a replay can't buy another try. A
 * signed-out person's day is saved on the device.
 */
import { useEffect, useReducer, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation, useQuery } from "@tanstack/react-query";

import type {
  PuzzleDays,
  PuzzleEvent,
  PuzzlePlay,
  PuzzleStreak,
} from "@acme/validators";
import {
  playPuzzle,
  PUZZLE_START,
  puzzleOutcome,
  puzzlePlayFromServer,
  puzzleStreak,
  puzzleTry,
  restorePuzzlePlay,
} from "@acme/validators";

import { puzzleHaptic } from "~/components/puzzle/motion";
import {
  loadPuzzleDays,
  recordPuzzleDay,
} from "~/components/puzzle/puzzle-days";
import { queryClient, trpc } from "~/utils/api";
import { haptic } from "../debate/kit";

const storageKey = (date: string) => `billion.puzzle.${date}`;

type Action = PuzzleEvent | { type: "restore"; play: PuzzlePlay };
export type CheckEvent = Extract<PuzzleEvent, { type: "checked" | "failed" }>;

function parseSaved(raw: string | null): PuzzlePlay | null {
  try {
    return raw ? restorePuzzlePlay(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function usePuzzlePlay(
  date: string,
  tries: number,
  language: "en" | "es" | "zh",
) {
  const [play, dispatch] = useReducer(
    (state: PuzzlePlay, action: Action) =>
      action.type === "restore"
        ? action.play
        : playPuzzle(state, action, tries),
    PUZZLE_START,
  );
  const check = useMutation(trpc.puzzle.check.mutationOptions());
  const mine = useQuery({
    ...trpc.puzzle.mine.queryOptions({ language }),
    staleTime: 0,
  });
  const [days, setDays] = useState<PuzzleDays | null>(null);
  const [serverStreak, setServerStreak] = useState<PuzzleStreak | null>(null);
  const [localReady, setLocalReady] = useState(false);
  const restoredFromServer = useRef(false);

  // `mine` is null for a signed-out person, and an error (offline) falls back
  // to the device too, so only a pending query keeps the board waiting.
  const signedIn = mine.data != null;
  const settled = !mine.isPending;

  useEffect(() => {
    if (!mine.data || restoredFromServer.current) return;
    restoredFromServer.current = true;
    dispatch({ type: "restore", play: puzzlePlayFromServer(mine.data) });
  }, [mine.data]);

  useEffect(() => {
    if (!settled || signedIn) return;
    let current = true;
    void Promise.all([
      AsyncStorage.getItem(storageKey(date)).catch(() => null),
      loadPuzzleDays(),
    ]).then(([raw, saved]) => {
      if (!current) return;
      const restored = parseSaved(raw);
      if (restored) dispatch({ type: "restore", play: restored });
      setDays(saved);
      setLocalReady(true);
    });
    return () => {
      current = false;
    };
  }, [date, settled, signedIn]);

  useEffect(() => {
    if (signedIn || !localReady) return;
    const outcome = puzzleOutcome(play);
    if (!outcome) return;
    void AsyncStorage.setItem(storageKey(date), JSON.stringify(play)).catch(
      () => undefined,
    );
    void recordPuzzleDay(date, outcome.solved ? outcome.tries : 0).then(
      setDays,
    );
  }, [date, play, signedIn, localReady]);

  const pick = (choiceId: string) => {
    if (play.phase !== "choosing" || play.wrong.includes(choiceId)) return;
    haptic.tap();
    dispatch({ type: "pick", choiceId });
  };

  /** Resolves to the event the server's answer produced, for announcing it. */
  const submit = async (): Promise<CheckEvent | null> => {
    const state = play;
    if (check.isPending || state.phase !== "choosing" || state.picked === null)
      return null;
    dispatch({ type: "submit" });
    let event: CheckEvent;
    try {
      const result = await check.mutateAsync({
        date,
        choiceId: state.picked,
        try: puzzleTry(state),
        language,
      });
      const { streak: next, ...graded } = result;
      if (next) {
        setServerStreak(next);
        void queryClient.invalidateQueries(trpc.puzzle.mine.pathFilter());
      }
      event = { type: "checked", ...graded };
    } catch {
      event = { type: "failed" };
    }
    dispatch(event);
    if (event.type === "failed") haptic.error();
    else if (event.correct) puzzleHaptic.solve();
    else if (state.wrong.length + 1 < tries && event.answerId === undefined)
      haptic.warning();
    return event;
  };

  const streak: PuzzleStreak | null = mine.data
    ? (serverStreak ?? mine.data.streak)
    : days
      ? puzzleStreak(days, date)
      : null;

  return {
    play,
    pick,
    submit,
    streak,
    ready: settled && (signedIn || localReady),
  };
}
