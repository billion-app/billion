/**
 * Ways into the skills check. The lock sheet replaces itself with the check,
 * so closing or passing the check pops straight back to the screen that
 * opened the lock: the post the person was about to answer.
 */
import type { useRouter } from "expo-router";

import type { CheckOrigin } from "./SkillsCheckFlow";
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

/**
 * Call when someone taps a verb they haven't unlocked yet. `author` names
 * whose post they were answering, so passing can send them back to it.
 */
export function openSkillsCheckLock(
  router: Pick<Router, "push">,
  verb: LockedVerb,
  author?: string,
) {
  haptic.warning();
  router.push({
    pathname: "/skills-check/locked",
    params: author ? { verb, author } : { verb },
  });
}

/**
 * Opens the check itself. `from` says the person came from a debate (or a
 * named author's post), so the last button reads "Back to the debate" or
 * "Back to Priya's post" instead of "Done".
 */
export function openSkillsCheck(
  router: Pick<Router, "push" | "replace">,
  {
    from,
    author,
    replace = false,
  }: { from?: "debate"; author?: string; replace?: boolean } = {},
) {
  const href = {
    pathname: "/skills-check" as const,
    params: from ? (author ? { from, author } : { from }) : {},
  };
  if (replace) router.replace(href);
  else router.push(href);
}

/** A post author's public name when a person wrote it, for `author` above. */
export function personName(author: {
  kind: string;
  name?: unknown;
}): string | undefined {
  return author.kind === "person" && typeof author.name === "string"
    ? author.name
    : undefined;
}

/**
 * The route's params, read back as where the person came from. A public
 * name ("Priya S.") is shortened to its first name: "Back to Priya's post".
 */
export function originOf(params: {
  from?: string;
  author?: string;
}): CheckOrigin {
  if (params.from !== "debate") return { kind: "elsewhere" };
  const author = params.author?.trim().split(/\s+/)[0];
  return author ? { kind: "post", author } : { kind: "debate" };
}
