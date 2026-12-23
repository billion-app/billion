/**
 * Bill Brief generation — turns a bill into the structured document defined in
 * `@acme/validators`, replacing the markdown wall of text as the primary read.
 *
 * The writer never sees a prefix of a bill. `understandBill` hands it a bill
 * read whole (`full`) or, past the full-text budget, notes on every section
 * plus a ranked set of complete sections (`digest`). From there:
 *
 *   1. Structure (LLM). One schema-validated call over that source block, the
 *      CRS summary when there is one, and the research packet.
 *   2. Locate quotes (deterministic). Every quote is looked up in the bill's
 *      sections. What is stored is the official span, the section it sits in
 *      and a locator computed from that position. A quote that is not in the
 *      bill is dropped and its claim kept: a brief may say less than the model
 *      wrote, but it never attributes words to a bill that the bill does not
 *      contain.
 *   3. Lint (deterministic). Loaded phrasing, unexplained jargon, excess
 *      emphasis, a field or sentence past its word limit, or a claim that the
 *      bill is silent on something its text addresses triggers one
 *      regeneration with the offending phrases named. Quotes are exempt from
 *      the framing lint: a source is allowed to be partisan, we are not.
 */
import type { LanguageModel } from "ai";
import {
  APICallError,
  generateText,
  NoObjectGeneratedError,
  Output,
  RetryError,
} from "ai";
import { z } from "zod";

import type {
  BillBrief,
  BillBriefRecord,
  BillLifecycleAction,
  BriefLegalStatus,
  BriefSource,
} from "@acme/validators";
import {
  BILL_ANALYSIS_VERSION,
  BILL_BRIEF_VERSION,
  BillBriefSchema,
  BRIEF_WORDS,
  BriefAffectedSchema,
  BriefChangeKindSchema,
  BriefChangeSchema,
  BriefContextCitationSchema,
  BriefContextPointSchema,
  BriefContextSchema,
  BriefDeepDiveSchema,
  BriefDirectionSchema,
  BriefFactSchema,
  BriefQuoteSchema,
  BriefReaderIntroSchema,
  BriefReadingSchema,
  BriefTermSchema,
  deriveBillLifecycle,
  groundedVisual,
  legalStatusOf,
} from "@acme/validators";

import type {
  BillSection,
  BillSource,
  CompleteUnderstanding,
} from "../../bill-text/index.js";
import type { DualLensSource } from "./text-generation.js";
import {
  clip,
  composeWriterInput,
  findUnsupportedAbsenceClaims,
  groundingFor,
  locateQuote,
} from "../../bill-text/index.js";
import { trackLLMUsage } from "../costs.js";
import { createLogger } from "../log.js";
import { PLAIN_WORDS } from "./plain-words";
import { getGeneratedModelVersion, getStructuredLlm } from "./provider.js";
import { READER_RULES, VISUAL_RULE } from "./reader-rules";
import {
  AIRateLimitError,
  rateLimitHit,
  researchBillContext,
  setRateLimitHit,
} from "./text-generation.js";

const logger = createLogger("ai-brief");

/**
 * Supporting context, not the bill: the official text reaches the writer whole
 * or as section notes. These two are cut to keep the prompt bounded, and the
 * prompt says so when they are, so their end never reads as the bill's end.
 */
const CRS_SUMMARY_MAX = 6_000;
const RESEARCH_NOTES_MAX = 7_000;

function excerptLabel(text: string, max: number): string {
  return text.length > max
    ? ` (EXCERPT: the first ${max.toLocaleString("en-US")} of ${text.length.toLocaleString("en-US")} characters; it continues past this point, so do not treat its end as the end of the bill)`
    : "";
}

/** Attempts at structuring before giving up (each is one LLM call). */
const MAX_ATTEMPTS = 2;

/* ------------------------------------------------------------------ *
 * The generated-output layer.
 *
 * Everything below exists to absorb the ways a provider's JSON differs from the
 * canonical schema without being *wrong*: absent optionals arriving as null,
 * and fields arriving in a neighbouring shape. Each is normalised here and then
 * validated against `BillBriefSchema` before verification and caching, so
 * storage stays strict while generation tolerates transport noise.
 *
 * The rule these share: a recoverable envelope must never cost a brief. Length
 * caps and floors already discarded ~15% of everything generated before they
 * became prompt guidance; these are the same defect wearing different clothes.
 * ------------------------------------------------------------------ */

/**
 * A quote is `{text, section}`, but the model intermittently sends the bare
 * string instead — the exact inverse of what it does to `unknowns` below. 68
 * failures came from this one shape, making it the largest remaining class
 * after the length caps went. The quote text is the part that matters and it is
 * looked up in every section either way, so the missing envelope costs nothing.
 *
 * `section` is the model's citation and only a hint for where to look first.
 * It is carried in `sectionKey` until `locateBriefQuotes` replaces it with the
 * section the quote was actually found in. A model-written `locator` is read
 * and discarded: locators are computed.
 */
export const GeneratedBriefQuoteSchema = z.union([
  z.string().transform((text) => ({ text })),
  z
    .object({
      text: BriefQuoteSchema.shape.text,
      section: z
        .string()
        .trim()
        .nullish()
        .describe(
          'The key of the section this quote was copied from, exactly as it appears in square brackets on that section\'s label line — e.g. "sec-3" or "div-a/title-ii/sec-219".',
        ),
      locator: z.string().nullish(),
    })
    .transform(({ text, section }) => ({
      text,
      ...(section ? { sectionKey: section } : {}),
    })),
]);
/**
 * `unknowns` is a list of plain strings, but the model intermittently wraps
 * each one as `{"text": "..."}` — the shape every *other* list in the brief
 * uses. The content is correct; only the envelope is wrong, and rejecting the
 * whole brief over it lost H.R. 1722 and S. 4766 outright. Unwrap it here,
 * alongside the null-for-absent convention handled below.
 */
const GeneratedUnknownSchema = z
  .union([z.string(), z.object({ text: z.string() })])
  .transform((value) => (typeof value === "string" ? value : value.text));

/**
 * The deep dive is asked for as a list of paragraphs and stored as one markdown
 * body. Asked for the body directly, the local model wrote no line breaks at
 * all: 376 of the 377 deep dives Qwen had written for production by Dec 8,
 * 2026 were one paragraph, some with "**" where a break belonged. A list needs
 * no newline characters.
 */
export const GeneratedDeepDiveSchema = BriefDeepDiveSchema.omit({ body: true })
  .extend({
    paragraphs: z
      .array(z.string().trim().min(1))
      .min(2)
      .describe(
        'The article, one paragraph per item, in order. A subhead is its own item starting with "## ". Use **bold** only around a short phrase, never as a separator.',
      ),
  })
  .transform(({ paragraphs, ...rest }) => ({
    ...rest,
    body: paragraphs.join("\n\n"),
  }));

// Every list cap is dropped here and re-applied by `truncateOverlongLists`
// before canonical validation. Enforcing them at generation time rejects the
// whole brief over one surplus item; enforcing them after lets the surplus item
// be the only thing lost.
const GeneratedBillBriefSchema = BillBriefSchema.extend({
  headline: BillBriefSchema.shape.headline.unwrap(),
  unknowns: z.array(GeneratedUnknownSchema).min(1),
  // Read loosely; `groundedVisual` decides whether the choice is kept.
  visual: z.string().nullish(),
  // `direction` is read loosely so an unrecognised value reaches
  // `coerceAffectedDirections` instead of rejecting the document.
  affected: z
    .array(
      BriefAffectedSchema.omit({ direction: true }).extend({
        direction: z.string(),
      }),
    )
    .min(1),
  terms: z.array(BriefTermSchema),
  reading: z.array(BriefReadingSchema),
  facts: z.array(
    BriefFactSchema.extend({
      note: z.string().trim().nullish(),
      quote: GeneratedBriefQuoteSchema.nullish(),
    }),
  ),
  changes: z
    .array(
      // `kind` is accepted as a free string here and narrowed to the enum by
      // `dropUnrecognisedChangeKinds` below. Validating it inline would reject
      // the whole brief over one invented verb: H.Res. 1174 returned
      // "clarifies" for its fourth change and lost the three valid ones with
      // it. Deliberately not auto-mapped onto the nearest legal value — `kind`
      // is a mechanical claim about what a bill does, and guessing which of the
      // eight the model meant risks mislabelling the provision.
      BriefChangeSchema.omit({ kind: true }).extend({
        kind: z.string(),
        reader: BriefReaderIntroSchema,
        quote: GeneratedBriefQuoteSchema.nullish(),
      }),
    )
    .min(1),
  // `citations` loses its `min(1)` here so an uncited point survives generation
  // and can be dropped individually by `dropUncitedContextPoints`.
  whyNotBefore: BriefContextSchema.extend({
    points: z.array(
      BriefContextPointSchema.extend({
        citations: z.array(BriefContextCitationSchema),
      }),
    ),
  }).nullish(),
  deepDive: GeneratedDeepDiveSchema.nullish(),
});

/**
 * Sections a brief can lose and still be a brief.
 *
 * `hook`, `changes`, `affected` and `unknowns` are the document; the rest are
 * enrichments. Splitting them this way is what lets one malformed citation cost
 * an expandable panel instead of everything.
 *
 * `facts`, `terms` and `reading` are required *keys* whose arrays may be empty,
 * so they are emptied rather than deleted; `whyNotBefore` and `deepDive` are
 * genuinely optional and are removed.
 */
const LOSABLE_SECTIONS = {
  facts: "empty",
  terms: "empty",
  reading: "empty",
  whyNotBefore: "delete",
  deepDive: "delete",
} as const;

/**
 * Validate against the canonical schema, and if only a losable section is at
 * fault, drop that section and keep the brief.
 *
 * Every targeted normaliser above was written after production lost a brief to
 * one specific shape — a bare-string quote, an invented verb, a fourth unknown,
 * an uncited point. Eight of them now, each found the same way. They are worth
 * having, because each preserves *more* than this does: a repaired quote keeps
 * its citation, where this would drop the whole section.
 *
 * But writing one per shape means the corpus finds the next gap before I do,
 * and with thousands of bills unprocessed there is no reason to think the list
 * is finished. This is the backstop underneath them: whatever the model does to
 * an enrichment section, the reader still gets the analysis. Only a failure in
 * the brief's required content can now cost the brief.
 */
