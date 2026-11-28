/**
 * Reads the chosen theme as the app starts. This must be imported before any
 * screen, because styles take their colours as their modules load.
 */
import * as SecureStore from "expo-secure-store";

export const ACCENT_KEY = "billion.accent";

try {
  (globalThis as { __billionAccent?: unknown }).__billionAccent =
    SecureStore.getItem(ACCENT_KEY);
} catch {
  // The default colour is always safe.
}
