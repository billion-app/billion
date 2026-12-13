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
/** A note beside a proof request or a change of mind. */
export const DEBATE_NOTE_MAX = 280;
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
  "quote_mismatch",
  "closed_to_replies",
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

/**
 * What a reply did to the claim it answers, in the past tense it is read in.
 * A proof request is a reply too, though it is not a claim.
 */
export const DEBATE_REPLY_KINDS = [
  "challenged",
  "backed_up",
  "condition",
  "proof",
] as const;
export type DebateReplyKind = (typeof DEBATE_REPLY_KINDS)[number];

export function replyKind(
  relation: "supports" | "challenges" | "condition",
): DebateReplyKind {
  return relation === "challenges"
    ? "challenged"
    : relation === "supports"
      ? "backed_up"
      : "condition";
}

/**
 * What a reader can do about each thing that waits on them. A proof request
 * has no way to decline: unproven is where a claim starts, so it just waits.
 */
export const DEBATE_TURN_BUTTONS = {
  proof: ["add_proof"],
  challenge: ["challenge", "concede"],
  condition: ["challenge", "concede"],
} as const;
export type DebateTurnKind = keyof typeof DEBATE_TURN_BUTTONS;
export type DebateTurnButton =
  (typeof DEBATE_TURN_BUTTONS)[DebateTurnKind][number];

/** What a writer's post is where it sits, for "Concede my challenge". */
export type DebatePostNoun = "challenge" | "argument" | "point";

export function postNoun(
  uses: readonly { relation: DebateRelation }[],
): DebatePostNoun {
  if (uses.some((use) => use.relation === "challenges")) return "challenge";
  if (uses.some((use) => use.relation === "yes" || use.relation === "no"))
    return "argument";
  return "point";
}

/** Whether a reply quotes its target word for word. Only spacing is forgiven. */
export function quotesTarget(target: string, quote: string): boolean {
  const words = tidyDebateText(quote);
  return words.length > 0 && tidyDebateText(target).includes(words);
}

/**
 * The parts of a post a reader can say changed their mind: each sentence, then
 * the words it quotes from a source.
 */
export function mindChangeParts(post: {
  body: string;
  quote: string | null;
}): string[] {
  const sentences = (
    tidyDebateText(post.body).match(/.+?(?:[.!?]+(?=\s|$)|[。！？]+|$)/g) ?? []
  )
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const quote = post.quote ? tidyDebateText(post.quote) : "";
  return [...new Set(quote ? [...sentences, quote] : sentences)];
}

/** How a draft could argue better. Billion suggests; it never blocks a post. */
export const DEBATE_SUGGESTIONS = [
  "person",
  "dismissal",
  "leap",
  "bare",
] as const;
export type DebateSuggestion = (typeof DEBATE_SUGGESTIONS)[number];

const ABOUT_PERSON =
  /\b(spoken like|shills?|you people|people like you|you('re| are) just|you just want|typical (liberal|conservative|leftist|right[- ]winger))\b/i;
const DISMISSAL = /\b(cope|copium|lol|lmao|ok boomer|cry more|touch grass)\b/i;
const LEAP =
  /\b(surely|obviously|clearly|everyone knows|everybody knows|it'?s common sense)\b/i;
const BARE =
  /^(that'?s |this is |it'?s |you'?re |so )?(just |simply |flat[- ]out |totally )?(wrong|false|untrue|a lie|nonsense|not true)$/i;

/**
 * At most one suggestion about a draft's form, never about its side or whether
 * it is true. This is a word list standing in for the small model the design
 * calls for, so it misses most cases and the writer can always dismiss it.
 */
export function debateSuggestion(draft: {
  text: string;
  /** A reason is expected of every reply but a request for proof. */
  kind: DebateReplyKind | "reason";
  /** The name of whoever wrote the post being answered. */
  targetName?: string | null;
}): DebateSuggestion | null {
  const text = tidyDebateText(draft.text).replace(/[‘’]/g, "'");
  if (!text) return null;
  const firstName = draft.targetName?.match(/[\p{L}]{3,}/u)?.[0];
  const namesThem =
    !!firstName &&
    new RegExp(`(^|[^\\p{L}])${firstName}([^\\p{L}]|$)`, "iu").test(text);
  if (namesThem || ABOUT_PERSON.test(text)) return "person";
  if (DISMISSAL.test(text)) return "dismissal";
  if (LEAP.test(text)) return "leap";
  if (draft.kind !== "proof" && BARE.test(text.replace(/[.!?]+$/, "")))
    return "bare";
  return null;
}
