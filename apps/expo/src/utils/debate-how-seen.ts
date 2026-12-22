import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "billion.debate.how-seen.v1";

let seen: Promise<boolean> | undefined;

/** Whether this install has shown how Agree, Reply and Changed my mind work. */
export function debateHowSeen(): Promise<boolean> {
  seen ??= AsyncStorage.getItem(KEY)
    .then((stored) => stored !== null)
    // A storage failure must not stand between a reader and their tap.
    .catch(() => true);
  return seen;
}

export function markDebateHowSeen() {
  seen = Promise.resolve(true);
  void AsyncStorage.setItem(KEY, new Date().toISOString()).catch(() => {
    /* seeing it once more is better than an error */
  });
}
