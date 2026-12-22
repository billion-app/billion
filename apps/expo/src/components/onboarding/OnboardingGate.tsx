/**
 * A component rather than a redirect in the root layout: the decision depends
 * on a disk read, and the router has to be mounted before anything can be
 * replaced. Renders nothing — it only ever navigates.
 */
import { useEffect } from "react";
import { useRouter, useSegments } from "expo-router";

import { useArrival } from "~/hooks/useArrival";
import { useOnboarding } from "~/hooks/useOnboarding";
import {
  clearArrival,
  gateStep,
  noteArrivalPlace,
  placeOf,
} from "~/utils/arrival";

export function OnboardingGate() {
  const router = useRouter();
  const place = placeOf(useSegments());
  const arrival = useArrival();
  const { completed, setupDeferred, isLoading } = useOnboarding();

  useEffect(() => {
    noteArrivalPlace(place);
  }, [arrival, place]);

  useEffect(() => {
    if (isLoading) return;
    if (completed) clearArrival();
    const next = gateStep({ completed, setupDeferred, arrival, place });
    if (next === "onboard") router.replace("/(onboarding)/welcome");
    if (next === "offer") router.replace("/(onboarding)/offer");
  }, [arrival, completed, isLoading, place, router, setupDeferred]);

  return null;
}
