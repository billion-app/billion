/** Follows, favourites and the quiz answer, kept on this phone only. */
import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { CharacterId } from "./content";
import { isCharacter } from "./model";

const KEY = "billion.gossip.v1";

interface State {
  following: CharacterId[];
  favorites: CharacterId[];
  liked: string[];
  hit: number | null;
}

let state: State = { following: [], favorites: [], liked: [], hit: null };
let loaded = false;
const listeners = new Set<() => void>();

function set(next: State, persist = true) {
  state = next;
  listeners.forEach((listener) => listener());
  if (persist) void AsyncStorage.setItem(KEY, JSON.stringify(state));
}

async function load() {
  const saved = await AsyncStorage.getItem(KEY);
  if (!saved) return;
  const parsed = JSON.parse(saved) as Partial<State>;
  set(
    {
      following: (parsed.following ?? []).filter(isCharacter),
      favorites: (parsed.favorites ?? []).filter(isCharacter),
      liked: parsed.liked ?? [],
      hit: parsed.hit ?? null,
    },
    false,
  );
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!loaded) {
    loaded = true;
    // A damaged save starts over rather than breaking the screen.
    load().catch(() => undefined);
  }
  return () => void listeners.delete(listener);
}

export const useGossip = () => useSyncExternalStore(subscribe, () => state);

const flip = <T>(list: T[], item: T) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

export const toggleFollow = (who: CharacterId) =>
  set({ ...state, following: flip(state.following, who) });

/** Starring someone follows them too. */
export function toggleFavorite(who: CharacterId) {
  const favorites = flip(state.favorites, who);
  const following =
    favorites.includes(who) && !state.following.includes(who)
      ? [...state.following, who]
      : state.following;
  set({ ...state, favorites, following });
}

export const toggleLike = (key: string) =>
  set({ ...state, liked: flip(state.liked, key) });

export const answerHit = (hit: number) => set({ ...state, hit });
