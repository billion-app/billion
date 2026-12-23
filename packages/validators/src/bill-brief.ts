/**
 * Bill Brief — the structured replacement for the markdown "wall of text"
 * article.
 *
 * The old pipeline emitted one long markdown blob with four `##` sections. It
 * read like a policy memo: correct, sourced, and almost nobody finished it.
 * A brief keeps every editorial guarantee (nonpartisan framing, no invented
 * facts, provenance back to the original text) but stores the analysis as
 * *typed pieces* instead of prose, so the client can render each piece as the
 * UI element it actually is — stat tiles, before/after rows, affected-group
 * cards, a collapsed glossary — and the reader can stop at any depth.
 *
 * Editorial rules encoded in the types rather than trusted to a prompt:
 *
 *  - `kind` on a change is a *mechanical* verb (creates/repeals/funds/…), never
 *    an evaluative one. A brief cannot say a change is good or bad; it can only
 *    say what the change does.
 *  - `before`/`after` forces the model to state current law separately from the
 *    proposed change, which is where accessible summaries usually blur.
 *  - `quote` carries verbatim source text plus a locator, so every claim can be
 *    traced into the bill. Each quote is found in the bill's sections before
 *    storage, and what is stored is the official span, the section it sits in
 *    and a locator computed from that position.
 *  - `unknowns` is a required escape valve: the model is expected to name what
 *    the text does not settle instead of filling the gap.
 *  - `direction` on an affected group tops out at "mixed"/"unclear", so the
 *    model can decline to score a group rather than manufacturing symmetry.
 *
 * Argument-level "both sides" framing deliberately lives elsewhere, in the
 * existing cited dual-lens (`ContentLens`). A brief describes the mechanism;
 * the lens carries the debate.
 *
 * Length, by contrast, is *guidance and not a constraint*. Target lengths live
 * in each field's `.describe()` — which is what reaches the model — rather than
 * in a `.max()`. A hard cap rejected the entire brief when one card title ran
 * four characters long, and since a schema failure is thrown before any of the
 * retry hints are computed, the retry re-sent an identical prompt and failed
 * identically; ~15% of briefs were lost that way. An overlong string degrades
 * one card, so it is strictly better to store it than to discard a verified,
 * fully-cited brief. The `.min()` floors are kept: they catch a field that is
 * empty or truncated rather than one that is merely wordy.
 */
import { z } from "zod";

import type { DerivedBillLifecycle } from "./bill-status";
import { VISUAL_KEYS } from "./visual-library";

/**
 * Word limits for the reader-facing fields. The field descriptions below, the
 * writer's prompt and the scraper's wordiness check all read this table, so a
 * target cannot say one number in the prompt and another in the check.
 * The hand-written seed briefs fit every field limit.
 */
export const BRIEF_WORDS = {
  /** Any sentence the writer composes. Over `sentenceMax` triggers a rewrite. */
  sentence: 20,
  sentenceMax: 25,
  summary: 25,
  hook: 50,
  changeTitle: 8,
  before: 25,
  after: 25,
  readerSummary: 25,
  readerAnswer: 60,
  /** The phrase a reader.answer bolds: the answer itself, never a list. */
  answerBold: 8,
  takeaway: 15,
  effect: 35,
  unknown: 20,
} as const;

const SENTENCES = `Every sentence holds one idea in ${BRIEF_WORDS.sentence} words or fewer.`;

/** Bump when the shape or generation contract requires cached rows to refresh. */
export const BILL_BRIEF_VERSION = 9;

/**
 * Bump when the section-analysis prompt or note shape changes. Every cached
 * section note and digest is keyed on it, and a brief built under an older
 * value is stale.
 */
export const BILL_ANALYSIS_VERSION = 1;

/**
 * How the writer read the bill. `full`: every section verbatim. `digest`: the
 * bill was too long to read verbatim, so the writer read section notes reduced
 * along the bill's structure plus a ranked set of complete sections.
 */
export const BillTextModeSchema = z.enum(["full", "digest"]);
export type BillTextMode = z.infer<typeof BillTextModeSchema>;

