/**
 * The arguments the reader has touched, newest first, and what they did, for
 * the Trillion sidebar. Kept on this phone only and cleared on sign-out; the
 * words themselves are always fetched fresh, so a removed post stays removed.
 */
import { useCallback, useSyncExternalStore } from "react";
import { useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { MyArgument, Touch } from "~/utils/my-arguments";
import { touched } from "~/utils/my-arguments";
import { recordSignal } from "./useFeedSignals";

const KEY = "billion.my-arguments.v1";
let entries: readonly MyArgument[] = [];
let loading: Promise<void> | null = null;
/** The debate on screen, so a thumb pressed there counts towards it. */
let onScreen: string | null = null;
const listeners = new Set<() => void>();

const publish = (next: readonly MyArgument[]) => {
  entries = next;
  listeners.forEach((listener) => listener());
};

const load = () =>
  (loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => {
      const stored: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(stored)) publish(stored as MyArgument[]);
    })
    .catch(() => undefined));

const save = () =>
  AsyncStorage.setItem(KEY, JSON.stringify(entries)).catch(() => undefined);

/** The ranking learns that the reader acted, never which side they took. */
const SIGNAL = {
  opened: "read",
  agreed: "react",
  disagreed: "react",
  replied: "reply",
  posted: "write",
  flipped: "flip",
} as const;

export function touchArgument(
  postId: string,
  how: Touch,
  debateId: string | null = onScreen,
) {
  if (debateId)
    recordSignal({
      kind: SIGNAL[how],
      key: `debate:${debateId}`,
      subject: "",
    });
  void load().then(() => {
    publish(touched(entries, { postId, how, at: Date.now() }));
    return save();
  });
}

export async function forgetMyArguments() {
  await load();
  publish([]);
  await save();
}

/** Counts the time a debate or one of its threads is on screen. */
export function useDebateVisit(debateId: string | undefined) {
  useFocusEffect(
    useCallback(() => {
      if (!debateId) return;
      onScreen = debateId;
      const since = Date.now();
      return () => {
        if (onScreen === debateId) onScreen = null;
        recordSignal({
          kind: "stay",
          key: `debate:${debateId}`,
          subject: "",
          ms: Date.now() - since,
        });
      };
    }, [debateId]),
  );
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  void load();
  return () => {
    listeners.delete(listener);
  };
};

export const useMyArguments = () =>
  useSyncExternalStore(subscribe, () => entries);
