import type { CourtTimelineEntry } from "@acme/validators";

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
