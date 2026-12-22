import { billTextOrigin, NoteFlagSchema } from "@acme/validators";

import type {
  BillSection,
  BillSource,
  CompleteUnderstanding,
  ContainerRef,
  Grounding,
  LocatedQuote,
  NoteFlag,
  ReducedNode,
  SectionKey,
  SectionNote,
  VerifiedQuote,
  WriterInput,
} from "./types.js";
import { locatorFor } from "./parse.js";
import {
  DIGEST_WRITER_INPUT_MAX,
  EVIDENCE_BUDGET,
  FLAG_INDEX_BUDGET,
  FLAG_LOCATORS_MAX,
  fullWriterInputMax,
  GROUNDING_BUDGET,
  HEADER_BUDGET,
  LAYER_BUDGET,
  OUTLINE_BUDGET,
  QUOTE_MAX,
  SECTION_LABEL_MAX,
  sha256,
} from "./plan.js";

const MIN_QUOTE_CHARS = 20;

/**
 * Collapse the cosmetic differences between a quote and its source: casing,
 * smart quotes and dashes, hyphenation across line breaks, and the erratic
 * whitespace of scraped legislative text. Punctuation is dropped entirely
 * because bill text arrives with inconsistent spacing around it.
 *
 * This is deliberately lenient about *formatting* and strict about *words*:
 * dropping or reordering a word still fails, which is the failure mode that
 * matters.
 */
export function normalizeForQuoteMatch(text: string): string {
  return text
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐-―]/g, "-")
    .replace(/-\s*\n\s*/g, "") // de-hyphenate across wrapped lines
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Whether a quote appears verbatim (modulo formatting) in the source. */
export function isQuoteGrounded(quote: string, normalizedSource: string) {
  const needle = normalizeForQuoteMatch(quote);
  // Very short fragments match by accident. This is the only length check on a
  // quote — the schema deliberately has no floor, so that a too-short quote is
  // dropped here rather than rejecting the whole brief.
  if (needle.length < MIN_QUOTE_CHARS) return false;
  return normalizedSource.includes(needle);
}

export interface NormalizedText {
  /** Equal to `normalizeForQuoteMatch(text)`. */
  normalized: string;
  /** For each character of `normalized`, the index in the original text it came from. */
  toOriginal: Int32Array;
}

const isDash = (code: number) =>
  code === 0x2d || (code >= 0x2010 && code <= 0x2015);

/** `normalizeForQuoteMatch`, keeping where each surviving character came from. */
export function normalizeWithOffsets(text: string): NormalizedText {
  const chars: string[] = [];
  const origins: number[] = [];
  let separatorAt = -1;
  for (let i = 0; i < text.length; i++) {
    if (isDash(text.charCodeAt(i))) {
      let end = i + 1;
      let wraps = false;
      while (end < text.length && /\s/.test(text[end]!)) {
        if (text[end] === "\n") wraps = true;
        end++;
      }
      if (wraps) {
        i = end - 1;
        continue;
      }
    }
    for (const unit of text[i]!.toLowerCase()) {
      const isWordChar =
        (unit >= "a" && unit <= "z") || (unit >= "0" && unit <= "9");
      if (!isWordChar) {
        if (separatorAt < 0) separatorAt = i;
        continue;
      }
      if (separatorAt >= 0 && chars.length > 0) {
        chars.push(" ");
        origins.push(separatorAt);
      }
      separatorAt = -1;
      chars.push(unit);
      origins.push(i);
    }
  }
  return { normalized: chars.join(""), toOriginal: Int32Array.from(origins) };
}

const normalizedSections = new WeakMap<BillSection, NormalizedText>();

function normalizedSection(section: BillSection): NormalizedText {
  let cached = normalizedSections.get(section);
  if (!cached) {
    cached = normalizeWithOffsets(section.text);
    normalizedSections.set(section, cached);
  }
  return cached;
}

interface Span {
  start: number;
  end: number;
}

