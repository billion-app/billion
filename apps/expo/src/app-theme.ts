import { darkTheme } from "@acme/ui/theme-tokens";

import { digest, planes } from "./design/apple-tokens";

export type AppColorScheme = "light" | "dark";

/** The shared dark theme, lifted onto the phone's true-black surfaces. */
export const appleDarkTheme: typeof darkTheme = {
  ...darkTheme,
  background: planes.navy,
  card: planes.slate,
  secondary: planes.slate,
  muted: planes.surface,
  mutedForeground: digest.quiet,
  textSecondary: digest.quiet,
  accent: digest.primary,
  input: planes.slate,
};

/**
 * Keep the runtime palette aligned with app.config's dark interface style.
 * React Native can briefly report the host's light appearance on web and
 * during native startup, but this app's chrome and shared controls are dark.
 */
export function resolveAppTheme(
  _reportedColorScheme: AppColorScheme | null | undefined,
) {
  return { theme: appleDarkTheme, colorScheme: "dark" as const, isDark: true };
}
