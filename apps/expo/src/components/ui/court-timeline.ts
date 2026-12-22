import type { CourtParties, CourtTimelineEntry } from "@acme/validators";

import type { AppTranslate } from "~/i18n/app-strings";

/**
 * The steps a reader sees. Major steps always show; minor ones wait behind a
 * button, unless the case has no major step to lead with.
 */
export function courtTimelineView(
  steps: readonly CourtTimelineEntry[],
  minorShown: boolean,
) {
  const minorCount = steps.filter(
    (step) => step.significance === "minor",
  ).length;
  const noMajor = minorCount === steps.length;
  return {
    visible: steps.filter(
      (step) => step.significance === "major" || minorShown || noMajor,
    ),
    minorCount,
    // With no major step the minor ones are all there is, so no button hides them.
    canToggle: minorCount > 0 && !noMajor,
  };
}

/** The court's own event name is worth showing only when the plain line is not already it. */
export function showsRawType(step: CourtTimelineEntry): boolean {
  return step.rawType.trim() !== step.plain.trim();
}

/** Who is on each side of the case, in one plain sentence; null when the caption did not parse. */
export function partiesLine(
  parties: CourtParties | null | undefined,
  isAppeal: boolean,
  t: AppTranslate,
): string | null {
  if (!parties) return null;
  if (parties.kind === "in_re")
    return t("courtParties.inRe", { subject: parties.subject });
  const name = (value: string, others: boolean) =>
    others ? t("courtParties.withOthers", { name: value }) : value;
  const first = name(parties.first, parties.firstHasOthers);
  const second = name(parties.second, parties.secondHasOthers);
  if (isAppeal) return t("courtParties.appeal", { first, second });
  return t(
    parties.firstHasOthers ? "courtParties.suesMany" : "courtParties.suesOne",
    { first, second },
  );
}