/**
 * The official span of `section.text` that a normalised quote matches, widened
 * to whole words. An occurrence starting inside `prefer` wins over an earlier one.
 */
function findSpan(
  section: BillSection,
  needle: string,
  prefer?: Span,
): Span | null {
  const { normalized, toOriginal } = normalizedSection(section);
  let first: Span | null = null;
  for (
    let at = normalized.indexOf(needle);
    at >= 0;
    at = normalized.indexOf(needle, at + 1)
  ) {
    let from = at;
    let to = at + needle.length;
    while (from > 0 && normalized[from - 1] !== " ") from--;
    while (to < normalized.length && normalized[to] !== " ") to++;
    let span = attachSigns(
      section.text,
      toOriginal[from]!,
      toOriginal[to - 1]! + 1,
    );
    if (cutsFigure(section.text, span)) continue;
    span = balanceBrackets(section.text, span);
    if (!prefer || (span.start >= prefer.start && span.start < prefer.end))
      return span;
    first ??= span;
  }
  return first;
}

const isDigit = (char: string | undefined) =>
  char !== undefined && char >= "0" && char <= "9";

const isSeparator = (char: string | undefined) => char === "," || char === ".";

/**
 * Normalisation turns "$50,000,000" into separate words, so a quote of
 * "$50,000" or "55 percent" can match inside "$50,000,000" or "136.55
 * percent". Such a match is not the quote: skip it, so the quote is found where
 * the bill says exactly that, or dropped. Widening it instead would store a
 * figure the model never cited.
 */
function cutsFigure(text: string, { start, end }: Span): boolean {
  const before =
    isDigit(text[start - 1]) ||
    (isSeparator(text[start - 1]) && isDigit(text[start - 2]));
  const after =
    isDigit(text[end]) || (isSeparator(text[end]) && isDigit(text[end + 1]));
  return before || after;
}

function attachSigns(text: string, start: number, end: number): Span {
  if (text[start - 1] === "$") start--;
  if (text[end] === "%") end++;
  return { start, end };
}

function balanceBrackets(text: string, { start, end }: Span): Span {
  // Matching starts and ends on a letter or digit, which would show readers
  // "a) Offenses" for "(a) Offenses" and "102(2)(C" for "102(2)(C)".
  let depth = 0;
  let lowest = 0;
  for (const char of text.slice(start, end)) {
    if (char === "(") depth++;
    else if (char === ")") lowest = Math.min(lowest, --depth);
  }
  if (lowest < 0 && text[start - 1] === "(") start--;
  if (depth > lowest && text[end] === ")") end++;
  return { start, end };
}

function clipSpanAtWord(text: string, span: Span, max: number): Span {
  if (span.end - span.start <= max) return span;
  const cut = text.lastIndexOf(" ", span.start + max);
  return { start: span.start, end: cut > span.start ? cut : span.start + max };
}

/**
 * The only VerifiedQuote constructor, used for section notes. Brief quotes go
 * through `locateQuote`. Returns the official wording that `quote`
 * matches in `section`, at most QUOTE_MAX characters, or null when the quote is
 * not in the section or is under 20 normalised characters. `within` is the
 * piece the quote was written about; a match there wins.
 */
export function verifyQuote(
  section: BillSection,
  quote: string,
  within?: Span,
): VerifiedQuote | null {
  const needle = normalizeForQuoteMatch(quote);
  if (needle.length < MIN_QUOTE_CHARS) return null;
  const found = findSpan(section, needle, within);
  if (!found) return null;
  const span = clipSpanAtWord(section.text, found, QUOTE_MAX);
  return {
    text: section.text.slice(span.start, span.end),
    sectionKey: section.key,
    locator: locatorFor(section, span.start),
  } as VerifiedQuote;
}

/**
 * Find a writer's quote in the bill. The section named by `hint` is searched
 * first, then every section in order, so a wrong citation is corrected rather
 * than trusted. The result carries the official span, not the model's typing.
 */
