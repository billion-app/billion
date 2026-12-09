import { useLocalSearchParams, useRouter } from "expo-router";

import { SkillsCheckFlow } from "~/components/skills-check/SkillsCheckFlow";

export default function SkillsCheckRoute() {
  const router = useRouter();
  const { from } = useLocalSearchParams<{ from?: string }>();
  return (
    <SkillsCheckFlow
      fromDebate={from === "debate"}
      onClose={() => (router.canGoBack() ? router.back() : router.replace("/"))}
    />
  );
}
