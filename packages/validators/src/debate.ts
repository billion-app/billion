/**
 * Shared words and limits for a bill's debate map.
 *
 * A debate is not a thread. It is a map of claims about one bill: each claim is
 * one statement, joined to the question or to another claim by a link that says
 * what it does there. The same claim can be joined in several places.
 */
import { z } from "zod/v4";

/** A point is about the case at hand; a belief is a value reused across bills. */
export const DEBATE_CLAIM_KINDS = ["point", "belief"] as const;
export type DebateClaimKind = (typeof DEBATE_CLAIM_KINDS)[number];

/**
 * Links to the question argue an answer; links between claims back, dispute, or
 * say when the claim holds. A condition changes nothing about where either
 * claim stands.
 */
export const DEBATE_RELATIONS = [
  "yes",
  "no",
  "supports",
  "challenges",
  "condition",
] as const;
export const DebateRelationSchema = z.enum(DEBATE_RELATIONS);
export type DebateRelation = z.infer<typeof DebateRelationSchema>;

/**
 * What a challenge disputes: the claim, the step to it, its source, or
 * something it takes for granted.
 */
export const DEBATE_AIMS = ["truth", "step", "source", "assumes"] as const;
export const DebateAimSchema = z.enum(DEBATE_AIMS);
export type DebateAim = z.infer<typeof DebateAimSchema>;

export const DEBATE_ANSWERS = ["yes", "no", "unsure"] as const;
export const DebateAnswerSchema = z.enum(DEBATE_ANSWERS);
export type DebateAnswer = z.infer<typeof DebateAnswerSchema>;

/**
 * Where a claim stands, worked out from the shape of the map and never from a
 * count of supporters. It records what has been answered, not what is true.
 *
 * - `untested`: nobody has challenged it.
 * - `holding`: every challenge to it has been answered.
 * - `unanswered`: at least one challenge still stands.
 * - `disputed`: the challenges and replies run in a circle.
 * - `given_up`: its author no longer holds it.
 * - `removed`: deleted, or taken out of view.
 */
export type DebateStatus =
  | "untested"
  | "holding"
  | "unanswered"
  | "disputed"
  | "given_up"
  | "removed";

export const DEBATE_REPORT_REASONS = [
  "abuse",
  "spam",
  "false",
  "other",
] as const;
export const DebateReportReasonSchema = z.enum(DEBATE_REPORT_REASONS);
export type DebateReportReason = z.infer<typeof DebateReportReasonSchema>;

/** One claim, one idea. Long enough for a sentence or two, no more. */
export const DEBATE_CLAIM_MAX = 280;
export const DEBATE_QUOTE_MIN = 12;
export const DEBATE_QUOTE_MAX = 500;
export const DEBATE_NAME_MIN = 2;
export const DEBATE_NAME_MAX = 24;
/** Positions a reader must record before consistency says anything about them. */
export const DEBATE_CONSISTENCY_MIN = 5;

export const DEBATE_ERRORS = [
  "closed",
  "profile_required",
  "name_invalid",
  "name_taken",
  "empty",
  "too_long",
  "too_many_links",
  "slow_down",
  "duplicate",
  "claim_unavailable",
  "own_claim",
  "not_yours",
  "already_linked",
  "already_challenged",
  "quote_length",
  "quote_not_found",
  "bad_source",
  "bad_attachment",
  "has_proof",
  "not_moderator",
] as const;
export type DebateError = (typeof DEBATE_ERRORS)[number];

/** The characters a reader can choose as their picture. Only the name is kept. */
export const DEBATE_MASCOTS = [
  "drop",
  "clover",
  "moon",
  "cloud",
  "peak",
  "gem",
  "sprout",
  "comet",
  "heart",
  "cube",
  "ears",
  "bean",
] as const;
export const DebateMascotSchema = z.enum(DEBATE_MASCOTS);
export type DebateMascot = z.infer<typeof DebateMascotSchema>;

const label = (max: number) =>
  z.string().transform(tidyDebateText).pipe(z.string().min(1).max(max));

/**
 * What a claim can carry besides its words. A chart is the writer's evidence,
 * so it must name where its numbers come from. A poll asks readers a question
 * the claim poses; its result never changes a claim's standing or order.
 */
export const DebateAttachmentSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("chart"),
    title: label(60),
    unit: z.string().max(8).optional(),
    rows: z
      .array(z.object({ label: label(24), value: z.number().min(0).max(1e15) }))
      // Two numbers side by side: a comparison reads at a glance.
      .length(2),
    source: z.string().max(500),
  }),
  z.object({
    type: z.literal("poll"),
    options: z.array(label(40)).min(2).max(4),
  }),
]);
export type DebateAttachment = z.infer<typeof DebateAttachmentSchema>;

/** Collapses a claim to a single tidy paragraph. */
export function tidyDebateText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Characters as a reader counts them: an emoji is one, not two. */
export function debateLength(text: string): number {
  return Array.from(text).length;
}

export function tidyDebateName(name: string): string {
  return tidyDebateText(name.normalize("NFKC"));
}

/** Names that could pass for Billion or someone running the debate. */
const RESERVED_NAME = /billion|moderator|^admin|^official|^support$/i;

export function isValidDebateName(name: string): boolean {
  const tidy = tidyDebateName(name);
  const length = debateLength(tidy);
  return (
    length >= DEBATE_NAME_MIN &&
    length <= DEBATE_NAME_MAX &&
    /^[\p{L}\p{M}\p{N} ._'’-]+$/u.test(tidy) &&
    /[\p{L}\p{N}]/u.test(tidy) &&
    !RESERVED_NAME.test(tidy)
  );
}
