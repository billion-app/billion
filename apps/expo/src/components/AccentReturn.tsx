import type { Href } from "expo-router";
import { useEffect } from "react";
import { useRootNavigationState, useRouter } from "expo-router";

import { takeAccentReturn } from "~/utils/choose-accent";

/** After the restart that applies a new colour, goes back to where it was picked. */
export function AccentReturn() {
  const router = useRouter();
  // Absent for the first frames, whatever its type says.
  const state = useRootNavigationState() as { key?: string } | undefined;
  const ready = !!state?.key;
  useEffect(() => {
    if (!ready || !takeAccentReturn()) return;
    router.push("/settings" as Href);
    router.push("/settings/appearance" as Href);
  }, [ready, router]);
  return null;
}
