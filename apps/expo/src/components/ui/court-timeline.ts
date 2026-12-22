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
  if (parties.kind === "criminal")
    return t("courtParties.criminal", {
      defendant: parties.defendantHasOthers
        ? t("courtParties.withOthers", { name: parties.defendant })
        : parties.defendant,
    });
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

/** The heading over the steps, which says whether anything is still to come. */
export function timelineHeading(hasEnded: boolean, t: AppTranslate): string {
  return t(
    hasEnded ? "courtTimeline.introEnded" : "courtTimeline.introOngoing",
  );
}

/**
 * What Listen says for a watched case: the lines already on screen, with the
 * dates spelled out. Links and the court's own event names stay unread.
 */
export function courtTimelineSpeech(
  timeline: {
    parties?: CourtParties | null;
    isAppeal?: boolean;
    hasEnded?: boolean;
    steps: readonly CourtTimelineEntry[];
  },
  t: AppTranslate,
  formatDate: (value: string, options: Intl.DateTimeFormatOptions) => string,
): string[] {
  const who = partiesLine(timeline.parties, timeline.isAppeal ?? false, t);
  return [
    ...(who ? [who] : []),
    timelineHeading(timeline.hasEnded ?? false, t),
    ...(timeline.steps.length
      ? timeline.steps.map(
          (step) =>
            `${formatDate(step.date, { month: "long", day: "numeric", year: "numeric" })}: ${step.plain}`,
        )
      : [t("courtTimeline.empty")]),
  ];
}

/** What Listen says for a court document nobody has explained yet. */
export function courtPendingSpeech(t: AppTranslate): string[] {
  return [t("courtPending.title"), t("courtPending.body")];
}