/** Keeps a drawing only when the brief's own words mention its subject. */
export function groundBriefVisual<T>(output: T, sourceTitle: string): T {
  if (!output || typeof output !== "object") return output;
  const brief = output as {
    visual?: unknown;
    headline?: unknown;
    summary?: unknown;
    hook?: unknown;
  };
  const words = [sourceTitle, brief.headline, brief.summary, brief.hook]
    .filter((value) => typeof value === "string")
    .join(" ");
  return { ...output, visual: groundedVisual(brief.visual, words) };
}

export function parseBriefWithSectionRecovery(
  value: unknown,
  billNumber: string,
): BillBrief {
  const first = BillBriefSchema.safeParse(value);
  if (first.success) return first.data;

  const broken = new Set(
    first.error.issues
      .map((issue) => String(issue.path[0]))
      .filter((section): section is keyof typeof LOSABLE_SECTIONS =>
        Object.hasOwn(LOSABLE_SECTIONS, section),
      ),
  );

  // Nothing losable is at fault, so the failure is in the brief itself.
  if (broken.size === 0) throw first.error;

  const repaired = { ...(value as Record<string, unknown>) };
  for (const section of broken) {
    if (LOSABLE_SECTIONS[section] === "empty") repaired[section] = [];
    else delete repaired[section];
  }

  const second = BillBriefSchema.safeParse(repaired);
  // The retry can still fail on required content that the first pass reported
  // alongside the losable sections; that failure is the real one.
  if (!second.success) throw second.error;

  logger.warn(
    `Brief for ${billNumber}: dropped unparseable section(s) ` +
      `(${[...broken].join(", ")}) rather than the whole brief`,
  );
  return second.data;
}

/**
 * Fall back to `unclear` when an affected group's direction is not one of the
 * four allowed values.
 *
 * Sibling of `dropUnrecognisedChangeKinds`, and the two are handled differently
 * on purpose. `direction` has a designated "we do not know" member: the schema
 * tells the model to use `unclear` when the text does not settle it. Mapping an
 * unrecognised value onto it is therefore honest rather than a guess — we
 * genuinely do not know what was meant, which is precisely what `unclear`
 * asserts. `kind` has no such member; all eight are positive claims about
 * mechanism, so there is nothing truthful to fall back to and the change is
 * dropped instead.
 *
 * H.R. 1352 returned `"clear"` — an `unclear` with the negation dropped — and
 * lost a complete brief over one of its three affected groups.
 */
export function coerceAffectedDirections(
  value: unknown,
  billNumber: string,
): unknown {
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.affected)) return value;

  const allowed = new Set<string>(BriefDirectionSchema.options);
  const coerced: string[] = [];

  const affected = record.affected.map((group) => {
    if (!group || typeof group !== "object") return group;
    const direction = (group as { direction?: unknown }).direction;
    if (typeof direction === "string" && allowed.has(direction)) return group;
    coerced.push(String(direction));
    return { ...(group as Record<string, unknown>), direction: "unclear" };
  });

  if (coerced.length === 0) return value;
  logger.warn(
    `Brief for ${billNumber}: ${coerced.length} affected direction(s) were ` +
      `unrecognised (${coerced.join(", ")}); recorded as "unclear"`,
  );
  return { ...record, affected };
}

/**
 * Drop historical-context points that arrived with no citations, and the whole
 * section if that leaves nothing.
 *
 * `verifyBriefContext` already does exactly this — it drops uncited points and
 * removes `whyNotBefore` entirely when fewer than two distinct sources survive.
 * But it runs *after* `BillBriefSchema.parse`, and the canonical schema requires
 * `citations.min(1)`, so an uncited point never reaches the layer built to
 * handle it. H.R. 8244 lost a complete brief that way.
 *
 * Same shape of mistake as the quote floor removed in af16f65: a rule enforced
 * one layer too early, where the only available outcome is rejecting everything.
 * `whyNotBefore` is optional, so losing it costs a section the reader may not
 * have opened; losing the brief costs all of it.
 */
export function dropUncitedContextPoints(
  value: unknown,
  billNumber: string,
): unknown {
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  const context = record.whyNotBefore;
  if (!context || typeof context !== "object") return value;

  const points = (context as { points?: unknown }).points;
  if (!Array.isArray(points)) return value;

  const kept = points.filter((point) => {
    const citations =
      point && typeof point === "object"
        ? (point as { citations?: unknown }).citations
        : undefined;
    return Array.isArray(citations) && citations.length > 0;
  });

  if (kept.length === points.length) return value;

  if (kept.length === 0) {
    logger.warn(
      `Brief for ${billNumber}: dropped whyNotBefore — every point arrived uncited`,
    );
    const { whyNotBefore: _dropped, ...rest } = record;
    return rest;
  }

  logger.warn(
    `Brief for ${billNumber}: dropped ${points.length - kept.length} uncited ` +
      `whyNotBefore point(s); kept ${kept.length}`,
  );
  return { ...record, whyNotBefore: { ...context, points: kept } };
}

/**
 * How many items each list in a brief may hold, mirroring the `.max()` calls in
 * `BillBriefSchema`.
 *
 * Duplicated deliberately rather than introspected out of the zod schema, which
 * is not a stable API. Drift is safe in the only direction it matters: if a cap
 * here is looser than the canonical one, the brief is rejected exactly as it is
 * today, so a stale entry costs a log line and never bad data.
 */
const LIST_CAPS: Record<string, number> = {
  facts: 4,
  changes: 5,
  affected: 4,
  unknowns: 3,
  terms: 5,
  reading: 4,
};

/**
 * Trim lists the model over-filled.
 *
 * `fcf4e4e` moved every *character* cap into prompt guidance but left array
 * cardinality alone, on the reasoning that list length is structural — it
 * shapes the UI — rather than stylistic. That distinction does not survive
 * contact with the failure it causes: S. 4238 returned four `unknowns` against
 * a maximum of three and lost a complete brief over the fourth one.
 *
 * Truncation is safe here in a way that `kind` was not. These are independent
 * list entries, the field descriptions already say "up to N", and the model
 * orders them most significant first, so the items dropped are the ones it
 * ranked last. Nothing has to be guessed.
 */
export function truncateOverlongLists(
  value: unknown,
  billNumber: string,
): unknown {
  if (!value || typeof value !== "object") return value;
  const record = { ...(value as Record<string, unknown>) };
  const trimmed: string[] = [];

  for (const [key, cap] of Object.entries(LIST_CAPS)) {
    const list = record[key];
    if (!Array.isArray(list) || list.length <= cap) continue;
    trimmed.push(`${key} ${list.length}→${cap}`);
    record[key] = list.slice(0, cap);
  }

  if (trimmed.length === 0) return value;
  logger.warn(
    `Brief for ${billNumber}: trimmed over-long list(s) (${trimmed.join(", ")})`,
  );
  return record;
}

/**
 * Remove changes whose `kind` is not one of the eight mechanical verbs.
 *
 * Follows the same rule as `locateBriefQuotes`: drop the part that cannot be
 * trusted and keep the rest, because deleting the surrounding analysis is the
 * larger loss. A brief that lists four provisions instead of five is still
 * useful and still true; one that fails to exist is neither.
 *
 * If every change is dropped the caller's `BillBriefSchema.parse` fails on the
 * `min(1)`, which is the right outcome — a brief with nothing in "What would
 * change" has no reason to be stored.
 */
export function dropUnrecognisedChangeKinds(
  value: unknown,
  billNumber: string,
): unknown {
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.changes)) return value;

  const allowed = new Set<string>(BriefChangeKindSchema.options);
  const kept: unknown[] = [];
  const dropped: string[] = [];

  for (const change of record.changes) {
    const kind =
      change && typeof change === "object"
        ? (change as { kind?: unknown }).kind
        : undefined;
    if (typeof kind === "string" && allowed.has(kind)) {
      kept.push(change);
      continue;
    }
    dropped.push(String(kind));
  }

  if (dropped.length === 0) return value;
  logger.warn(
    `Brief for ${billNumber}: dropped ${dropped.length} change(s) with an ` +
      `unrecognised kind (${dropped.join(", ")}); kept ${kept.length}`,
  );
  return { ...record, changes: kept };
}

function withoutNulls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutNulls);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, child]) => child !== null)
      .map(([key, child]) => [key, withoutNulls(child)]),
  );
}

/**
 * `NoObjectGeneratedError` carries the raw completion and the underlying Zod
 * issues, but its `message` is the useless constant "response did not match
 * schema". Surface which field actually failed, otherwise a schema-shaped
 * failure is indistinguishable from a truncated one in the logs.
 */
function describeStructuringFailure(error: unknown): string {
  if (!NoObjectGeneratedError.isInstance(error)) return String(error);
  const issues =
    error.cause instanceof z.ZodError
      ? error.cause.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; ")
      : String(error.cause);
  return `${error.message} | issues: ${issues} | rawChars: ${error.text?.length ?? 0}`;
}

function isRateLimitError(error: unknown): boolean {
  if (error instanceof APICallError) return error.statusCode === 429;
  if (error instanceof RetryError) return isRateLimitError(error.lastError);
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("rate limit") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota")
  );
}

/* ------------------------------------------------------------------ *
 * Step 2 — quote location
 * ------------------------------------------------------------------ */

export interface QuoteVerification {
  brief: BillBrief;
  /** Quotes found in the bill and kept. */
  verified: number;
  /** Quotes that are not in the bill and were stripped from the brief. */
  dropped: string[];
}

/**
 * Find every quote in the bill's sections and store what the bill says: the
 * official span, the section it was found in, and a locator computed from that
 * position. The model's own citation is only where the search starts.
 *
 * A quote that is nowhere in the bill is stripped and its claim kept — losing a
 * citation makes a point weaker, but deleting the point would let a bad quote
 * silently remove real analysis.
 */
