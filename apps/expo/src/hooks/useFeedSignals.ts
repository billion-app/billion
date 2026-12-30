/**
 * What the reader has done in the debate feed, kept on this phone only. Nothing
 * here is sent anywhere.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { Signal } from "~/utils/feed-rank";

const KEY = "billion.feed-signals.v1";
const KEEP = 500;
let signals: Signal[] = [];
let loading: Promise<void> | null = null;

const load = () =>
  (loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => {
      const stored: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(stored))
        signals = [...(stored as Signal[]), ...signals].slice(-KEEP);
    })
    // Unreadable storage means nothing learned yet.
    .catch(() => undefined));

const save = () =>
  AsyncStorage.setItem(KEY, JSON.stringify(signals)).catch(() => undefined);

export async function readSignals(): Promise<readonly Signal[]> {
  await load();
  return signals;
}

export function recordSignal(signal: Omit<Signal, "at">) {
  void load().then(() => {
    signals = [...signals, { ...signal, at: Date.now() }].slice(-KEEP);
    return save();
  });
}

export async function resetSignals() {
  await load();
  signals = [];
  await save();
}