export function locateQuote(
  sections: readonly BillSection[],
  text: string,
  hint?: string,
): LocatedQuote | null {
  const needle = normalizeForQuoteMatch(text);
  if (needle.length < MIN_QUOTE_CHARS) return null;
  const hinted = hint ? sections.find((s) => s.key === hint) : undefined;
  for (const section of hinted ? [hinted, ...sections] : sections) {
    const span = findSpan(section, needle);
    if (!span) continue;
    return {
      text: section.text.slice(span.start, span.end),
      sectionKey: section.key,
      locator: locatorFor(section, span.start),
    };
  }
  return null;
}

/** Shorten model prose to `max` characters at a word boundary. Never used on bill text. */
export function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  if (max <= 1) return flat.slice(0, Math.max(0, max));
  const cut = flat.lastIndexOf(" ", max - 1);
  return `${flat.slice(0, cut > max / 2 ? cut : max - 1).trimEnd()}…`;
}

/** A note's claims as lines, without quotes. This is what a digest call reads about a piece. */
export function noteBody(note: SectionNote): string {
  return [
    note.flags.length > 0 ? `Flags: ${note.flags.join(", ")}` : null,
    ...note.effects.map((e) => `- ${e.what}`),
    ...note.figures.map((f) => `Figure: ${f.label}: ${f.value}`),
    ...note.unsettled.map((u) => `Left open: ${u}`),
  ]
    .filter((line) => line !== null)
    .join("\n");
}

export function renderNode(node: ReducedNode): string {
  return `## ${node.label}\n${node.headline}\n${node.body}\n\n`;
}

const LAYER_TITLE =
  "SECTION NOTES (in document order; together these entries cover every section of the bill)\n";

/** The layer block exactly as the writer reads it. `understandBill` reduces until this fits LAYER_BUDGET. */
export function renderLayer(layer: readonly ReducedNode[]): string {
  return LAYER_TITLE + layer.map(renderNode).join("");
}

export class WriterBudgetError extends Error {
  constructor(block: string, chars: number, max: number) {
    super(`${block} is ${chars} characters, over its ${max} budget`);
    this.name = "WriterBudgetError";
  }
}

function bounded(block: string, text: string, max: number): string {
  if (text.length > max) throw new WriterBudgetError(block, text.length, max);
  return text;
}

/** Append whole lines while they fit `max`; report how many were left out. */
function takeWhileFits(
  lines: readonly string[],
  max: number,
): { text: string; omitted: number } {
  let text = "";
  let taken = 0;
  for (const line of lines) {
    if (text.length + line.length > max) break;
    text += line;
    taken++;
  }
  return { text, omitted: lines.length - taken };
}

function sectionLabel(tag: string, section: BillSection): string {
  return `${tag} [${section.key}] ${section.locator}`.slice(
    0,
    SECTION_LABEL_MAX,
  );
}

function fullTextEntry(section: BillSection): string {
  return `${sectionLabel("FULL TEXT", section)}\n${section.text}\n\n`;
}

function versionLine(source: BillSource): string {
  const { label, code, date } = source.version;
  return `Version: ${clip(label, 120)} (${clip(code, 16)})${date ? `, dated ${clip(date, 32)}` : ""}.`;
}

/** The size FULL_TEXT_BUDGET is compared against: section text only, no container headings. */
export function sectionChars(source: BillSource): number {
  return source.sections.reduce((sum, s) => sum + s.text.length, 0);
}

function textWording(source: BillSource): { heading: string; kind: string } {
  return billTextOrigin(source.version.code) === "congressional-record"
    ? {
        heading:
          "TEXT AS PRINTED IN THE CONGRESSIONAL RECORD (official version not yet published)",
        kind: "text as the Congressional Record printed it",
      }
    : { heading: "OFFICIAL BILL TEXT", kind: "official text" };
}