/** Mechanical topics a section note can carry. The writer sees exact counts per flag. */
export const NoteFlagSchema = z.enum([
  "penalty",
  "funding",
  "deadline",
  "sunset",
  "repeal",
  "new_program",
  "new_requirement",
  "amends_existing_law",
  "report_only",
  "definitions",
]);
export type NoteFlag = z.infer<typeof NoteFlagSchema>;

/**
 * What a provision mechanically does. Deliberately descriptive: a reader can
 * disagree with a "restricts" and still agree it is a restriction. Adding an
 * evaluative member here (e.g. "improves") would break the guarantee.
 */
export const BriefChangeKindSchema = z.enum([
  "creates",
  "repeals",
  "expands",
  "restricts",
  "requires",
  "waives",
  "funds",
  "transfers",
]);
export type BriefChangeKind = z.infer<typeof BriefChangeKindSchema>;

/** Human label for a change kind, for badges. */
export const CHANGE_KIND_LABEL: Record<BriefChangeKind, string> = {
  creates: "Creates",
  repeals: "Repeals",
  expands: "Expands",
  restricts: "Restricts",
  requires: "Requires",
  waives: "Waives",
  funds: "Funds",
  transfers: "Transfers",
};

/**
 * A verbatim excerpt from the source document. `text` must appear in the
 * source — the generator drops quotes that fail verification rather than
 * shipping a plausible-looking paraphrase in quotation marks.
 *
 * `text` deliberately carries no length floor. Quote location already rejects
 * anything under 20 normalized characters as an accidental match, strips just
 * that quote and keeps the claim. A schema floor duplicated that check one
 * layer too early, where the only available outcome was rejecting the entire
 * brief: an 11-character `"shall waive"` cost a complete, fully-cited brief
 * for H.R. 9833.
 */
export const BriefQuoteSchema = z.object({
  text: z
    .string()
    .trim()
    .describe(
      "A verbatim, unedited span copied from the source text, ideally under 1200 characters. Never paraphrase, reorder, or fix grammar inside a quote — quote a shorter span rather than trimming words out of a long one.",
    ),
  locator: z
    .string()
    .trim()
    .optional()
    .describe(
      'Where the quote appears, as written in the document — e.g. "Sec. 4(b)(2)" or "Title II", normally well under 120 characters. Omit if the source has no usable label.',
    ),
  /**
   * The bill section the quote was found in, as `bill_text_section.key`. Set by
   * the pipeline from the match, never by the model. Absent on briefs written
   * before version 9.
   */
  sectionKey: z.string().trim().optional(),
});
export type BriefQuote = z.infer<typeof BriefQuoteSchema>;

/**
 * One tile in the scannable header row: a number, date, or scope the reader
 * would want before deciding whether to keep reading.
 */
export const BriefFactSchema = z.object({
  label: z
    .string()
    .trim()
    .min(2)
    .describe(
      'What the figure is — e.g. "Authorized funding", "Deadline". Keep it under 48 characters; it is a tile label, not a sentence.',
    ),
  value: z
    .string()
    .trim()
    .min(1)
    .describe(
      'The figure itself, formatted for a tile — e.g. "$1.2B", "Jan 1, 2027", "38 states". Keep it under 60 characters.',
    ),
  note: z
    .string()
    .trim()
    .optional()
    .describe(
      "One short clause of context, under 90 characters. Omit rather than padding.",
    ),
  quote: BriefQuoteSchema.optional().describe(
    "The source span the figure was read from.",
  ),
});
export type BriefFact = z.infer<typeof BriefFactSchema>;

/**
 * A single concrete policy change, stated as current law → proposed law.
 *
 * A change deliberately carries no image field. It briefly had one: an enum of
 * four JPGs bundled in the client, which existed for seeded demo rows and was
 * never meant to reach production. The generator picked one for only 21 of 601
 * changes and was wrong most of those times — "public transit" illustrated a
 * censorship-circumvention working group — because the real subject of a bill
 * is almost never one of four stock scenes. Per-change artwork should be
 * generated from the change itself; until it is, no image is correct.
 */