export function locateBriefQuotes(
  brief: BillBrief,
  sections: readonly BillSection[],
): QuoteVerification {
  let verified = 0;
  const dropped: string[] = [];

  const locate = <T extends { quote?: BillBrief["facts"][number]["quote"] }>(
    item: T,
  ): T => {
    if (!item.quote) return item;
    const found = locateQuote(sections, item.quote.text, item.quote.sectionKey);
    if (!found) {
      dropped.push(item.quote.text);
      const { quote: _dropped, ...rest } = item;
      return rest as T;
    }
    verified++;
    return {
      ...item,
      quote: {
        text: found.text,
        locator: found.locator,
        sectionKey: found.sectionKey,
      },
    };
  };

  return {
    brief: {
      ...brief,
      facts: brief.facts.map(locate),
      changes: brief.changes.map(locate),
    },
    verified,
    dropped,
  };
}

/**
 * Phrases anywhere in the brief's own prose that say the bill is silent on
 * penalties, funding, deadlines or its effective date although the complete
 * text mentions that topic. This is how H.R. 7008's brief came to say the bill
 * set no penalties: they were past the point where its text was cut.
 */
export function findAbsenceClaims(
  brief: BillBrief,
  source: BillSource,
): string[] {
  return findUnsupportedAbsenceClaims(readerFacingProse(brief), source);
}

/**
 * What ships when a contradicted absence claim survives the retry: each
 * offending fact tile is removed, and each offending unknown is removed
 * provided one that does not offend remains. A brief needs at least one
 * unknown, so when all of them offend they are kept.
 *
 * In running prose the offending sentence is cut when others remain. A
 * one-sentence "before" that is the claim itself, such as SB 27's "Current
 * law sets no specific penalty", says instead that today's rule is not
 * covered: the bill adds a penalty section and never shows the old one.
 * Any other one-sentence field is kept and the caller's warning is the record.
 */
export function dropContradictedClaims(
  brief: BillBrief,
  source: BillSource,
): BillBrief {
  const contradicts = (texts: string[]) =>
    findUnsupportedAbsenceClaims(texts, source).length > 0;
  const facts = brief.facts.filter(
    (fact) => !contradicts([`${fact.label}: ${fact.value}`, fact.note ?? ""]),
  );
  const unknowns = brief.unknowns.filter((unknown) => !contradicts([unknown]));
  const cut = (text: string) => {
    const sentences = text.split(SENTENCE_BREAK);
    const kept = sentences.filter((sentence) => !contradicts([sentence]));
    return kept.length > 0 && kept.length < sentences.length
      ? kept.join(" ")
      : text;
  };
  const cutBody = (body: string) =>
    body
      .split(/\n{2,}/u)
      .map((paragraph) =>
        paragraph.startsWith("#") ? paragraph : cut(paragraph),
      )
      .join("\n\n");
  return {
    ...brief,
    hook: cut(brief.hook),
    facts,
    changes: brief.changes.map((change) => {
      const before = cut(change.before);
      return {
        ...change,
        before: contradicts([before]) ? BEFORE_NOT_COVERED : before,
        after: cut(change.after),
        ...(change.reader
          ? {
              reader: {
                ...change.reader,
                answer: cut(change.reader.answer),
              },
            }
          : {}),
      };
    }),
    affected: brief.affected.map((group) => ({
      ...group,
      effect: cut(group.effect),
    })),
    unknowns: unknowns.length > 0 ? unknowns : brief.unknowns,
    ...(brief.deepDive
      ? { deepDive: { ...brief.deepDive, body: cutBody(brief.deepDive.body) } }
      : {}),
  };
}

/** Sentence boundaries that keep emphasis markers with their sentence. */
const SENTENCE_BREAK = /(?<=[.!?])\s+(?=[A-Z0-9"“(*])/u;

/** True of any bill: the brief does not cover the rule today. */
export const BEFORE_NOT_COVERED = "Today's rule on this is not covered here.";

function comparableUrl(value: string): string {
  try {
    const url = new URL(value);
    url.hash = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return value.replace(/\/$/, "");
  }
}

/**
 * A model may summarize a researched page, but it may not create the link.
 * Keep only URLs surfaced by the agentic search loop and replace cosmetic URL
 * variations with the exact researched URL.
 */
export function verifyBriefReading(
  brief: BillBrief,
  sources: readonly DualLensSource[],
): BillBrief {
  const verified = new Map(
    sources.map((source) => [comparableUrl(source.url), source.url]),
  );
  return {
    ...brief,
    reading: brief.reading.flatMap((item) => {
      const url = verified.get(comparableUrl(item.url));
      return url ? [{ ...item, url }] : [];
    }),
  };
}

/**
 * Historical context may use only pages the research agent successfully
 * opened. Keep exact researched URLs, remove invented citations, and omit the
 * entire section unless at least two distinct sources remain.
 *
 * Both drop paths are logged. This is the filter that decides whether a reader
 * ever sees `whyNotBefore`, and it used to drop the section without a trace,
 * which made a legitimate editorial bar indistinguishable from a citation
 * matching bug: only ~11% of briefs carry the section, and nothing recorded
 * whether the rest were never written or written and then discarded here. The
 * counts name which one it was — `unverifiable` rising while the model keeps
 * emitting points means the URLs are real but absent from `sources`, not that
 * the history is unsupported.
 */
export function verifyBriefContext(
  brief: BillBrief,
  sources: readonly DualLensSource[],
  billNumber: string,
): BillBrief {
  if (!brief.whyNotBefore) return brief;

  const verified = new Map(
    sources.map((source) => [comparableUrl(source.url), source.url]),
  );
  const offered = brief.whyNotBefore.points;
  let unverifiable = 0;
  const points = offered.flatMap((point) => {
    const citations = point.citations.flatMap((citation) => {
      const url = verified.get(comparableUrl(citation.url));
      if (!url) unverifiable += 1;
      return url ? [{ ...citation, url }] : [];
    });
    return citations.length > 0 ? [{ ...point, citations }] : [];
  });
  const distinctSources = new Set(
    points.flatMap((point) => point.citations.map((citation) => citation.url)),
  );

  if (points.length === 0 || distinctSources.size < 2) {
    const reason =
      points.length === 0
        ? "every point lost all of its citations"
        : `only ${distinctSources.size} distinct verified source(s), needs 2`;
    logger.warn(
      `Brief for ${billNumber}: dropped whyNotBefore — ${reason} ` +
        `(${offered.length} point(s) offered, ${points.length} survived, ` +
        `${unverifiable} citation(s) not among ${sources.length} researched source(s))`,
    );
    const { whyNotBefore: _dropped, ...rest } = brief;
    return rest;
  }

  if (unverifiable > 0) {
    logger.warn(
      `Brief for ${billNumber}: kept whyNotBefore but dropped ${unverifiable} ` +
        `unverifiable citation(s); ${points.length}/${offered.length} point(s) survived`,
    );
  }

  return {
    ...brief,
    whyNotBefore: {
      summary: brief.whyNotBefore.summary,
      points,
    },
  };
}

/* ------------------------------------------------------------------ *
 * Step 3 — framing lint
 * ------------------------------------------------------------------ */

/**
 * Phrasing that carries a verdict rather than a fact. These are the terms that
 * make an explainer read as an endorsement or an attack — most are borrowed
 * from press-release and attack-ad vocabulary on both sides. The article prompt
 * already warns against several ("cuts red tape", "streamlines"); this catches
 * the cases where the model warns itself and then does it anyway.
 *
 * Word-boundary matched, and never applied to quoted source text.
 */
const LOADED_PHRASES = [
  "common ?sense",
  "cuts? red tape",
  "red tape",
  "job[- ]killing",
  "job[- ]creating",
  "radical",
  "extreme",
  "extremist",
  "reckless",
  "dangerous",
  "landmark",
  "historic",
  "much[- ]needed",
  "long overdue",
  "war on",
  "handout",
  "giveaway",
  "power grab",
  "sensible",
  "burdensome",
  "bloated",
  "wasteful",
  "special interests",
  "slashes",
  "guts",
  "crackdown",
];

// A word inside a hyphenated description ("dangerous-disease cases") is not
// a verdict, so a phrase followed by a hyphen does not count.
const LOADED_PATTERN = new RegExp(
  `\\b(?:${LOADED_PHRASES.join("|")})\\b(?!-)`,
  "gi",
);

/**
 * Prose fields the model authored. Quotes are excluded on purpose: a bill or a
 * sponsor is free to call something "common sense", and reproducing that
 * verbatim is reporting, not editorializing.
 */
function authoredProse(brief: BillBrief): string[] {
  return [
    brief.headline ?? "",
    brief.summary,
    brief.hook,
    ...brief.facts.flatMap((f) => [f.label, f.value, f.note ?? ""]),
    ...brief.changes.flatMap((c) => [
      c.title,
      c.before,
      c.after,
      ...(c.reader
        ? [c.reader.summary, c.reader.question, c.reader.answer]
        : []),
    ]),
    ...brief.affected.flatMap((a) => [a.group, a.takeaway, a.effect]),
    ...brief.unknowns,
    ...brief.terms.flatMap((t) => [t.term, t.plain]),
    ...(brief.whyNotBefore
      ? [
          brief.whyNotBefore.summary,
          ...brief.whyNotBefore.points.map((point) => point.text),
        ]
      : []),
    ...(brief.deepDive
      ? [brief.deepDive.title, brief.deepDive.dek, brief.deepDive.body]
      : []),
    ...brief.reading.flatMap((item) => [
      item.title,
      item.publisher,
      item.whyRead,
    ]),
  ];
}

/**
 * Loaded phrases used in the model's own voice, deduped and lowercased. A
 * phrase the bill itself uses is the bill's word, not a verdict: AB 1 says
 * "dangerous" five times about AI incidents.
 */
export function findLoadedLanguage(
  brief: BillBrief,
  source?: BillSource,
): string[] {
  const billText = source?.sections.map((s) => s.text).join(" ") ?? "";
  const hits = new Set<string>();
  for (const field of authoredProse(brief)) {
    for (const match of field.matchAll(LOADED_PATTERN)) {
      const phrase = match[0].toLowerCase();
      if (!new RegExp(`\\b${phrase}\\b`, "iu").test(billText)) hits.add(phrase);
    }
  }
  return [...hits];
}

/**
 * Policy terms that often survive a "plain language" rewrite while remaining
 * opaque to a general reader. A term may appear when the brief explicitly
 * defines it up front; otherwise the generator gets one retry with the exact
 * phrases named.
 */
const JARGON_RULES = [
  {
    label: "funding horizon",
    pattern: /\bfunding horizon\b/gi,
  },
  {
    label: "discretionary grant",
    pattern: /\bdiscretionary (?:federal )?grants?\b/gi,
    term: "discretionary grant",
  },
  {
    label: "reauthorization",
    pattern: /\breauthoriz(?:e|es|ed|ing|ation)\b/gi,
    term: "reauthorization",
  },
  {
    label: "appropriation",
    pattern: /\bappropriat(?:e|es|ed|ing|ion|ions)\b/gi,
    term: "appropriation",
  },
  {
    label: "authorization",
    pattern: /\bauthoriz(?:e|es|ed|ing|ation)\b/gi,
    term: "authorization",
  },
  {
    label: "formula funding",
    pattern: /\bformula funding\b/gi,
    term: "formula funding",
  },
  {
    label: "allocation formula",
    pattern: /\ballocation formula\b/gi,
    term: "allocation formula",
  },
  {
    label: "transit capital",
    pattern: /\btransit capital\b/gi,
    term: "transit capital",
  },
  {
    label: "affirmative consent",
    pattern: /\baffirmative consent\b/gi,
    term: "affirmative consent",
  },
  {
    label: "preemption",
    pattern: /\bpreempt(?:s|ed|ing|ion)?\b/gi,
    term: "preemption",
  },
  {
    label: "sector-specific",
    pattern: /\bsector-specific\b/gi,
    term: "sector-specific",
  },
  {
    label: "compliance costs",
    pattern: /\bcompliance (?:costs?|obligations?)\b/gi,
    term: "compliance",
  },
] as const;

function readerFacingProse(brief: BillBrief): string[] {
  return [
    brief.headline ?? "",
    brief.summary,
    brief.hook,
    ...brief.facts.flatMap((f) => [`${f.label}: ${f.value}`, f.note ?? ""]),
    ...brief.changes.flatMap((c) => [
      c.title,
      c.before,
      c.after,
      ...(c.reader
        ? [c.reader.summary, c.reader.question, c.reader.answer]
        : []),
    ]),
    ...brief.affected.flatMap((a) => [a.group, a.takeaway, a.effect]),
    ...brief.unknowns,
    ...(brief.whyNotBefore
      ? [
          brief.whyNotBefore.summary,
          ...brief.whyNotBefore.points.map((point) => point.text),
        ]
      : []),
    ...(brief.deepDive
      ? [brief.deepDive.title, brief.deepDive.dek, brief.deepDive.body]
      : []),
    ...brief.reading.flatMap((item) => [
      item.title,
      item.publisher,
      item.whyRead,
    ]),
  ];
}

/** Untranslated policy jargon in reader-facing fields, deduped. */
export function findUnexplainedJargon(brief: BillBrief): string[] {
  const definedTerms = brief.terms.map((entry) => entry.term.toLowerCase());
  const hits = new Set<string>();

  for (const rule of JARGON_RULES) {
    if (
      "term" in rule &&
      definedTerms.some((term) => term.includes(rule.term))
    ) {
      continue;
    }
    for (const field of readerFacingProse(brief)) {
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(field)) {
        hits.add(rule.label);
        break;
      }
    }
  }

  const own = readerFacingProse({ ...brief, reading: [] });
  for (const { word, pattern } of PLAIN_WORDS) {
    if (definedTerms.some((term) => term.includes(word))) continue;
    if (own.some((field) => pattern.test(field))) hits.add(word);
  }

  return [...hits];
}

/** Excess emphasis is an editorial defect; plain text is valid. Source
 * quotations and long-form paragraphs are deliberately outside this check.
 */
export function findOveremphasis(brief: BillBrief): string[] {
  const fields: { label: string; value: string; allowed: number }[] = [
    { label: "headline", value: brief.headline ?? "", allowed: 0 },
    { label: "summary", value: brief.summary, allowed: 1 },
    { label: "hook", value: brief.hook, allowed: 2 },
    ...brief.changes.flatMap((item, index) => [
      { label: `changes[${index}].before`, value: item.before, allowed: 1 },
      { label: `changes[${index}].after`, value: item.after, allowed: 1 },
      ...(item.reader
        ? [
            {
              label: `changes[${index}].reader.summary`,
              value: item.reader.summary,
              allowed: 1,
            },
            {
              label: `changes[${index}].reader.question`,
              value: item.reader.question,
              allowed: 0,
            },
            {
              label: `changes[${index}].reader.answer`,
              value: item.reader.answer,
              allowed: 1,
            },
          ]
        : []),
    ]),
    ...brief.affected.flatMap((item, index) => [
      {
        label: `affected[${index}].takeaway`,
        value: item.takeaway,
        allowed: 1,
      },
      { label: `affected[${index}].effect`, value: item.effect, allowed: 1 },
    ]),
    ...brief.unknowns.map((value, index) => ({
      label: `unknowns[${index}]`,
      value,
      allowed: 1,
    })),
  ];
  return fields
    .filter(
      ({ value, allowed }) =>
        [...value.matchAll(/\*\*[^*\n]+\*\*/g)].length > allowed,
    )
    .map(({ label }) => label);
}

/** Words as a reader counts them; emphasis markers are not words. */
function countWords(text: string): number {
  return text.replaceAll("**", "").split(/\s+/u).filter(Boolean).length;
}

/**
 * Sentences in a short field. A full stop inside a number, an initial or an
 * abbreviation such as "U.S." is not followed by a space and a capital, so it
 * does not split.
 */
function splitSentences(text: string): string[] {
  return text
    .replaceAll("**", "")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/u)
    .filter((sentence) => sentence.trim().length > 0);
}

