/**
 * The onboarding flow. Pages are state, not routes. `setup=short` is the news
 * steps alone, for a reader who came in through a shared link.
 */
import { useLocalSearchParams } from "expo-router";

import { OnboardingFlow } from "~/components/onboarding/OnboardingFlow";

export default function OnboardingWelcome() {
  const { setup } = useLocalSearchParams<{ setup?: string }>();
  return <OnboardingFlow setup={setup === "short" ? "short" : "full"} />;
}