export const BriefReaderIntroSchema = z.object({
  summary: z
    .string()
    .trim()
    .min(12)
    .describe(
      `The everyday consequence for a reader who does not follow politics, in one sentence of at most ${BRIEF_WORDS.readerSummary} words. Say who does what, before any legal mechanism. Explain an unfamiliar word in plain words rather than naming it. Keep "would" for a proposal. No teaser, invented personal benefit or legal jargon.`,
    ),
  question: z
    .string()
    .trim()
    .min(8)
    .describe(
      "One natural follow-up the supplied answer actually resolves, normally under 60 characters. For example, 'What are the three conditions?' only when the answer explains all three. Never ask a loaded or rhetorical question, promise an outcome or manufacture suspense.",
    ),
  answer: z
    .string()
    .trim()
    .min(12)
    .describe(
      `A complete source-grounded answer to the follow-up in familiar words, at most ${BRIEF_WORDS.readerAnswer} words and less for a simple provision. ${SENTENCES} Explain required conditions and exceptions. Never invent a list or repeat the summary. Bold the one phrase that answers the question, such as the action, the deadline or the amount, in ${BRIEF_WORDS.answerBold} words or fewer; never bold a list. All claims must be supported by the change's source passage.`,
    ),
});

export const BriefChangeSchema = z.object({
  kind: BriefChangeKindSchema.describe(
    "The mechanical action. Pick the verb the text supports, not the one the sponsor prefers.",
  ),
  title: z
    .string()
    .trim()
    .min(8)
    .describe(
      `Standalone everyday-language name for this change, at most ${BRIEF_WORDS.changeTitle} words. Name the actual program, service or action; 'half the program' is incomplete without its subject. Preserve numeric scope and denominators. Describe what a person would recognize, not the legislative mechanism; for example, 'Ten years of road money for states', not 'Formula funding authorization'. If it will not fit, narrow the change rather than lengthening the name.`,
    ),
  before: z
    .string()
    .trim()
    .min(10)
    .describe(
      `What happens today, in words a general reader already knows, at most ${BRIEF_WORDS.before} words. ${SENTENCES} Take it from the source: the law the bill amends or strikes, or the official summary. If the source does not show current law, write that the bill does not say; never guess that something is missing today. Plain text is preferred; at most one short **bold** span may mark an essential figure.`,
    ),
  after: z
    .string()
    .trim()
    .min(10)
    .describe(
      `What would happen under this measure, in concrete everyday language, at most ${BRIEF_WORDS.after} words. ${SENTENCES} Say who acts and what they do; avoid unexplained terms such as authorization, appropriation, discretionary grant and allocation formula. Leave secondary details to the quote. If one provision does too much to fit, split it into a separate change. Plain text is preferred; at most one short **bold** span may mark an essential figure.`,
    ),
  reader: BriefReaderIntroSchema.optional().describe(
    "A short consequence and one useful follow-up for casual readers. Older cached briefs may omit it; do not derive it by clipping before/after text.",
  ),
  quote: BriefQuoteSchema.optional().describe(
    "The exact provision this change is drawn from. Include it whenever the source contains a direct supporting span; evaluate every change rather than citing only the first card.",
  ),
});
export type BriefChange = z.infer<typeof BriefChangeSchema>;

/**
 * Which way something flows for an affected group.
 *
 * `unclear` is a deliberate escape valve rather than a failure value: the model
 * is expected to reach for it instead of guessing, and the generator falls back
 * to it when a direction arrives unrecognised. Named separately from
 * `BriefAffectedSchema` so the generator can read `.options` rather than
 * duplicating the list.
 */
export const BriefDirectionSchema = z.enum([
  "gains",
  "loses",
  "mixed",
  "unclear",
]);
export type BriefDirection = z.infer<typeof BriefDirectionSchema>;

/**
 * Who is on the receiving end. `direction` describes the flow of money, power,
 * access, or obligation — not whether that flow is desirable.
 */
