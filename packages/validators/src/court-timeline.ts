import { z } from "zod/v4";

/**
 * One step in a watched federal case, as the reader shows it. The scraper
 * builds these from the court's filing notices, so `plain` is a fixed
 * sentence from its entry-type registry and `rawType` is the court's own name
 * for the event.
 */
export const CourtTimelineEntrySchema = z
  .object({
    /** The day the court posted the notice, as `YYYY-MM-DD`. */
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    plain: z.string().trim().min(1),
    rawType: z.string().trim().min(1),
    /** Noise is dropped before storage, so only these two reach a reader. */
    significance: z.enum(["major", "minor"]),
    /** Null when the notice names no document. */
    documentUrl: z.string().nullable(),
    /** The step ends or reopens the whole case; most steps do neither. */
    caseEffect: z.enum(["closes", "reopens"]).nullable().optional(),
    /** What rows stored before `caseEffect` existed hold instead. */
    closes: z.boolean().optional(),
  })
  .transform(({ closes, caseEffect, ...step }) => ({
    ...step,
    caseEffect: caseEffect ?? (closes ? ("closes" as const) : null),
  }));

export const CourtTimelineSchema = z.array(CourtTimelineEntrySchema);

export type CourtTimelineEntry = z.infer<typeof CourtTimelineEntrySchema>;

/** Reads a stored timeline; a column that does not match yields nothing. */
export function parseCourtTimeline(
  value: unknown,
): CourtTimelineEntry[] | null {
  const parsed = CourtTimelineSchema.safeParse(value);
  return parsed.success && parsed.data.length > 0 ? parsed.data : null;
}

/**
 * Drops the case-type codes some courts put before a caption, such as "(HC)"
 * for habeas or "(SS)(PS)" for a pro se Social Security appeal. They mean
 * nothing to a reader. Case is ignored because rows stored before this were
 * recased to "(Hc)".
 */
export function withoutCaseTypeCodes(caption: string): string {
  return caption.trim().replace(/^(?:\([a-z]{2,4}\)\s*)+/i, "");
}

/**
 * Who is on each side of a watched case, read from its caption. The names are
 * the court's own, with "et al" removed and its meaning kept as a flag, so a
 * reader can say "and others" in their own language.
 */
export type CourtParties =
  | {
      kind: "versus";
      first: string;
      firstHasOthers: boolean;
      second: string;
      secondHasOthers: boolean;
    }
  | { kind: "in_re"; subject: string }
  /** The United States prosecuting someone, read from "United States v. X" in a criminal docket. */
  | { kind: "criminal"; defendant: string; defendantHasOthers: boolean };