/**
 * A sentence whose only content is the record's legal status. The app shows
 * status on every page, and "would" already carries it, so the sentence is
 * filler. AB 1's hook ended "It is a proposal only and has not become law."
 */
const STATUS_FILLER =
  /^(?:it|this|the (?:bill|proposal|measure))(?: is| remains)?(?: only)?(?: a proposal(?: only)?)?(?:,| and)?(?: (?:it )?(?:has not|hasn't|is not|isn't) (?:yet )?(?:become |been )?(?:law|passed|signed|enacted))?\.$/iu;

/**
 * A sentence that opens on its verb, such as "Would face the same ban." It
 * reads as clipped, and a reader cannot tell who acts. Old and new prompts
 * both wrote about one per bill, mostly in group takeaways.
 */
const SUBJECTLESS =
  /^(?:would|could|must|will|can|may|might|should|shall)\b(?:\s+\S+){0,2}/iu;

/**
 * Fields that run past `BRIEF_WORDS`, each named with what to fix. A brief
 * with any of them is rewritten once, like the other copy checks. A brief
 * that still runs long after the rewrite is kept: the limits never reject one.
 */
/**
 * A measure already in effect is described in the present tense. "Would" in
 * the fields a reader sees first reads as a proposal; the unknowns may still
 * ask how something would work.
 */
export function findConditionalTense(
  brief: BillBrief,
  legalStatus: BriefLegalStatus,
): string[] {
  if (legalStatus === "proposed") return [];
  const fields: [string, string | undefined][] = [
    ["headline", brief.headline],
    ["summary", brief.summary],
    ["hook", brief.hook],
    ...brief.changes.flatMap(
      (change, index): [string, string | undefined][] => [
        [`changes[${index}].title`, change.title],
        [`changes[${index}].after`, change.after],
        [`changes[${index}].reader.summary`, change.reader?.summary],
      ],
    ),
    ...brief.affected.map((group, index): [string, string] => [
      `affected[${index}].takeaway`,
      group.takeaway,
    ]),
  ];
  return fields
    .filter(([, value]) => value && /\bwould\b/i.test(value))
    .map(
      ([label]) =>
        `${label} says "would", but this measure is ${legalStatus === "adopted" ? "an adopted resolution" : "enacted law"}; write it in the present tense`,
    );
}

export function findWordiness(brief: BillBrief): string[] {
  const fields: { label: string; value: string; limit: number }[] = [
    { label: "summary", value: brief.summary, limit: BRIEF_WORDS.summary },
    { label: "hook", value: brief.hook, limit: BRIEF_WORDS.hook },
    ...brief.changes.flatMap((change, index) => [
      {
        label: `changes[${index}].title`,
        value: change.title,
        limit: BRIEF_WORDS.changeTitle,
      },
      {
        label: `changes[${index}].before`,
        value: change.before,
        limit: BRIEF_WORDS.before,
      },
      {
        label: `changes[${index}].after`,
        value: change.after,
        limit: BRIEF_WORDS.after,
      },
      ...(change.reader
        ? [
            {
              label: `changes[${index}].reader.summary`,
              value: change.reader.summary,
              limit: BRIEF_WORDS.readerSummary,
            },
            {
              label: `changes[${index}].reader.answer`,
              value: change.reader.answer,
              limit: BRIEF_WORDS.readerAnswer,
            },
          ]
        : []),
    ]),
    ...brief.affected.flatMap((group, index) => [
      {
        label: `affected[${index}].takeaway`,
        value: group.takeaway,
        limit: BRIEF_WORDS.takeaway,
      },
      {
        label: `affected[${index}].effect`,
        value: group.effect,
        limit: BRIEF_WORDS.effect,
      },
    ]),
    ...brief.unknowns.map((value, index) => ({
      label: `unknowns[${index}]`,
      value,
      limit: BRIEF_WORDS.unknown,
    })),
  ];

  return fields.flatMap(({ label, value, limit }) => {
    const found: string[] = [];
    const words = countWords(value);
    if (words > limit)
      found.push(`${label} has ${words} words (limit ${limit})`);
    const sentences = splitSentences(value);
    const longest = Math.max(0, ...sentences.map(countWords));
    if (longest > BRIEF_WORDS.sentenceMax) {
      found.push(
        `${label} has a ${longest}-word sentence (limit ${BRIEF_WORDS.sentence})`,
      );
    }
    if (label.endsWith(".reader.answer")) {
      for (const [, phrase = ""] of value.matchAll(/\*\*([^*\n]+)\*\*/g)) {
        const bolded = countWords(phrase);
        if (bolded > BRIEF_WORDS.answerBold)
          found.push(
            `${label} bolds ${bolded} words (limit ${BRIEF_WORDS.answerBold}): bold only the answering phrase`,
          );
      }
    }
    for (const sentence of sentences) {
      const opening = SUBJECTLESS.exec(sentence.trim());
      if (opening) {
        found.push(
          `${label} starts a sentence without saying who: "${opening[0]}…"`,
        );
      }
      if (STATUS_FILLER.test(sentence.trim())) {
        found.push(
          `${label} spends a sentence on legal status: "${sentence.trim()}"`,
        );
      }
    }
    return found;
  });
}