export const BriefAffectedSchema = z.object({
  group: z
    .string()
    .trim()
    .min(3)
    .describe(
      'A specific group — "Medicare Part D enrollees", not "the American people". Keep it under 80 characters.',
    ),
  takeaway: z
    .string()
    .trim()
    .min(24)
    .describe(
      `One complete, standalone sentence of at most ${BRIEF_WORDS.takeaway} words saying the single biggest effect for this group. Name the subject and action; never a noun phrase or a list of effects. Plain text is valid; avoid routine bolding.`,
    ),
  effect: z
    .string()
    .trim()
    .min(12)
    .describe(
      `Context explaining what concretely changes for this group, in one or two sentences and at most ${BRIEF_WORDS.effect} words. One short **bold** span may mark the concrete consequence a scanner should retain, but the UI does not use that span as a headline.`,
    ),
  direction: BriefDirectionSchema.describe(
    "Whether this group gains or loses money, access, discretion, protection, or obligations. Use 'mixed' when both happen and 'unclear' when the text does not settle it — never guess to balance the list.",
  ),
});
export type BriefAffected = z.infer<typeof BriefAffectedSchema>;

/** A term the reader would otherwise have to look up. */
export const BriefTermSchema = z.object({
  term: z
    .string()
    .trim()
    .min(2)
    .describe("The term as a reader would meet it, under 60 characters."),
  plain: z
    .string()
    .trim()
    .min(15)
    .describe(
      "A one-sentence definition in everyday words, under 250 characters. Use plain text; optional emphasis should be rare.",
    ),
});
export type BriefTerm = z.infer<typeof BriefTermSchema>;

/** A real article the research loop found and opened before recommending it. */
export const BriefReadingSchema = z.object({
  title: z
    .string()
    .trim()
    .min(8)
    .describe("The article's real headline, normally under 140 characters."),
  publisher: z
    .string()
    .trim()
    .min(2)
    .describe("The publication's name, normally under 70 characters."),
  url: z.url(),
  whyRead: z
    .string()
    .trim()
    .min(20)
    .describe(
      "One plain-language sentence, under 180 characters, explaining what this article helps the reader understand. State its specific added value without promotional language.",
    ),
});
export type BriefReading = z.infer<typeof BriefReadingSchema>;

/** One opened research source attached directly to a historical-context claim. */
export const BriefContextCitationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(8)
    .describe("The source's real headline, normally under 140 characters."),
  publisher: z
    .string()
    .trim()
    .min(2)
    .describe("The publication's name, normally under 70 characters."),
  url: z.url(),
});
export type BriefContextCitation = z.infer<typeof BriefContextCitationSchema>;

/** A plain-language claim about why this policy has not already happened. */
export const BriefContextPointSchema = z.object({
  text: z
    .string()
    .trim()
    .min(40)
    .describe(
      "A coherent, neutral explanation of one documented barrier, tradeoff, or earlier attempt, in under 420 characters. Do not speculate about motives. Use plain text; emphasize a figure only when needed.",
    ),
  citations: z
    .array(BriefContextCitationSchema)
    .min(1)
    .max(3)
    .describe(
      "Opened research pages that directly support this point. Copy each verified URL exactly.",
    ),
});
export type BriefContextPoint = z.infer<typeof BriefContextPointSchema>;

/** Optional, cited historical context shown as an expandable detail. */
export const BriefContextSchema = z.object({
  summary: z
    .string()
    .trim()
    .min(40)
    .describe(
      "A one- or two-sentence preview, under 250 characters, of the main reason this proposal was not already adopted. State the documented barrier directly; plain text is valid.",
    ),
  points: z
    .array(BriefContextPointSchema)
    .min(1)
    .max(4)
    .describe(
      "Documented earlier attempts, disagreements, constraints, or changed circumstances. The section is omitted unless at least two opened sources support it.",
    ),
});
export type BriefContext = z.infer<typeof BriefContextSchema>;

/** Billion's optional long-form explainer for readers who choose more depth. */
export const BriefDeepDiveSchema = z.object({
  title: z
    .string()
    .trim()
    .min(8)
    .describe(
      "A direct, declarative headline, usually 5–10 words and under 70 characters. State what would change in ordinary language. No bill numbers, unexplained agency acronyms, generic explainers, or manufactured surprise.",
    ),
  dek: z
    .string()
    .trim()
    .min(30)
    .describe(
      "A plain-language preview of what the reader will learn, under 250 characters. State the practical point directly; plain text is valid.",
    ),
  body: z
    .string()
    .trim()
    .min(350)
    .describe(
      "A readable markdown article, normally under 5000 characters, with short paragraphs separated by blank lines, useful subheads, selective bolding, and bullets only where they clarify a list. It may focus on one important question rather than repeat the whole bill brief.",
    ),
});
export type BriefDeepDive = z.infer<typeof BriefDeepDiveSchema>;

