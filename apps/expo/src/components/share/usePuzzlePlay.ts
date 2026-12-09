/**
 * Drives one day's puzzle: the shared state machine, the server check, and a
 * saved result so reopening the puzzle shows how the day ended rather than a
 * fresh board.
 */
import { useEffect, useReducer } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation } from "@tanstack/react-query";

import type { PuzzleEvent, PuzzlePlay } from "@acme/validators";
import {
  playPuzzle,
  PUZZLE_START,
  puzzleTry,
  restorePuzzlePlay,
} from "@acme/validators";

import { trpc } from "~/utils/api";
import { haptic } from "../debate/kit";

const storageKey = (date: string) => `billion.puzzle.${date}`;

type Action = PuzzleEvent | { type: "restore"; play: PuzzlePlay };
export type CheckEvent = Extract<PuzzleEvent, { type: "checked" | "failed" }>;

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

  useEffect(() => {
    let current = true;
    AsyncStorage.getItem(storageKey(date))
      .then((raw) => {
        const saved = raw ? restorePuzzlePlay(JSON.parse(raw)) : null;
        if (current && saved) dispatch({ type: "restore", play: saved });
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [date]);

  useEffect(() => {
    if (play.phase === "solved" || play.phase === "missed")
      void AsyncStorage.setItem(storageKey(date), JSON.stringify(play)).catch(
        () => undefined,
      );
  }, [date, play]);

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
      event = { type: "checked", ...result };
    } catch {
      event = { type: "failed" };
    }
    dispatch(event);
    if (event.type === "failed") haptic.error();
    else if (event.correct) haptic.success();
    else if (state.wrong.length + 1 < tries && event.answerId === undefined)
      haptic.warning();
    return event;
  };

  return { play, pick, submit };
}