/**
 * Nouns a writer swaps for one another when it means the same people. AB 1's
 * December 2026 draft called the state's embedded evaluators "monitors" in its
 * titles and "evaluators" in its answers, which reads as two different groups.
 */
const ROLE_SYNONYMS = [
  "inspector",
  "monitor",
  "evaluator",
  "auditor",
  "examiner",
  "overseer",
  "reviewer",
] as const;

type RoleNoun = (typeof ROLE_SYNONYMS)[number];

/**
 * A role word used as a noun: plural, or after an article or determiner with
 * at most one describing word between. "To monitor" and "and monitor" are
 * verbs and do not count; AB 1's text uses "monitor" only that way.
 */
function roleNounPattern(noun: RoleNoun): RegExp {
  return new RegExp(
    `\\b(?:${noun}s|(?:a|an|the|each|any|every|such|its|their|one|no|these|those)\\s+(?:(?!to\\b)[\\w-]+\\s+)?${noun})\\b`,
    "giu",
  );
}

function roleNounCounts(texts: readonly string[]): Map<RoleNoun, number> {
  const counts = new Map<RoleNoun, number>();
  for (const noun of ROLE_SYNONYMS) {
    const pattern = roleNounPattern(noun);
    const found = texts.reduce(
      (sum, text) => sum + [...text.matchAll(pattern)].length,
      0,
    );
    if (found > 0) counts.set(noun, found);
  }
  return counts;
}

/**
 * The bill's own word for the role the brief renames, when the bill clearly
 * has one: at least 10 noun uses and five times any other role noun. AB 1
 * says "evaluator" 92 times and "auditor" twice.
 */
function sourceRoleNoun(source: BillSource): {
  noun: RoleNoun | null;
  nouns: ReadonlySet<RoleNoun>;
} {
  const counts = [
    ...roleNounCounts(
      source.sections.filter((s) => s.kind !== "toc").map((s) => s.text),
    ),
  ].sort((a, b) => b[1] - a[1]);
  const [top, next] = counts;
  const nouns = new Set(counts.map(([noun]) => noun));
  return top && top[1] >= 10 && (!next || top[1] >= next[1] * 5)
    ? { noun: top[0], nouns }
    : { noun: null, nouns };
}

/**
 * Role words the brief uses for one group: the words the bill never uses as
 * nouns, plus the bill's main word when the brief uses it too. A word the bill
 * uses as a noun of its own, such as AB 1's "auditors", is a separate group.
 */
function driftingRoles(brief: BillBrief, source: BillSource): RoleNoun[] {
  const used = [...roleNounCounts(authoredProse(brief)).keys()];
  const { noun: main, nouns } = sourceRoleNoun(source);
  const invented = used.filter((noun) => !nouns.has(noun));
  if (invented.length === 0) return [];
  const fromBill = used.filter((noun) => nouns.has(noun));
  const anchor =
    main && used.includes(main)
      ? [main]
      : fromBill.length === 1
        ? fromBill
        : [];
  const drifting = [...anchor, ...invented];
  return drifting.length > 1 ? drifting : [];
}

/**
 * A role named two ways across the brief, such as "monitors" and "evaluators".
 * The retry asks for one plain name; `unifyRoleNames` settles what remains.
 */
export function findNameDrift(brief: BillBrief, source: BillSource): string[] {
  const drifting = driftingRoles(brief, source);
  return drifting.length > 1
    ? [
        `the brief calls one role ${drifting.map((noun) => `"${noun}"`).join(" and ")}: use one plain name in every field, including before, after, answers and the deepDive`,
      ]
    : [];
}

function renameRole(text: string, from: RoleNoun, to: RoleNoun): string {
  return text.replace(roleNounPattern(from), (match) => {
    const plural = match.toLowerCase().endsWith(`${from}s`);
    const start = match.length - from.length - (plural ? 1 : 0);
    const word = match.slice(start);
    const capital = word[0] === word[0]?.toUpperCase();
    const replaced =
      (capital ? to[0]!.toUpperCase() + to.slice(1) : to) + (plural ? "s" : "");
    const prefix = match
      .slice(0, start)
      .replace(/\b(a|an)(\s+)$/iu, (_, article: string, space: string) => {
        const an = /^[aeiou]/iu.test(to);
        const fixed = an ? "an" : "a";
        return (
          (article[0] === "A"
            ? fixed[0]!.toUpperCase() + fixed.slice(1)
            : fixed) + space
        );
      });
    return prefix + replaced;
  });
}

/**
 * One name for one role. When the brief still calls the same people by two
 * words after its retry, and the bill clearly uses one of them, the words the
 * bill never uses as nouns become the bill's word. Quotes and the official
 * term a glossary entry names are left as written.
 */
export function unifyRoleNames(
  brief: BillBrief,
  source: BillSource,
): BillBrief {
  const drifting = driftingRoles(brief, source);
  const { noun: target, nouns } = sourceRoleNoun(source);
  if (drifting.length < 2 || !target || !drifting.includes(target)) {
    return brief;
  }
  const renamed = drifting.filter(
    (noun) => noun !== target && !nouns.has(noun),
  );
  const rename = (text: string) =>
    renamed.reduce((out, noun) => renameRole(out, noun, target), text);
  return mapAuthoredProse(brief, rename);
}

/** Rewrites the prose `authoredProse` reads, except a term's official name. */
function mapAuthoredProse(
  brief: BillBrief,
  rewrite: (text: string) => string,
): BillBrief {
  return {
    ...brief,
    headline:
      brief.headline === undefined ? undefined : rewrite(brief.headline),
    summary: rewrite(brief.summary),
    hook: rewrite(brief.hook),
    facts: brief.facts.map((fact) => ({
      ...fact,
      label: rewrite(fact.label),
      value: rewrite(fact.value),
      ...(fact.note === undefined ? {} : { note: rewrite(fact.note) }),
    })),
    changes: brief.changes.map((change) => ({
      ...change,
      title: rewrite(change.title),
      before: rewrite(change.before),
      after: rewrite(change.after),
      ...(change.reader
        ? {
            reader: {
              ...change.reader,
              summary: rewrite(change.reader.summary),
              question: rewrite(change.reader.question),
              answer: rewrite(change.reader.answer),
            },
          }
        : {}),
    })),
    affected: brief.affected.map((group) => ({
      ...group,
      group: rewrite(group.group),
      takeaway: rewrite(group.takeaway),
      effect: rewrite(group.effect),
    })),
    unknowns: brief.unknowns.map(rewrite),
    terms: brief.terms.map((term) => ({ ...term, plain: rewrite(term.plain) })),
    ...(brief.whyNotBefore
      ? {
          whyNotBefore: {
            ...brief.whyNotBefore,
            summary: rewrite(brief.whyNotBefore.summary),
            points: brief.whyNotBefore.points.map((point) => ({
              ...point,
              text: rewrite(point.text),
            })),
          },
        }
      : {}),
    ...(brief.deepDive
      ? {
          deepDive: {
            ...brief.deepDive,
            title: rewrite(brief.deepDive.title),
            dek: rewrite(brief.deepDive.dek),
            body: rewrite(brief.deepDive.body),
          },
        }
      : {}),
    reading: brief.reading.map((item) => ({
      ...item,
      whyRead: rewrite(item.whyRead),
    })),
  };
}

/**
 * A takeaway that still opens on its verb after the retry ("Would need to
 * publish reports.") gets the pronoun for the group named right above it:
 * "They" for a plural name such as "Large AI companies" or "Death-row
 * prisoners in state custody", and "It" for "the Office of Emergency Services".
 */
export function giveTakeawaysASubject(brief: BillBrief): BillBrief {
  return {
    ...brief,
    affected: brief.affected.map((group) => {
      if (!SUBJECTLESS.test(group.takeaway)) return group;
      const pronoun = isPluralGroup(group.group) ? "They" : "It";
      return {
        ...group,
        takeaway: `${pronoun} ${group.takeaway[0]!.toLowerCase()}${group.takeaway.slice(1)}`,
      };
    }),
  };
}

/**
 * Whether a group's name is plural, read from its head noun: the last word
 * before a phrase such as "in state custody" or "of Emergency Services".
 */
function isPluralGroup(name: string): boolean {
  const head =
    name
      .split(
        /\s+(?:in|of|who|with|near|that|under|on|at|for|from|using|whose|as)\s+/iu,
      )[0]!
      .trim()
      .split(/\s+/u)
      .at(-1) ?? "";
  return (
    /[^s]s$/iu.test(head) || /^(?:people|children|staff|police)$/iu.test(head)
  );
}

/**
 * An answer whose bold still covers a list after the retry loses that bold:
 * plain text is valid, a bolded list is not a key phrase.
 */
export function trimAnswerBold(brief: BillBrief): BillBrief {
  const trim = (answer: string) =>
    answer.replace(/\*\*([^*\n]+)\*\*/g, (span, phrase: string) =>
      countWords(phrase) > BRIEF_WORDS.answerBold ? phrase : span,
    );
  return {
    ...brief,
    changes: brief.changes.map((change) =>
      change.reader
        ? {
            ...change,
            reader: { ...change.reader, answer: trim(change.reader.answer) },
          }
        : change,
    ),
  };
}

/* ------------------------------------------------------------------ *
 * Step 1 — structuring
 * ------------------------------------------------------------------ */

/**
 * Derive legal status from the scraped status string rather than asking the
 * model. This drives whether the UI frames changes as "would" or "does", so a
 * string match beats an inference we would have to trust.
 */
export function deriveLegalStatus(
  status: string | null | undefined,
  actions?: readonly BillLifecycleAction[] | null,
  billNumber?: string | null,
): BriefLegalStatus {
  return legalStatusOf(
    deriveBillLifecycle({
      billNumber,
      actions,
      latestAction: status,
    }),
  );
}