/**
 * The model-authored portion of a brief. Everything derivable without an LLM
 * (legal status, timestamps, model version) is added by the pipeline and lives
 * on `BillBriefRecordSchema` instead, so the model is never asked for a fact we
 * already know.
 */
export const BillBriefSchema = z.object({
  // A ready-made drawing for the subject (see visual-library). Optional so
  // briefs written before it stay readable.
  visual: z.enum(VISUAL_KEYS).nullish(),
  headline: z
    .string()
    .trim()
    .min(8)
    .optional()
    .describe(
      "A standalone article headline, normally under 90 characters, naming the specific program, service or action in everyday language for someone with no political or subject knowledge. Naming an unfamiliar technical program is not enough: lead with a recognizable human action, and explain the basic idea in the visible summary. Readers see it before the summary: never assume they know what 'the program', 'the rule', 'this plan' or a percentage refers to. Preserve the source's scope and the denominator of any number; do not narrow renewable energy to solar. No bill number, unexplained acronym, bold markup or promised outcome. This is the article headline, separate from individual provision labels.",
    ),
  summary: z
    .string()
    .trim()
    .min(30)
    .describe(
      `One standalone sentence, at most ${BRIEF_WORDS.summary} words, that makes the headline understandable to someone with no prior political or subject knowledge. Explain what the named program actually does; define an unavoidable technical word where it first appears. Add meaning rather than restating the headline. Do not assume a glossary or extra tap. Preserve proposed-versus-enacted status. Name one change, not a list. Plain text is valid; use at most one short bold span when it helps.`,
    ),
  hook: z
    .string()
    .trim()
    .min(60)
    .describe(
      `A 'What this means for you' paragraph of 2–3 sentences and at most ${BRIEF_WORDS.hook} words. ${SENTENCES} The first sentence states the single biggest concrete change. The next states another major change or the most important limit the text sets. Use "would" for a proposal, but never spend a sentence saying it is a proposal or has not become law: the app shows that. Plain text is valid; use at most two short bold spans when essential, never a whole sentence.`,
    ),
  facts: z
    .array(BriefFactSchema)
    .max(4)
    .describe(
      "Up to four scannable figures. Include only what the source states; an empty list is better than an invented number.",
    ),
  changes: z
    .array(BriefChangeSchema)
    .min(1)
    .max(5)
    .describe(
      "The most consequential provisions, most significant first: rank by how much changes for people, so a new power or rule comes before the penalties that enforce it. Include changes that remove reviews, oversight, reporting, or eligibility — do not fold them into a positive-sounding summary.",
    ),
  affected: z
    .array(BriefAffectedSchema)
    .min(1)
    .max(4)
    .describe("Specific groups on the receiving end of those changes."),
  unknowns: z
    .array(
      z
        .string()
        .trim()
        .min(15)
        .describe(
          `One open question in one sentence of at most ${BRIEF_WORDS.unknown} words. Name the unresolved decision or consequence directly; plain text is valid.`,
        ),
    )
    .min(1)
    .max(3)
    .describe(
      "What the text does not settle: unfunded pieces, undefined terms, delegated decisions, effects the source does not establish.",
    ),
  terms: z
    .array(BriefTermSchema)
    .max(5)
    .describe("Jargon a general reader would stumble on."),
  whyNotBefore: BriefContextSchema.optional().describe(
    "Optional cited historical context answering why this policy was not already implemented. Use only the supplied opened research sources; omit it when the research does not establish a clear answer.",
  ),
  deepDive: BriefDeepDiveSchema.optional().describe(
    "One optional Billion explainer for a reader who wants more depth. Focus on the most important unresolved concept or consequence instead of repeating the entire brief.",
  ),
  reading: z
    .array(BriefReadingSchema)
    .max(4)
    .describe(
      "Optional outside articles discovered and opened by the research loop. Recommend only sources from the supplied verified reading list and copy each URL exactly.",
    ),
});
export type BillBrief = z.infer<typeof BillBriefSchema>;

