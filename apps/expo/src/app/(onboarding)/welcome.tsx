import { useLocalSearchParams } from "expo-router";

import { OnboardingFlow } from "~/components/onboarding/OnboardingFlow";

export default function OnboardingWelcome() {
  const { setup } = useLocalSearchParams<{ setup?: string }>();
  return <OnboardingFlow setup={setup === "news" ? "news" : "full"} />;
}