function buildBriefPrompt(args: {
  title: string;
  billNumber: string;
  url: string;
  legalStatus: BriefLegalStatus;
  lifecycleLabel: string;
  hasCompletedVote: boolean;
  isResolution: boolean;
  /** `composeWriterInput(understanding).text`: the bill in full, or its digest. */
  sourceBlock: string;
  mode: BriefSource["mode"];
  officialSummary?: string | null;
  readingResearch?: string;
  readingSources?: DualLensSource[];
  loadedPhrases?: string[];
  jargonPhrases?: string[];
  overemphasis?: string[];
  absenceClaims?: string[];
  wordiness?: string[];
}): string {
  const {
    title,
    billNumber,
    url,
    legalStatus,
    lifecycleLabel,
    hasCompletedVote,
    isResolution,
    sourceBlock,
    mode,
    officialSummary,
    readingResearch,
    readingSources,
    loadedPhrases,
    jargonPhrases,
    overemphasis,
    absenceClaims,
    wordiness,
  } = args;

  const tense = {
    enacted: `This bill is enacted law. Describe provisions in the present tense ("requires", "authorizes") only when the source supports that they are operative. Do not say the law is currently in force or applies now unless the source gives an effective date or implementation detail.`,
    adopted: `This resolution has been adopted: the chamber that votes on it agreed to it, so it is already in effect as that chamber's rule or stated position. Describe what it does in the present tense ("bars", "requires", "recognizes"), never "would". It is NOT a law: never call it a law, a bill, or a proposal, and never say the President signed it or that it binds anyone outside what its text covers.`,
    proposed: `This bill is a proposal that has NOT become law. Every effect must be conditional ("would require", "would authorize"). Never write that it "will" do something.`,
  }[legalStatus];
  const lifecycle = `The official action record currently labels this measure "${lifecycleLabel}". ${
    hasCompletedVote
      ? "You may report that recorded chamber action as a completed fact, but policy effects remain conditional unless the measure is enacted or adopted."
      : "No completed chamber vote is recorded. Do not say Congress, the House, or the Senate voted to approve, block, or adopt the measure."
  }${isResolution ? " This is a resolution; adoption is not the same as becoming law." : ""}`;

  const retryNote = loadedPhrases?.length
    ? `\n\nYour previous attempt used loaded political phrasing in your own voice: ${loadedPhrases
        .map((p) => `"${p}"`)
        .join(
          ", ",
        )}. Replace each with the underlying mechanism. Describe what the text does; let the reader judge it.\n`
    : "";
  const jargonRetryNote = jargonPhrases?.length
    ? `\n\nYour previous attempt left policy jargon unexplained in reader-facing copy: ${jargonPhrases
        .map((phrase) => {
          const swap = PLAIN_WORDS.find((entry) => entry.word === phrase);
          return swap ? `"${phrase}" (say "${swap.plain}")` : `"${phrase}"`;
        })
        .join(
          ", ",
        )}. Rewrite each in familiar everyday words. If a technical term is truly essential, add it to "terms", define it simply, and still explain the practical meaning where it appears.\n`
    : "";
  const emphasisRetryNote = overemphasis?.length
    ? `\n\nYour previous attempt used too many bold spans in these fields: ${overemphasis
        .map((field) => `"${field}"`)
        .join(
          ", ",
        )}. Remove emphasis rather than distributing it across every sentence. Plain text is valid. Use at most one short bold span per field (two for hook), only when it materially helps scanning.\n`
    : "";
  const absenceRetryNote = absenceClaims?.length
    ? `\n\nYour previous attempt said the bill leaves something out that its official text addresses: ${absenceClaims
        .map((phrase) => `"${phrase}"`)
        .join(
          ", ",
        )}. Find the section that covers it and report what it says, or remove the claim.\n`
    : "";
  const wordinessRetryNote = wordiness?.length
    ? `\n\nYour previous attempt needs these fixes: ${wordiness.join("; ")}. Cut each field to its limit. Keep the one most important idea in each sentence, move the rest to another sentence or drop it, and split a change that does two things into two changes. Delete any sentence that only says the measure is a proposal. Still return every field you would otherwise include, such as the deepDive.\n`
    : "";
  const quoteRule = quoteRuleFor(mode);
  const absenceRule =
    mode === "full"
      ? `The complete official text is below. Before writing that the bill does not set, include or specify something — a penalty, funding, a deadline, an effective date — check every section for it, including text inside quoted amendments to other laws. If the text addresses it anywhere, report what it says.`
      : `You are reading notes on a bill that is too long to include whole. Write that the bill does not set, include or address a topic only when the FLAG INDEX shows 0 for that topic and the coverage block lists no part as NOT ANALYSED. Otherwise report what the notes show, or say the notes do not settle it. "Not in my notes" is never "not in the bill".`;

  return `You are a careful, nonpartisan editor writing for people who do not follow politics. Earn their attention with a specific everyday consequence, then explain it clearly. Assume no interest in a bill number, an agency acronym, or legislative procedure. The reader must understand each field on its own.

${tense}

${lifecycle}

Your job is to explain the policy, not to promote or attack it. Treat the title, acronym, findings, purpose clauses, and sponsor statements as claims about intent — not proof of results. Base every factual statement on the supplied source text.

Before filling in the fields, silently identify:
1. The concrete mechanisms: what authority, rule, funding, eligibility, deadline, review, oversight, enforcement, or safeguard is added, removed, weakened, expanded, or transferred.
2. Who gains discretion, money, rights, access, or speed.
3. Who could lose protection, oversight, recourse, funding, or control.
4. What the text does not establish.

Rules that decide whether this brief ships:

- **Mechanism over marketing.** Removing or waiving rules, reviews, reporting, or oversight is deregulation or reduced oversight. Say that. Do not hide it behind "cuts red tape", "modernizes", "streamlines", or "speeds up". Equally, do not attach a hostile label the text does not support.
- **Keep funding scope precise.** If the source makes federal funding conditional on conduct, describe the funding eligibility consequence and the covered recipients. Do not turn that condition into a blanket ban on the underlying activity or on all institutions unless the source says so.
- **Quotes are verbatim and cited.** ${quoteRule} Do not paraphrase, splice, trim mid-word, or fix grammar. Code looks every quote up in the official text and writes its locator from where it is found, so do not write a locator. A quote that is not in the text is removed, so a paraphrase in quotation marks just loses you a citation.
- **Say something is missing only when it is.** ${absenceRule}
- **No invented figures.** A number, date, or dollar amount goes in "facts" only if the source states it. Fewer facts is correct; a plausible-looking invented figure is not.
- **No manufactured symmetry.** If the text supports one consequence more strongly than another, say so. Use "mixed" or "unclear" for an affected group rather than balancing the list for its own sake.
- **Use only the allowed change kinds.** Every change "kind" must be exactly one of: "creates", "repeals", "expands", "restricts", "requires", "waives", "funds", or "transfers". Map synonyms such as "sets" or "establishes" to "creates", and "restructures" to the closest allowed mechanism.
- **Neutral vocabulary.** In your own voice, avoid words that carry a verdict — "common sense", "radical", "landmark", "reckless", "burdensome", "handout", "much-needed". Attribute goals with "aims to" or "supporters say" rather than asserting them.
- **Zero assumed knowledge.** The reader may know nothing about politics, government, energy markets or the program in the source. Begin with a familiar human action: who joins, pays, receives something, or faces a rule. Naming a program is not explaining it. On first mention, explain what it does in the visible summary. Replace terms such as "subscription", "capacity", "bill credit" and "appropriation" with everyday words, or explain them in a short sentence of their own. A glossary or extra tap must not be required to understand the takeaway. Preserve source meaning: a credit on an electricity bill does not establish net savings after fees, and capacity is not the electricity actually generated. Do not invent personal benefits or assume a program applies to everyone.
- **Design for the first encounter.** The headline gives one recognizable idea; the opening summary explains that idea rather than repeating the headline. One leading figure provides its exact value and what it measures. Explain that unit or unfamiliar concept in its short visible fact note. Put legal machinery and remaining figures in the fuller fields. Keep definitions short and preserve material conditions rather than adding a textbook introduction.
- **Written for first-time readers.**
- ${READER_RULES}
- ${VISUAL_RULE}
- **Plain language.** Aim for a 6th-grade reading level in the headline, summary, affected-group names and takeaways, and 8th grade everywhere else. Prefer familiar verbs and concrete descriptions: "Congress approves the money each year", not "subject to annual appropriations"; "several federal programs", not "discretionary federal grants"; "how long states can plan ahead", not "funding horizon". If a general reader might have to look a term up, either translate it or define it in "terms". Even when defined, explain its practical meaning where it appears.
- **Let the words carry the story.** Plain text is valid. Do not bold a phrase in every field or every paragraph. Use at most one short bold span in a short field (two in the hook), only when a figure or consequence would otherwise be hard to find. The exception is reader.answer: it always bolds the one phrase that answers the question, in ${BRIEF_WORDS.answerBold} words or fewer, never a list. Never bold a whole sentence, heading, verdict, or verbatim quote.
- **Concise still means coherent.** Every visible field must make sense when read by itself. Never emit a noun phrase, dangling clause, missing subject, or sentence fragment merely to save words. Read each field independently before returning it.
- **Short beats complete.** Every sentence is ${BRIEF_WORDS.sentence} words or fewer and never more than ${BRIEF_WORDS.sentenceMax}. Word limits: summary ${BRIEF_WORDS.summary}, hook ${BRIEF_WORDS.hook}, change title ${BRIEF_WORDS.changeTitle}, before ${BRIEF_WORDS.before}, after ${BRIEF_WORDS.after}, reader.summary ${BRIEF_WORDS.readerSummary}, reader.answer ${BRIEF_WORDS.readerAnswer}, affected takeaway ${BRIEF_WORDS.takeaway}, affected effect ${BRIEF_WORDS.effect}, each unknown ${BRIEF_WORDS.unknown}. These are ceilings, not targets: most fields need fewer words. A limit is met by choosing the one detail that matters most, never by packing a list into one sentence with commas and "and". The source quote and the deeper fields hold the rest. Character limits: fact labels 48, values 60, notes 90; the article headline 90; affected-group names 80; term definitions 250; the "whyNotBefore" summary 250 and point texts 420; the deep-dive title 90 and preview 250. Omit an optional field instead of returning an overlong value.
- **Status is shown for you.** The app labels every measure as proposed, adopted or law. Use "would" only for a proposal; an adopted resolution or an enacted law takes the present tense in every field. Never spend a sentence saying the measure is a proposal, is only proposed or has not become law.

Field notes:
- "headline" is the article's standalone headline, separate from provision titles. Name the specific program, service or action before any summary is read. An unfamiliar reader must be able to answer "Which program? What share of what?" from the headline alone. Never write "Half the program reserved for low-income households" without naming the program and the measured share. Prefer a familiar subject and action over a technical label: naming "renewable energy subscriptions" or "51% of capacity" is not enough if the reader does not know what either means. The headline can leave the exact number to the immediately visible takeaway or lead figure, provided it does not distort the claim. Explain the program and any unfamiliar measurement in those visible fields. Do not call a renewable energy program solar-only, call capacity a share of money or households, or replace an exact minimum with "half". No bill number, acronyms or bold markup. Prefer 6–12 familiar words, but retain the subject and material qualifier rather than making the headline short and meaningless.
- Before returning, read the headline and each provision title alone, without the bill number, image, deck or comparison. Rewrite any that need those other fields to identify their subject. Do not assert outcomes or timing the text does not establish.
- "summary" is the short opening sentence before the reader explores individual changes. State the single most important practical change in one standalone sentence of at most ${BRIEF_WORDS.summary} words. Name one change, not a list of three. Preserve legal status, do not spend words introducing the bill, and use bold only if it helps.
- "hook" is the optional extended opening for readers who ask for more context: 2–3 short sentences, at most ${BRIEF_WORDS.hook} words. The first sentence states the single biggest concrete change, the one that most changes who can do what; a penalty or deadline usually comes later. Each following sentence adds one more idea: another major change, or the most important limit or uncertainty the text sets. Legal status is not a limit; "would" carries it. Do not list figures, and do not imply every reader is personally affected. At most two short bold spans may mark an essential figure.
- **Do not manufacture a twist.** An ordinary, clearly explained consequence is enough. Never force a title-versus-text reveal, unrelated rider, hidden catch, or motive. Identify a genuine mismatch only when the current operative source clearly supports it. Amended documents can contain deleted or superseded text: do not add old and new versions together. When lost formatting makes the status of a provision uncertain, omit that claim and name the uncertainty rather than building a hook around it.
- **Sound like a person explaining a specific thing.** Prefer a short subject and active verb. Avoid bureaucratic noun stacks such as "fast-pay process implementation", "funding eligibility modification", and "heat-plan requirement" when the actual action fits in ordinary words. Do not open with "This legislation", "The measure seeks to", or "Under the provisions of". Do not repeat the bill number in reader-facing headlines.
- **Headlines earn interest honestly.** Use a direct, declarative deep-dive headline, usually 5–10 words. State the change in ordinary language. Do not use rhetorical questions, jokes, or conversational teasers. It must make sense to someone who has never heard of the agency. A question must not smuggle in an unproven claim. Avoid teasing "what you need to know", "what it means for you", "the surprising truth", or generic "would change—and what would stay the same" structures. Do not promise a benefit whose timing or implementation the bill leaves open.
- "changes" must contrast current law ("before") with the proposal ("after"). Read "before" from the source: the existing law the bill amends or strikes, or the official summary. If the source does not establish current law, say that in "before" instead of guessing; never claim today's law lacks a penalty, rule or power unless the source shows it. Order changes by how much they change for people. Evaluate every change independently for a direct supporting quote; when the official text contains one, include it so every supported card has its own route back to the text. Never invent or stretch a quote merely to make the cards look consistent.
- Every change must also include "reader": a short "summary", a useful "question", and its complete "answer". This is the first encounter for someone with little interest in politics. The title and reader.summary must explain one recognizable human consequence without requiring the before/after comparison, glossary, bill number or agency name. Write the title as a short, direct headline, usually 4–8 familiar words. Prefer a specific action such as "Juries could consider related, less serious crimes" over "Another option for the jury" or "Lesser-related-offense instruction expansion". Name the program or service in each title rather than referring to "the program" or "the rule". Keep the source denominator and exact thresholds when using numbers. Avoid legal noun stacks such as "the court makes findings" in the summary; explain the real action instead.
- The reader.summary is one sentence of at most ${BRIEF_WORDS.readerSummary} words. Keep essential scope, and the tense the status rule sets: "would" for a proposal, present tense otherwise. Do not imply the consequence affects everyone or is automatically a benefit. The reader.question is the next useful thing a person would ask; the reader.answer must actually answer it from the source, with the answering phrase in **bold**. If you ask about three conditions, explain all three, including their limitations. Preserve the exact notice cut-off and any consent/good-cause exceptions. A judge checking requirements is not the same as having unrestricted discretion to approve. Before/after retain the fuller legal comparison; do not duplicate those paragraphs in reader.summary.
- Each affected-group "takeaway" is a concise effect summary; "effect" is the fuller explanation opened on demand. Write one complete standalone sentence that names the group or a clear pronoun and states what happens to it, in the tense the status rule sets. For example, for a proposal: "States would get a **longer window to plan multi-year projects**."; for an adopted resolution or a law: "States get a **longer window to plan multi-year projects**." Do not return fragments such as "a longer funding horizon" or "depends on final rules." Put qualifications and mechanism detail in "effect".
- "unknowns" is required. Name what the text leaves open — undefined terms, delegated decisions, unfunded pieces, effects the source does not establish. State the exact unresolved choice or consequence. Do not add emphasis as a routine formatting step.
- "terms" appears near the top of the article. Include only essential vocabulary that changes how the reader understands the mechanism, and define it in one short everyday sentence. Bold the practical meaning, not the term again.
- "whyNotBefore" is an optional expandable answer to "Why wasn't this implemented before?" Use it only when the research documents a real historical answer. Explain earlier attempts, disagreements, legal or budget constraints, implementation tradeoffs, or changed circumstances without speculating about motives. State the documented barrier or tradeoff directly. Every point needs at least one citation, the section needs at least two different opened sources overall, and every citation URL must exactly match a verified source below.
- "deepDive" is an optional long-form Billion explainer for readers who deliberately ask for more. It opens as its own article. Return it as "paragraphs": one short paragraph per item, with a subhead as its own item starting "## ". Use selective bolding inside a paragraph, never "**" between paragraphs. Focus on one important question or consequence instead of repeating the entire structured brief. Use only the length the subject needs. Aim for 150–350 words; a short bill may need less. Do not expand a short source into a long article to fill a target.
- "reading" recommends outside articles. Use ONLY the verified research sources supplied below, copy their URLs exactly, and explain in one sentence what each adds. Bold the specific concept or evidence the source adds. Omit weak or irrelevant links.${retryNote}${jargonRetryNote}${emphasisRetryNote}${absenceRetryNote}${wordinessRetryNote}

---
Bill: ${billNumber} — ${title}
Status: ${{ enacted: "enacted", adopted: "adopted resolution, in effect, not a law", proposed: "proposed, not yet law" }[legalStatus]}
Source URL: ${url}
${
  readingResearch
    ? `\nResearch notes for historical context and optional deeper reading${excerptLabel(readingResearch, RESEARCH_NOTES_MAX)}:\n${readingResearch.slice(0, RESEARCH_NOTES_MAX)}\n`
    : ""
}
${
  readingSources?.length
    ? `\nVerified opened sources ("whyNotBefore" citations and "reading" URLs must exactly match one of these):\n${readingSources
        .map((source) => `[${source.id}] ${source.title} — ${source.url}`)
        .join("\n")}\n`
    : '\nNo verified outside sources were found. Omit "whyNotBefore" and return an empty reading list.\n'
}
${
  officialSummary
    ? `\nOfficial CRS summary of the bill${excerptLabel(officialSummary, CRS_SUMMARY_MAX)} (nonpartisan, written by the Congressional Research Service). It can describe an earlier version of the bill than the official text below; where the two differ, the text below is the current one. Never quote from this summary: every "quote" must come verbatim from the official text below.\n${officialSummary.slice(0, CRS_SUMMARY_MAX)}\n`
    : ""
}
${sourceBlock}
---

Produce the structured brief now.`;
}