/**
 * Legal status is derived from the scraped bill status, never asked of the
 * model — it decides whether the UI says a measure "would" or "does" change
 * things, and getting it from a string match is both cheaper and correct.
 * "adopted" is a resolution its chamber, or both chambers, agreed to: it is in
 * effect as a rule or a stated position, but it is not a law.
 */
export const BriefLegalStatusSchema = z.enum([
  "proposed",
  "adopted",
  "enacted",
]);
export type BriefLegalStatus = z.infer<typeof BriefLegalStatusSchema>;

export function legalStatusOf(
  lifecycle: Pick<DerivedBillLifecycle, "status" | "isEnacted">,
): BriefLegalStatus {
  if (lifecycle.isEnacted) return "enacted";
  return lifecycle.status.startsWith("adopted_") ? "adopted" : "proposed";
}

const BriefRecordMetadataSchema = {
  legalStatus: BriefLegalStatusSchema,
  /** Count of quotes that matched the source text verbatim, after verification. */
  verifiedQuotes: z.number().int().min(0),
  generatedAt: z.string(),
  modelVersion: z.string(),
};

/** The official text a brief was written from, and how completely it was read. */
export const BriefSourceSchema = z.object({
  /** The text version's stage code: "ih", "eh", "enr"; "stored" for state text. */
  versionCode: z.string(),
  versionLabel: z.string(),
  /** Hash of the complete sectioned text. A brief is about exactly this text. */
  textHash: z.string(),
  /** How many sections the text has. */
  sections: z.number().int().min(1),
  mode: BillTextModeSchema,
  analysisVersion: z.number().int(),
  /** Locators of parts no model could read. The brief knows nothing about them. */
  unanalysed: z.array(z.string()),
});
export type BriefSource = z.infer<typeof BriefSourceSchema>;

/** A stored brief: model output plus pipeline-owned provenance. */
export const BillBriefRecordSchema = BillBriefSchema.extend({
  version: z.literal(BILL_BRIEF_VERSION),
  source: BriefSourceSchema,
  ...BriefRecordMetadataSchema,
});
export type BillBriefRecord = z.infer<typeof BillBriefRecordSchema>;

/**
 * A brief as a reader is served it: the stored record, or an older shipped
 * shape filled in to match. It keeps the version it was stored under, and
 * `source` is absent before version 9, so a served brief can never pass for a
 * current stored one.
 */
export type ServedBillBrief = Omit<BillBriefRecord, "version" | "source"> & {
  version: number;
  source?: BriefSource;
};

/**
 * A stored brief keeps the legal status it was written under, so a bill signed
 * or a resolution agreed to since then would still read "proposed". The
 * record's current status wins once it moves on. The words stay as written,
 * and `writtenBeforeLaw` or `writtenBeforeAdoption` lets a reader be told so.
 * They are separate flags because app builds that predate "adopted" read
 * `writtenBeforeLaw` as "This is law now".
 */
export function briefWithRecordStatus<
  T extends { legalStatus: BriefLegalStatus },
>(
  brief: T,
  recordStatus: BriefLegalStatus,
): T & { writtenBeforeLaw?: boolean; writtenBeforeAdoption?: boolean } {
  if (brief.legalStatus === recordStatus || recordStatus === "proposed") {
    return brief;
  }
  if (recordStatus === "enacted") {
    return { ...brief, legalStatus: "enacted", writtenBeforeLaw: true };
  }
  return brief.legalStatus === "proposed"
    ? { ...brief, legalStatus: "adopted", writtenBeforeAdoption: true }
    : brief;
}

/** The shape before a brief recorded which text it was written from. */
const BillBriefV8RecordSchema = BillBriefSchema.extend({
  version: z.literal(8),
  ...BriefRecordMetadataSchema,
});

/** The rich brief shape before the opening gained an ultra-short summary. */
const BillBriefV7RecordSchema = BillBriefSchema.omit({ summary: true }).extend({
  version: z.literal(7),
  ...BriefRecordMetadataSchema,
});

