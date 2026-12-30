/**
 * Opens Trillion on launch for readers who chose it. It goes on top of Home,
 * so back still leads to Billion. A launch from a link or a notification
 * already has somewhere to be and is left alone.
 */
import type { Href } from "expo-router";
import { useEffect, useRef } from "react";
import { useRouter, useSegments } from "expo-router";

import { useOnboarding } from "~/hooks/useOnboarding";
import { getStartScreen } from "~/utils/start-screen";

export function StartScreenGate() {
  const router = useRouter();
  const segments = useSegments();
  const { completed, isLoading } = useOnboarding();
  const done = useRef(false);

  useEffect(() => {
    if (done.current || isLoading) return;
    // Only the launch itself: whatever happens first settles it.
    done.current = true;
    // Expo types each route's exact segments, but only where its route types
    // have been generated. Plain strings type-check the same everywhere.
    const path: readonly string[] = segments;
    const atHome = path[0] === "(tabs)" && path.length === 1;
    if (completed && atHome && getStartScreen() === "trillion") {
      router.push("/debates" as Href);
    }
  }, [completed, isLoading, router, segments]);

  return null;
}
