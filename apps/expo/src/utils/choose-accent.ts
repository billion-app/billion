/**
 * Saves a new theme colour and restarts the app so every screen picks it up.
 * The restart returns to the colour screen once.
 */
import { DevSettings } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Updates from "expo-updates";

import type { AccentId } from "~/design/accent";
import { ACCENT_KEY } from "~/design/load-accent";

const RETURN_KEY = "billion.accent.return";

export async function chooseAccent(id: AccentId) {
  SecureStore.setItem(ACCENT_KEY, id);
  SecureStore.setItem(RETURN_KEY, "yes");
  // Development builds have no update runtime to restart.
  if (__DEV__) DevSettings.reload();
  else await Updates.reloadAsync();
}

/** True once after a restart made to change the colour. */
export function takeAccentReturn() {
  try {
    if (SecureStore.getItem(RETURN_KEY) !== "yes") return false;
    SecureStore.setItem(RETURN_KEY, "no");
    return true;
  } catch {
    return false;
  }
}