function quoteRuleFor(mode: "full" | "digest"): string {
  return mode === "full"
    ? `Every "quote" is an object with "text" and "section". "text" is an exact, unedited span copied character-for-character from one section of the official text below. "section" is that section's key, copied from the square brackets on its FULL TEXT label line (for example "sec-3").`
    : `Every "quote" is an object with "text" and "section". "text" is an exact, unedited span copied character-for-character from a FULL TEXT entry, or from a quoted line of a NOTES ONLY entry, in the EVIDENCE block below. The section notes are our summaries, not the bill's words: never quote them. "section" is the entry's key, copied from the square brackets on its label line (for example "div-a/title-ii/sec-219").`;
}

const ChangeQuotesSchema = z.object({
  quotes: z.array(
    z.object({
      change: z.number().int().describe("The change's number, as listed."),
      quote: GeneratedBriefQuoteSchema.nullish(),
    }),
  ),
});

export function buildChangeQuotesPrompt(args: {
  brief: BillBrief;
  sourceBlock: string;
  mode: "full" | "digest";
}): string {
  const changes = args.brief.changes
    .map((change, index) => ({ change, index }))
    .filter(({ change }) => !change.quote)
    .map(
      ({ change, index }) =>
        `${index + 1}. ${change.title.replaceAll("**", "")}: ${change.after.replaceAll("**", "")}`,
    )
    .join("\n");
  return `For each numbered change below, find the words in the bill's official text that make it happen. Copy one span of one or two sentences, under 400 characters, that a reader could check the change against.

${quoteRuleFor(args.mode)} Copy the words exactly as they appear, including their numbering and odd wording. Do not paraphrase, splice two passages together, or leave words out of the middle. A span that is not in the text is thrown away. When no span directly supports a change, return null for its quote.

Changes:
${changes}

${args.sourceBlock}`;
}

/**
 * Most briefs reached readers with no quote at all: of the briefs written
 * between Dec 8 and Dec 20, 2026, about 60% kept none, and the writer had
 * usually written none rather than had them stripped. Finding the span behind
 * one stated change is a smaller job than writing the whole brief, so it is
 * asked for on its own, for each change that lacks a quote. Every answer must
 * still be found in the bill, exactly as the writer's quotes are.
 */
