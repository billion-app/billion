/** What the app opens on: Billion's news, or Trillion's debates. */
import { preferenceStorage } from "~/utils/client-storage";

export type StartScreen = "billion" | "trillion";

const KEY = "start_screen";

export function getStartScreen(): StartScreen {
  return preferenceStorage.getItem(KEY) === "trillion" ? "trillion" : "billion";
}

export function setStartScreen(next: StartScreen) {
  preferenceStorage.setItem(KEY, next);
}