function composeFull(source: BillSource): WriterInput {
  const wording = textWording(source);
  const header = bounded(
    "header",
    [
      wording.heading,
      versionLine(source),
      `${source.sections.length} sections, ${sectionChars(source)} characters. The complete ${wording.kind} follows, every section verbatim under its key.`,
      "",
      "",
    ].join("\n"),
    HEADER_BUDGET,
  );
  const text = bounded(
    "full text",
    header + source.sections.map(fullTextEntry).join(""),
    fullWriterInputMax(source.sections.length),
  );
  return { text, chars: text.length };
}

type DigestUnderstanding = Extract<CompleteUnderstanding, { mode: "digest" }>;

interface Analysed {
  section: BillSection;
  note: SectionNote;
}

function analysedSections(understanding: DigestUnderstanding): Analysed[] {
  return understanding.source.sections.flatMap((section) => {
    const coverage = understanding.digest.coverage.get(section.key);
    return coverage?.status === "analysed"
      ? [{ section, note: coverage.note }]
      : [];
  });
}

function coverageHeader(understanding: DigestUnderstanding): string {
  const { source, digest } = understanding;
  const count = { analysed: 0, structural: 0, unanalysed: 0 };
  for (const section of source.sections) {
    count[digest.coverage.get(section.key)?.status ?? "unanalysed"]++;
  }
  const head = [
    "BILL TEXT COVERAGE",
    versionLine(source),
    `${source.sections.length} sections, ${sectionChars(source)} characters of ${textWording(source).kind}. The bill is too long to read in one pass, so every section was read separately and the notes below were built from those readings.`,
    `Sections: ${count.analysed} analysed, ${count.structural} structural (tables of contents), ${count.unanalysed} not analysed.`,
    "",
  ].join("\n");
  if (digest.unanalysed.length === 0) return `${head}\n`;

  const warning =
    "NOT ANALYSED. You know nothing about these parts. While this list is not empty, do not say the bill lacks, omits or does not address anything:\n";
  const tail = (omitted: number) =>
    omitted > 0 ? `and ${omitted} more parts.\n\n` : "\n";
  const room =
    HEADER_BUDGET - head.length - warning.length - tail(99_999).length;
  const listed = takeWhileFits(
    digest.unanalysed.map((locator) => `${clip(locator, 80)}; `),
    room,
  );
  return `${head}${warning}${listed.text}${tail(listed.omitted)}`;
}

function byWeight(a: Analysed, b: Analysed): number {
  return (
    b.note.salience - a.note.salience ||
    b.note.flags.length - a.note.flags.length ||
    a.section.ordinal - b.section.ordinal
  );
}

function flagIndex(analysed: readonly Analysed[]): string {
  const title =
    "FLAG INDEX (exact number of sections whose notes carry each flag; 0 means no analysed section carries it)\n";
  const flags = NoteFlagSchema.options;
  const lineMax = Math.floor(
    (FLAG_INDEX_BUDGET - title.length - 1) / flags.length,
  );
  const lines = flags.map((flag: NoteFlag) => {
    const carrying = analysed.filter((a) => a.note.flags.includes(flag));
    const head = `${flag}: ${carrying.length}`;
    const locators = [...carrying]
      .sort(byWeight)
      .slice(0, FLAG_LOCATORS_MAX)
      .map((a, i) => `${i === 0 ? " — " : "; "}${clip(a.section.locator, 40)}`);
    return `${head}${takeWhileFits(locators, lineMax - head.length - 1).text}\n`;
  });
  return `${title}${lines.join("")}\n`;
}

interface OutlineEntry {
  depth: number;
  container: ContainerRef | undefined;
  first: BillSection;
  last: BillSection;
  sections: number;
}

