import type { CourtCase } from "@acme/db/schema";
import { parseCourtTimeline } from "@acme/validators";

import { isAppealsCourt, parseCourtCaption } from "./court-parties";

/**
 * The steps of a watched federal case, for a reader with no brief to show.
 * Only a docket-feed case has one; every other court record gets nothing, so
 * older app builds see the payload they already know.
 */
export function courtTimelineView(
  row: Pick<
    typeof CourtCase.$inferSelect,
    "sourceKind" | "timeline" | "court" | "caseNumber" | "url" | "title"
  >,
) {
  if (row.sourceKind !== "docket_feed") return undefined;
  const steps = parseCourtTimeline(row.timeline) ?? [];
  return {
    courtName: row.court,
    caseNumber: row.caseNumber,
    docketUrl: row.url,
    parties: parseCourtCaption(row.title, row.caseNumber),
    isAppeal: isAppealsCourt(row.court),
    steps,
    // Steps are newest first, so the first that opens or closes the case
    // says where it stands now.
    hasEnded:
      steps.find((step) => step.caseEffect !== null)?.caseEffect === "closes",
  };
}
