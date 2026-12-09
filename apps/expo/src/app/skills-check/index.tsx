import { useLocalSearchParams, useRouter } from "expo-router";

import { originOf } from "~/components/skills-check/navigation";
import { SkillsCheckFlow } from "~/components/skills-check/SkillsCheckFlow";

export default function SkillsCheckRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ from?: string; author?: string }>();
  return (
    <SkillsCheckFlow
      origin={originOf(params)}
      onClose={() => (router.canGoBack() ? router.back() : router.replace("/"))}
    />
  );
}