function outlineEntries(source: BillSource, maxDepth: number): OutlineEntry[] {
  const entries: OutlineEntry[] = [];
  const open: OutlineEntry[] = [];
  const same = (a?: ContainerRef, b?: ContainerRef) =>
    a?.kind === b?.kind && a?.enum === b?.enum && a?.heading === b?.heading;
  for (const section of source.sections) {
    for (let depth = 0; depth <= maxDepth; depth++) {
      const container = section.path[depth];
      if (depth > 0 && !container) {
        open.length = depth;
        break;
      }
      const current = open[depth];
      if (current && same(current.container, container)) {
        current.last = section;
        current.sections++;
        continue;
      }
      open.length = depth;
      const entry = {
        depth,
        container,
        first: section,
        last: section,
        sections: 1,
      };
      open.push(entry);
      entries.push(entry);
    }
  }
  return entries;
}

function outlineLine(entry: OutlineEntry): string {
  const name = entry.container
    ? [
        `${entry.container.kind[0]!.toUpperCase()}${entry.container.kind.slice(1)}`,
        entry.container.enum,
        entry.container.heading
          ? `— ${clip(entry.container.heading, 90)}`
          : null,
      ]
        .filter(Boolean)
        .join(" ")
    : "Sections outside any division or title";
  const range =
    entry.sections === 1
      ? clip(entry.first.locator, 40)
      : `${clip(entry.first.locator, 40)} to ${clip(entry.last.locator, 40)}`;
  const count = `${entry.sections} section${entry.sections === 1 ? "" : "s"}`;
  return `${"  ".repeat(entry.depth)}${name} · ${count} · ${range}\n`;
}

function outline(source: BillSource, max: number): string {
  const title = "OUTLINE\n";
  const tail = (omitted: number) =>
    omitted > 0 ? `and ${omitted} more containers.\n\n` : "\n";
  const room = max - title.length - tail(99_999).length;
  const render = (depth: number) =>
    takeWhileFits(outlineEntries(source, depth).map(outlineLine), room);
  const twoLevels = render(1);
  const chosen = twoLevels.omitted === 0 ? twoLevels : render(0);
  return `${title}${chosen.text}${tail(chosen.omitted)}`;
}

function noteQuotes(note: SectionNote): VerifiedQuote[] {
  const quotes = [
    ...note.effects.flatMap((e) => (e.quote ? [e.quote] : [])),
    ...note.figures.map((f) => f.quote),
  ];
  return quotes.filter(
    (quote, i) => quotes.findIndex((q) => q.text === quote.text) === i,
  );
}

function notesOnlyEntry({ section, note }: Analysed): string | null {
  const quotes = noteQuotes(note);
  if (quotes.length === 0) return null;
  return [
    sectionLabel("NOTES ONLY", section),
    note.gist,
    ...quotes.map((q) => `- “${q.text}” (${q.locator})`),
    "",
    "",
  ].join("\n");
}

function evidenceRanking(understanding: DigestUnderstanding): Analysed[] {
  const analysed = analysedSections(understanding);
  const byKey = new Map(analysed.map((a) => [a.section.key, a]));
  const { layer } = understanding.digest;
  const rounds = Math.max(0, ...layer.map((node) => node.highlights.length));
  const highlighted = Array.from({ length: rounds }, (_, round) =>
    layer.flatMap((node) => {
      const key = node.highlights[round];
      const hit = key ? byKey.get(key) : undefined;
      return hit ? [hit] : [];
    }),
  ).flat();
  return [...new Set([...highlighted, ...[...analysed].sort(byWeight)])];
}

/**
 * Sections in rank order, each complete or as its note with verified quotes.
 * A section whose text does not fit what is left is never cut.
 */
function evidencePack(understanding: DigestUnderstanding): string {
  let pack =
    "EVIDENCE (FULL TEXT is a complete official section. NOTES ONLY lists verified quotes from a section too long to include. Quote only from these entries and cite the key in brackets.)\n";
  for (const entry of evidenceRanking(understanding)) {
    const room = EVIDENCE_BUDGET - pack.length;
    if (room < SECTION_LABEL_MAX) break;
    const full = fullTextEntry(entry.section);
    const chosen = full.length <= room ? full : notesOnlyEntry(entry);
    if (chosen && chosen.length <= room) pack += chosen;
  }
  return pack;
}