export async function attachChangeQuotes(args: {
  brief: BillBrief;
  billNumber: string;
  sourceBlock: string;
  mode: "full" | "digest";
  sections: readonly BillSection[];
  model?: LanguageModel;
}): Promise<{ brief: BillBrief; added: number }> {
  const { brief } = args;
  if (brief.changes.every((change) => change.quote)) {
    return { brief, added: 0 };
  }
  const { output, usage } = await generateText({
    model: args.model ?? getStructuredLlm(),
    output: Output.object({ schema: ChangeQuotesSchema }),
    prompt: buildChangeQuotesPrompt(args),
  });
  trackLLMUsage(usage.inputTokens, usage.outputTokens);

  const found = new Map<
    number,
    NonNullable<BillBrief["changes"][number]["quote"]>
  >();
  const missed: string[] = [];
  for (const { change, quote } of output.quotes) {
    const index = change - 1;
    if (!quote || !brief.changes[index] || brief.changes[index].quote) continue;
    const located = locateQuote(
      args.sections,
      quote.text,
      "sectionKey" in quote ? quote.sectionKey : undefined,
    );
    if (!located) missed.push(quote.text);
    // One span offered for two changes supports at most the first of them.
    else if (![...found.values()].some((q) => q.text === located.text)) {
      found.set(index, located);
    }
  }
  if (missed.length > 0) {
    logger.warn(
      `Quotes for ${args.billNumber}: ${missed.length} not found in the bill: ${missed.map((text) => JSON.stringify(clip(text, 160))).join(" | ")}`,
    );
  }
  return {
    brief: {
      ...brief,
      changes: brief.changes.map((change, index) => {
        const quote = found.get(index);
        return quote ? { ...change, quote } : change;
      }),
    },
    added: found.size,
  };
}

/** What the writer is told about the bill besides its text. */
export interface BriefBill {
  title: string;
  billNumber: string;
  url: string;
  status?: string | null;
  actions?: readonly BillLifecycleAction[] | null;
  /** The CRS summary, when congress.gov has published one. */
  officialSummary?: string | null;
}

function briefSource(understanding: CompleteUnderstanding): BriefSource {
  const { source } = understanding;
  return {
    versionCode: source.version.code,
    versionLabel: source.version.label,
    textHash: source.textHash,
    sections: source.sections.length,
    mode: understanding.mode,
    analysisVersion: BILL_ANALYSIS_VERSION,
    unanalysed:
      understanding.mode === "digest"
        ? [...understanding.digest.unanalysed]
        : [],
  };
}

/**
 * Generate a located, linted brief for a bill that has been understood.
 *
 * Returns null when structuring fails outright; throws `AIRateLimitError` so
 * the caller's existing rate-limit handling defers the whole item, matching
 * `generateDualLens`.
 */
export async function generateBillBrief(args: {
  bill: BriefBill;
  understanding: CompleteUnderstanding;
}): Promise<Omit<BillBriefRecord, "generatedAt"> | null> {
  if (rateLimitHit) throw new AIRateLimitError();

  const { bill, understanding } = args;
  const { source } = understanding;
  const lifecycle = deriveBillLifecycle({
    billNumber: bill.billNumber,
    actions: bill.actions,
    latestAction: bill.status,
  });
  const legalStatus = legalStatusOf(lifecycle);
  const sourceBlock = composeWriterInput(understanding).text;
  const readingResearch = await researchBillContext(
    bill.title,
    groundingFor(understanding),
    bill.url,
  );
  const record = (
    brief: BillBrief,
    verifiedQuotes: number,
    modelVersion: string,
  ): Omit<BillBriefRecord, "generatedAt"> => ({
    ...dropContradictedClaims(brief, source),
    version: BILL_BRIEF_VERSION,
    source: briefSource(understanding),
    legalStatus,
    verifiedQuotes,
    modelVersion,
  });

  let loadedPhrases: string[] | undefined;
  let jargonPhrases: string[] | undefined;
  let overemphasis: string[] | undefined;
  let absenceClaims: string[] | undefined;
  let wordiness: string[] | undefined;
  let verifiedFallback: Omit<BillBriefRecord, "generatedAt"> | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const {
        output: generatedOutput,
        usage,
        providerMetadata,
      } = await generateText({
        model: getStructuredLlm(),
        output: Output.object({ schema: GeneratedBillBriefSchema }),
        prompt: buildBriefPrompt({
          title: bill.title,
          billNumber: bill.billNumber,
          url: bill.url,
          legalStatus,
          lifecycleLabel: lifecycle.label,
          hasCompletedVote: lifecycle.hasCompletedVote,
          isResolution: lifecycle.isResolution,
          sourceBlock,
          mode: understanding.mode,
          officialSummary: bill.officialSummary,
          readingResearch: readingResearch.notes,
          readingSources: readingResearch.sources,
          loadedPhrases,
          jargonPhrases,
          overemphasis,
          absenceClaims,
          wordiness,
        }),
      });
      trackLLMUsage(usage.inputTokens, usage.outputTokens);
      const modelVersion = getGeneratedModelVersion({ providerMetadata });

      const output = parseBriefWithSectionRecovery(
        truncateOverlongLists(
          dropUncitedContextPoints(
            coerceAffectedDirections(
              dropUnrecognisedChangeKinds(
                groundBriefVisual(withoutNulls(generatedOutput), bill.title),
                bill.billNumber,
              ),
              bill.billNumber,
            ),
            bill.billNumber,
          ),
          bill.billNumber,
        ),
        bill.billNumber,
      );
      const quoteResult = locateBriefQuotes(output, source.sections);
      const briefWithReading = verifyBriefReading(
        quoteResult.brief,
        readingResearch.sources,
      );
      const brief = unifyRoleNames(
        verifyBriefContext(
          briefWithReading,
          readingResearch.sources,
          bill.billNumber,
        ),
        source,
      );
      const { verified, dropped } = quoteResult;
      if (dropped.length > 0) {
        logger.warn(
          `Brief for ${bill.billNumber}: dropped ${dropped.length} quote(s) not found in the bill, kept ${verified}: ${dropped.map((text) => JSON.stringify(clip(text, 160))).join(" | ")}`,
        );
      }

      const loaded = findLoadedLanguage(brief, source);
      const jargon = findUnexplainedJargon(brief);
      const excessive = findOveremphasis(brief);
      const absent = findAbsenceClaims(brief, source);
      const wordy = [
        ...findWordiness(brief),
        ...findNameDrift(brief, source),
        ...findConditionalTense(brief, legalStatus),
      ];
      // Retry once with the offending phrases named; on the final attempt keep
      // the brief anyway — a slightly colored word is a smaller failure than
      // shipping no brief at all, and the warning surfaces it in the logs.
      if (
        (loaded.length > 0 ||
          jargon.length > 0 ||
          excessive.length > 0 ||
          absent.length > 0 ||
          wordy.length > 0) &&
        attempt < MAX_ATTEMPTS
      ) {
        verifiedFallback = record(brief, verified, modelVersion);
        logger.warn(
          `Brief for ${bill.billNumber}: reader-facing copy needs revision (${[...loaded, ...jargon, ...excessive, ...absent, ...wordy].join(", ")}) — regenerating`,
        );
        loadedPhrases = loaded;
        jargonPhrases = jargon;
        overemphasis = excessive;
        absenceClaims = absent;
        wordiness = wordy;
        continue;
      }
      if (loaded.length > 0) {
        logger.warn(
          `Brief for ${bill.billNumber}: keeping brief with loaded language ${loaded.join(", ")}`,
        );
      }
      if (jargon.length > 0) {
        logger.warn(
          `Brief for ${bill.billNumber}: keeping brief with unexplained jargon ${jargon.join(", ")}`,
        );
      }
      if (excessive.length > 0) {
        logger.warn(
          `Brief for ${bill.billNumber}: keeping brief with excess emphasis in ${excessive.join(", ")}`,
        );
      }
      if (wordy.length > 0) {
        logger.warn(
          `Brief for ${bill.billNumber}: keeping brief that runs long (${wordy.join("; ")})`,
        );
      }
      const quoted = await attachChangeQuotes({
        brief: giveTakeawaysASubject(trimAnswerBold(brief)),
        billNumber: bill.billNumber,
        sourceBlock,
        mode: understanding.mode,
        sections: source.sections,
      }).catch((error: unknown) => {
        // The brief is finished and checked; a rate limit here costs only the
        // extra quotes, and stops the run's later calls as it would anywhere.
        if (isRateLimitError(error)) setRateLimitHit(true);
        logger.warn(
          `Quotes for ${bill.billNumber}: lookup failed, keeping the brief's own (${error instanceof Error ? error.message : String(error)})`,
        );
        return {
          brief: giveTakeawaysASubject(trimAnswerBold(brief)),
          added: 0,
        };
      });
      const stored = record(
        quoted.brief,
        verified + quoted.added,
        modelVersion,
      );
      if (absent.length > 0) {
        const remaining = findAbsenceClaims(stored, source);
        logger.warn(
          remaining.length > 0
            ? `Brief for ${bill.billNumber}: keeping a claim the bill's text contradicts (${remaining.join(", ")})`
            : `Brief for ${bill.billNumber}: removed claim(s) the bill's text contradicts (${absent.join(", ")})`,
        );
      }

      logger.success(
        `Brief for ${bill.billNumber}: ${brief.changes.length} change(s), ${verified + quoted.added} located quote(s) (${quoted.added} from the quote lookup), ${understanding.mode} mode`,
      );
      return stored;
    } catch (error) {
      if (isRateLimitError(error)) {
        setRateLimitHit(true);
        // The located first draft already cost a call; a rate limit on the
        // polishing retry must not throw it away.
        if (verifiedFallback) {
          logger.warn(
            `Brief for ${bill.billNumber}: rate limited on the polishing retry; keeping the located first draft`,
          );
          return verifiedFallback;
        }
        throw new AIRateLimitError();
      }
      logger.warn(
        `Brief structuring failed on attempt ${attempt} for ${bill.billNumber}`,
        describeStructuringFailure(error),
      );
      if (attempt === MAX_ATTEMPTS) {
        if (verifiedFallback) {
          logger.warn(
            `Brief for ${bill.billNumber}: polishing retry failed; keeping the located first draft`,
          );
          return verifiedFallback;
        }
        return null;
      }
    }
  }
  return null;
}
