import type { CourtParties, CourtTimelineEntry } from "@acme/validators";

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

const withOthers = (name: string, others: boolean) =>
  others ? `${name} and others` : name;

/** Who is on each side of the case, in one plain sentence; null when the caption did not parse. */
export function partiesLine(
  parties: CourtParties | null | undefined,
  isAppeal: boolean,
): string | null {
  if (!parties) return null;
  if (parties.kind === "in_re") return `This case is about ${parties.subject}.`;
  if (parties.kind === "criminal")
    return `The U.S. government charged ${withOthers(parties.defendant, parties.defendantHasOthers)} with a crime.`;
  const first = withOthers(parties.first, parties.firstHasOthers);
  const second = withOthers(parties.second, parties.secondHasOthers);
  if (isAppeal)
    return `${first} and ${second} are on opposite sides of this appeal.`;
  return `${first} ${parties.firstHasOthers ? "are" : "is"} taking ${second} to court.`;
}

/** The heading over the steps, which says whether anything is still to come. */
export function timelineHeading(hasEnded: boolean): string {
  return hasEnded
    ? "This case has ended. Here's what happened."
    : "This case is still going on. Here's what has happened so far.";
}