/**
 * The source block of the brief prompt. In full mode it is every section
 * verbatim. In digest mode it is five blocks, each within its own budget, so
 * the whole is at most DIGEST_WRITER_INPUT_MAX whatever the size of the bill.
 * Throws WriterBudgetError if a block overflows, which only a bug can cause.
 */
export function composeWriterInput(
  understanding: CompleteUnderstanding,
): WriterInput {
  if (understanding.mode === "full") return composeFull(understanding.source);
  const text = bounded(
    "writer input",
    [
      bounded("header", coverageHeader(understanding), HEADER_BUDGET),
      bounded(
        "flag index",
        flagIndex(analysedSections(understanding)),
        FLAG_INDEX_BUDGET,
      ),
      bounded(
        "outline",
        outline(understanding.source, OUTLINE_BUDGET),
        OUTLINE_BUDGET,
      ),
      bounded("layer", renderLayer(understanding.digest.layer), LAYER_BUDGET),
      bounded("evidence pack", evidencePack(understanding), EVIDENCE_BUDGET),
    ].join(""),
    DIGEST_WRITER_INPUT_MAX,
  );
  return { text, chars: text.length };
}

function digestGrounding(understanding: DigestUnderstanding): string {
  const { layer } = understanding.digest;
  const head = `${versionLine(understanding.source)} ${understanding.source.sections.length} sections, summarised from section-by-section notes.\n\n`;
  const tail = (unlisted: number) =>
    unlisted > 0
      ? `${unlisted} further parts of the bill are not listed here.\n`
      : "";
  const outlineText = outline(understanding.source, 4_000);
  let room =
    GROUNDING_BUDGET - head.length - outlineText.length - tail(99_999).length;

  const ranked = layer
    .map((node, index) => ({ node, index }))
    .sort(
      (a, b) => b.node.maxSalience - a.node.maxSalience || a.index - b.index,
    );
  const headlines = new Map<number, string>();
  for (const { node, index } of ranked) {
    const line = `## ${node.label}\n${node.headline}\n`;
    if (line.length + 1 > room) continue;
    headlines.set(index, line);
    room -= line.length + 1;
  }
  const bodies = new Map<number, string>();
  for (const { node, index } of ranked) {
    const body = `${node.body}\n`;
    if (!headlines.has(index) || node.body === "" || body.length > room)
      continue;
    bodies.set(index, body);
    room -= body.length;
  }
  const listed = layer
    .flatMap((_, index) =>
      headlines.has(index)
        ? [`${headlines.get(index)}${bodies.get(index) ?? ""}\n`]
        : [],
    )
    .join("");
  return `${head}${outlineText}${listed}${tail(layer.length - headlines.size)}`;
}

/**
 * What research, the lens and the card summary read. Full mode: the complete
 * sectioned text. Digest mode: at most GROUNDING_BUDGET characters holding the
 * outline, then node labels and headlines, then node bodies, highest salience first.
 */
export function groundingFor(understanding: CompleteUnderstanding): Grounding {
  if (understanding.mode === "full") {
    return {
      kind: "bill-full",
      text: bounded(
        "grounding",
        understanding.source.sections.map(fullTextEntry).join(""),
        fullWriterInputMax(understanding.source.sections.length),
      ),
      key: understanding.source.textHash,
    };
  }
  const text = bounded(
    "grounding",
    digestGrounding(understanding),
    GROUNDING_BUDGET,
  );
  return { kind: "bill-digest", text, key: sha256(["grounding", text]) };
}