/** The rich brief shape before emphasis became a brief-wide contract. */
const BillBriefV6RecordSchema = BillBriefSchema.omit({ summary: true }).extend({
  version: z.literal(6),
  ...BriefRecordMetadataSchema,
});

/** The immediately preceding rich-brief shape, before cited history was added. */
const BillBriefV5RecordSchema = BillBriefSchema.omit({ summary: true }).extend({
  version: z.literal(5),
  ...BriefRecordMetadataSchema,
});

/**
 * The first shipped brief shape. It had optional long-form `sections`, no
 * affected-group takeaway, and no researched reading/history layer.
 */
const BillBriefV1RecordSchema = z.object({
  version: z.literal(1),
  hook: z.string().trim().min(24).max(420),
  facts: z.array(BriefFactSchema).max(4),
  changes: z.array(BriefChangeSchema).min(1).max(5),
  affected: z
    .array(
      z.object({
        group: z.string().trim().min(3).max(52),
        effect: z.string().trim().min(12).max(220),
        direction: z.enum(["gains", "loses", "mixed", "unclear"]),
      }),
    )
    .min(1)
    .max(4),
  unknowns: z.array(z.string().trim().min(15).max(220)).min(1).max(3),
  terms: z.array(BriefTermSchema).max(5),
  sections: z
    .array(
      z.object({
        heading: z.string().trim().min(3).max(60),
        body: z.string().trim().min(120).max(2200),
      }),
    )
    .max(3),
  ...BriefRecordMetadataSchema,
});

function conciseTakeaway(effect: string): string {
  const firstSentence = /^.*?[.!?](?:\s|$)/.exec(effect)?.[0]?.trim();
  const candidate = firstSentence ?? effect;
  if (candidate.length <= 140) return candidate;
  return `${candidate.slice(0, 136).replace(/\s+\S*$/, "")}…`;
}

/** Best-effort one-sentence preview for cached briefs generated before v8. */
function conciseSummary(hook: string): string {
  const firstSentence = /^.*?[.!?](?:\s|$)/.exec(hook)?.[0]?.trim() ?? hook;
  if (firstSentence.length <= 180) return firstSentence;
  return `${firstSentence.slice(0, 176).replace(/\s+\S*$/, "")}…`;
}

/**
 * Parse any brief shape the app has shipped and return the shape the client
 * renders. Older rows are filled in here, at the read boundary, and never
 * written back: the scraper decides separately whether to regenerate them.
 */
export function parseBillBriefRecord(value: unknown): ServedBillBrief | null {
  const current = BillBriefRecordSchema.safeParse(value);
  if (current.success) return current.data;

  const v8 = BillBriefV8RecordSchema.safeParse(value);
  if (v8.success) return v8.data;

  for (const schema of [
    BillBriefV7RecordSchema,
    BillBriefV6RecordSchema,
    BillBriefV5RecordSchema,
  ]) {
    const parsed = schema.safeParse(value);
    if (parsed.success) {
      return { ...parsed.data, summary: conciseSummary(parsed.data.hook) };
    }
  }

  const v1 = BillBriefV1RecordSchema.safeParse(value);
  if (!v1.success) return null;
  const { sections: _legacySections, ...legacy } = v1.data;
  return {
    ...legacy,
    summary: conciseSummary(legacy.hook),
    affected: legacy.affected.map((item) => ({
      ...item,
      takeaway: conciseTakeaway(item.effect),
    })),
    reading: [],
  };
}

/**
 * Whether a stored brief is renderable by the current client, including a
 * shape that can be normalized from an older shipped schema.
 */
export function isUsableBillBrief(value: unknown): boolean {
  return parseBillBriefRecord(value) !== null;
}

/**
 * Whether the scraper can reuse a stored row without regenerating it: the row
 * itself is the current version and was built under the current section
 * analysis. Reads the raw row, so a brief normalized for serving never counts.
 */
export function isCurrentBillBrief(value: unknown): boolean {
  const parsed = BillBriefRecordSchema.safeParse(value);
  // A brief written around unread parts is retried until they are read, so a
  // transient failure never becomes a permanent gap.
  return (
    parsed.success &&
    parsed.data.source.analysisVersion === BILL_ANALYSIS_VERSION &&
    parsed.data.source.unanalysed.length === 0
  );
}
