import type { BillTextMode, NoteFlag } from "@acme/validators";

declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

export type Sha256 = Brand<string, "Sha256">;

/** Path-derived and unique within a version: "div-a/title-ii/subtitle-b/sec-219". */
export type SectionKey = Brand<string, "SectionKey">;

export interface BillIdentity {
  congress: number | null;
  billType: string;
  billNumber: string;
}

export type ContainerKind =
  | "division"
  | "title"
  | "subtitle"
  | "part"
  | "subpart"
  | "chapter"
  | "subchapter";

export interface ContainerRef {
  kind: ContainerKind;
  enum: string | null;
  heading: string | null;
}

/** Offset of a structural label inside `BillSection.text`; `label` is the cumulative enum chain, e.g. "(b)(2)(A)". */
export interface Anchor {
  offset: number;
  label: string;
}

/**
 * `section`: a bill section. `block`: text outside any section (appropriations
 * paragraphs, loose text under a container). `preamble`: a resolution's whereas
 * clauses. `toc`: a section that is a table of contents; stored complete, never
 * sent to a model.
 */
export type SectionKind = "section" | "block" | "preamble" | "toc";

export interface BillSection {
  key: SectionKey;
  kind: SectionKind;
  ordinal: number;
  path: readonly ContainerRef[];
  enum: string | null;
  heading: string | null;
  /** "Div. A, Sec. 219"; "Sec. 3"; "Preamble"; "Full text" for flat sources. */
  locator: string;
  /** Complete rendering, quoted blocks and tables included. Quotes are verified against this. */
  text: string;
  /** sha256(heading + "\n" + text). Enum and path are excluded so renumbering reuses notes. */
  textHash: Sha256;
  anchors: readonly Anchor[];
}

export interface BillSourceVersion {
  /** Version code from the document URL: "ih", "eh", "pcs", "enr"; "stored" for state text. */
  code: string;
  label: string;
  date: string | null;
  url: string;
}

/**
 * A complete official text. Constructed only by `parseBillXml` / `parseFlatText`,
 * which guarantee that the sections partition the document body.
 */
export interface BillSource {
  bill: BillIdentity;
  version: BillSourceVersion;
  structure: "xml" | "flat";
  /** Non-empty, document order, keys unique. */
  sections: readonly BillSection[];
  /** sha256 over the ordered (key, textHash) pairs. */
  textHash: Sha256;
  charCount: number;
}

/** Constructible only by `verifyQuote`, which proves `text` is a span of the named section. */
export type VerifiedQuote = Brand<
  { text: string; sectionKey: SectionKey; locator: string },
  "VerifiedQuote"
>;

export type { NoteFlag };

export interface SectionNote {
  /** 3 = headline material; 0 = short title, conforming edits. */
  salience: 0 | 1 | 2 | 3;
  flags: readonly NoteFlag[];
  gist: string;
  effects: readonly { what: string; quote: VerifiedQuote | null }[];
  figures: readonly { label: string; value: string; quote: VerifiedQuote }[];
  unsettled: readonly string[];
}

/** A section's coverage in a digest. `structural` = table of contents, no model call. */
export type SectionCoverage =
  | { status: "analysed"; note: SectionNote }
  | { status: "structural" }
  | { status: "unanalysed"; reason: string };

/** One node of the layer the writer reads. A leaf covers one piece of one section; a digest covers a run. */
export interface ReducedNode {
  /** Computed from group membership, never reported by a model. */
  coveredKeys: readonly SectionKey[];
  label: string;
  headline: string;
  body: string;
  highlights: readonly SectionKey[];
  maxSalience: 0 | 1 | 2 | 3;
}

export interface BillDigest {
  /** One entry per section. A section cut into several pieces is `analysed` when any piece has a note. */
  coverage: ReadonlyMap<SectionKey, SectionCoverage>;
  layer: readonly ReducedNode[];
  /** Locators of every piece the model failed on, e.g. "Sec. 5 (part 2 of 3)". Empty when all were read. */
  unanalysed: readonly string[];
}

/**
 * The only input the writer, research, lens and card summary accept for a bill.
 * `full`: the bill fits FULL_TEXT_BUDGET and is read verbatim, no analysis.
 * `digest`: every section has a coverage entry and the layer fits LAYER_BUDGET.
 */
export type Understanding =
  | {
      status: "complete";
      mode: Extract<BillTextMode, "full">;
      source: BillSource;
    }
  | {
      status: "complete";
      mode: Extract<BillTextMode, "digest">;
      source: BillSource;
      digest: BillDigest;
      calls: { notes: number; digests: number; cachedPieces: number };
    }
  | { status: "incomplete"; reason: string; missingPieces: number };

export type CompleteUnderstanding = Extract<
  Understanding,
  { status: "complete" }
>;

/** Shared by every bill in a scraper run so a run's analysis spend is capped. */
export interface CallBudget {
  tryConsume(): boolean;
  readonly used: number;
}

export interface WriterInput {
  /** The source block of the brief prompt. Bounded by construction. */
  readonly text: string;
  readonly chars: number;
}

export interface Grounding {
  kind: "bill-full" | "bill-digest" | "excerpt";
  text: string;
  /** Stable cache key for research: a text hash, never the text itself. */
  key: string;
}

export interface LocatedQuote {
  /** The official span as it appears in the section, not the model's typing. */
  text: string;
  sectionKey: SectionKey;
  locator: string;
}
