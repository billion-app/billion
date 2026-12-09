/**
 * Ways into the skills check. The lock sheet replaces itself with the check,
 * so closing or passing the check pops straight back to the screen that
 * opened the lock: the post the person was about to answer.
 */
import type { useRouter } from "expo-router";

import { haptic } from "~/components/debate/kit";

type Router = ReturnType<typeof useRouter>;

export const LOCKED_VERBS = [
  "challenge",
  "back_up",
  "condition",
  "argument",
] as const;
export type LockedVerb = (typeof LOCKED_VERBS)[number];

export function isLockedVerb(value: unknown): value is LockedVerb {
  return (LOCKED_VERBS as readonly unknown[]).includes(value);
}

/** Call when someone taps a verb they haven't unlocked yet. */
export function openSkillsCheckLock(
  router: Pick<Router, "push">,
  verb: LockedVerb,
) {
  haptic.warning();
  router.push({ pathname: "/skills-check/locked", params: { verb } });
}

/**
 * Opens the check itself. `from` says the person came from a debate, so the
 * last button reads "Back to the debate" instead of "Done".
 */
export function openSkillsCheck(
  router: Pick<Router, "push" | "replace">,
  { from, replace = false }: { from?: "debate"; replace?: boolean } = {},
) {
  const href = {
    pathname: "/skills-check" as const,
    params: from ? { from } : {},
  };
  if (replace) router.replace(href);
  else router.push(href);
}