// The last alternative catches the subject-first form, "Penalties are not
// specified", where the topic word comes before the negation.
const ABSENCE_CLAIM =
  /\b(?:does not|doesn't|do not|did not|fails to|never|without|not|nothing in (?:the|this) (?:bill|text|act|measure))\s+(?:\w+\s+){0,2}?(?:specif|set|includ|establish|provid|mention|address|contain|say|state|list|defin|creat|impos|authoriz|appropriat|name|spell)\w*\b[^.;]{0,100}|\b(?:no(?! later| more| longer| less| fewer)|silent (?:on|about)|lacks?|omits?)\b[^.;]{0,60}|\b\w+(?:\s+\w+){0,3}\s+(?:is|are|was|were)\s+(?:not|never)\s+(?:\w+\s+){0,2}?(?:specif|set|includ|establish|provid|mention|address|contain|stat|list|defin|creat|impos|authoriz|appropriat|nam|spell)\w*\b[^.;]{0,60}|\b\w+(?:\s+\w+){0,3}\s+(?:isn't|aren't|wasn't|weren't)\s+(?:\w+\s+){0,2}?(?:specif|set|includ|establish|provid|mention|address|stat|list|defin|creat|impos|nam|spell)\w*\b[^.;]{0,60}|\b(?:leaves?|left)\s+(?:\w+\s+){0,3}?(?:unspecified|undefined|unaddressed|unstated|open)\b[^.;]{0,40}|\b\w+(?:\s+\w+){0,2}\s*:\s*(?:none|not specified|unspecified|not stated|n\/a)\b/gi;

/** A topic the brief may only call absent when the complete text never touches it. */
const ABSENCE_TOPICS: readonly {
  topic: string;
  claim: RegExp;
  inText: RegExp;
}[] = [
  {
    topic: "penalties",
    claim: /\bpenalt|\bfines?\b|\bpunish/i,
    // H.R. 7008 enforces its trading ban with a fee per violation and never says
    // "penalty", which is how its old brief came to claim there were none.
    inText:
      /\bpenalt(?:y|ies)\b|\bfine[sd]?\b|\bimprison|\benforce(?:ment|d)?\b|\bviolat(?:e|es|ed|ion|ions)\b/i,
  },
  {
    topic: "funding",
    claim: /\bfund|\bappropriat|\bmoney\b|\bcost/i,
    // "appropriate" (suitable) and a dollar fee are not funding.
    inText:
      /\bappropriat(?:ed|ion|ions)\b|\bfunds? (?:are |is )?(?:made )?available\b/i,
  },
  {
    topic: "deadlines",
    claim: /\bdeadline|\bdue dates?\b|\btime ?limit|\btimeline/i,
    inText:
      /\b(?:not|no) later than\b|\bwithin \d+ (?:days?|months?|years?)\b|\bdeadline/i,
  },
  {
    topic: "effective date",
    claim:
      /\beffective date|\btakes? effect|\bgo(?:es)? into effect|\bstart date/i,
    inText:
      /\beffective date\b|\btakes? effect\b|\bshall apply (?:to|beginning|with respect)/i,
  },
];

/**
 * Phrases in `texts` that say the bill is silent on penalties, funding,
 * deadlines or its effective date although the complete official text mentions
 * that topic. A keyword scan: it flags a contradiction, it does not prove one.
 */
export function findUnsupportedAbsenceClaims(
  texts: readonly string[],
  source: BillSource,
): string[] {
  const mentioned = new Map<string, boolean>();
  const textMentions = (topic: (typeof ABSENCE_TOPICS)[number]) => {
    let hit = mentioned.get(topic.topic);
    if (hit === undefined) {
      hit = source.sections.some(
        (s) => s.kind !== "toc" && topic.inText.test(s.text),
      );
      mentioned.set(topic.topic, hit);
    }
    return hit;
  };
  const unsupported = new Set<string>();
  for (const text of texts) {
    for (const [phrase] of text
      .replace(/[\u2018\u2019]/g, "'")
      .matchAll(ABSENCE_CLAIM)) {
      const contradicted = ABSENCE_TOPICS.some(
        (topic) => topic.claim.test(phrase) && textMentions(topic),
      );
      if (contradicted) unsupported.add(phrase.trim());
    }
  }
  return [...unsupported];
}
