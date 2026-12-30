/** Debates the reader saved, kept on this phone. */
import { useEffect, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "billion.saved-debates.v1";
const listeners = new Set<() => void>();
let saved: ReadonlySet<string> = new Set();
let loading: Promise<void> | null = null;

const emit = (next: ReadonlySet<string>) => {
  saved = next;
  listeners.forEach((listener) => listener());
};

const load = () =>
  (loading ??= AsyncStorage.getItem(KEY)
    .then((raw) => {
      const keys: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(keys))
        emit(new Set(keys.filter((k): k is string => typeof k === "string")));
    })
    // Unreadable storage shows nothing saved; the next save replaces it.
    .catch(() => undefined));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

async function toggle(key: string) {
  await load();
  const next = new Set(saved);
  if (!next.delete(key)) next.add(key);
  emit(next);
  await AsyncStorage.setItem(KEY, JSON.stringify([...next])).catch(
    () => undefined,
  );
}

export function useSavedDebates() {
  const keys = useSyncExternalStore(subscribe, () => saved);
  useEffect(() => {
    void load();
  }, []);
  return [keys, toggle] as const;
}
