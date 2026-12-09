import { useLocalSearchParams } from "expo-router";

import { LockSheet } from "~/components/skills-check/LockSheet";
import { isLockedVerb } from "~/components/skills-check/navigation";

export default function SkillsCheckLockRoute() {
  const { verb, author } = useLocalSearchParams<{
    verb?: string;
    author?: string;
  }>();
  return (
    <LockSheet
      verb={isLockedVerb(verb) ? verb : "challenge"}
      {...(author ? { author } : {})}
    />
  );
}
