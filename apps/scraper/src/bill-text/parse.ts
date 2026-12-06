import { createHash } from "node:crypto";
import type { CheerioAPI } from "cheerio";
import { load } from "cheerio";

import type {
  Anchor,
  BillIdentity,
  BillSection,
  BillSource,
  BillSourceVersion,
  ContainerKind,
  ContainerRef,
  SectionKey,
  SectionKind,
  Sha256,
} from "./types";

/** The document cannot be turned into a complete, partitioned `BillSource`. */
export class BillParseError extends Error {
  override name = "BillParseError";
}

/**
 * What was downloaded is not a whole bill document: a cut file, an HTML error
 * page, or nothing. A property of the download, not of the bill, so a retry
 * answers it and a fallback to another format does not.
 */
export class BillDownloadError extends Error {
  override name = "BillDownloadError";
}

export interface BillSourceMeta {
  bill: BillIdentity;
  version: BillSourceVersion;
}

// cheerio does not re-export domhandler's node types and domhandler is not a
// direct dependency, so the element type is read off cheerio's own signature.
const firstElement = ($: CheerioAPI) => $("bill").get(0);
type XmlElement = NonNullable<ReturnType<typeof firstElement>>;
type XmlNode = XmlElement["children"][number];

const BODY_ROOTS = ["legis-body", "resolution-body", "amendment-body"];

const CONTAINER_KINDS: ReadonlySet<string> = new Set<ContainerKind>([
  "division",
  "title",
  "subtitle",
  "part",
  "subpart",
  "chapter",
  "subchapter",
]);

/** Levels whose header runs into the text on the same line: "(a) Header.—Text". */
const RUN_IN_LEVELS: ReadonlySet<string> = new Set([
  "subsection",
  "paragraph",
  "subparagraph",
  "clause",
  "subclause",
  "item",
  "subitem",
]);

const LINE_ELEMENTS: ReadonlySet<string> = new Set([
  "toc-entry",
  "multi-column-toc-entry",
  "ttitle",
  "list-item",
]);

const TOC_SHARE = 0.9;

const isElement = (node: XmlNode): node is XmlElement => "attribs" in node;

function textContent(node: XmlNode): string {
  if (node.nodeType === 3) return node.data;
  if (!("children" in node)) return "";
  let out = "";
  for (const child of node.children) out += textContent(child);
  return out;
}

const collapse = (text: string) => text.replace(/\s+/g, " ").trim();
const stripWhitespace = (text: string) => text.replace(/\s+/g, "");

function childNamed(el: XmlElement, name: string): XmlElement | null {
  for (const child of el.children) {
    if (isElement(child) && child.name === name) return child;
  }
  return null;
}

const sha256 = (text: string) =>
  createHash("sha256").update(text).digest("hex") as Sha256;

/**
 * Builds one unit's text. Whitespace is emitted lazily so the text never needs
 * a later trim: anchor and decoration offsets stay valid as recorded.
 */
class UnitWriter {
  private parts: string[] = [];
  private pendingSpace = false;
  private pendingBreak: number | null = null;
  private suppressSpace = false;
  private suppressBreak = false;
  length = 0;
  tocChars = 0;
  readonly anchors: Anchor[] = [];
  /** Spans of `text` that the parser added and the source does not contain. */
  readonly decorations: [start: number, end: number][] = [];

  private push(text: string) {
    this.parts.push(text);
    this.length += text.length;
  }

  private flush() {
    if (this.pendingBreak !== null) {
      this.push("\n" + "  ".repeat(this.pendingBreak));
    } else if (this.pendingSpace) {
      this.push(" ");
    }
    this.pendingBreak = null;
    this.pendingSpace = false;
  }

  breakLine(depth: number) {
    if (this.suppressBreak || this.length === 0) return;
    this.pendingBreak = Math.max(0, depth);
  }

  space() {
    if (this.length > 0 && !this.suppressSpace) this.pendingSpace = true;
  }

  source(raw: string) {
    const collapsed = raw.replace(/\s+/g, " ");
    if (collapsed === "") return;
    if (collapsed.startsWith(" ")) this.space();
    const core = collapsed.trim();
    if (core === "") return;
    this.flush();
    this.push(core);
    this.suppressSpace = false;
    this.suppressBreak = false;
    this.pendingSpace = collapsed.endsWith(" ");
  }

  private decorate(text: string) {
    this.decorations.push([this.length, this.length + text.length]);
    this.push(text);
  }

  /** The next content stays attached to the mark, even if it asks for a new line. */
  open(mark: string) {
    this.flush();
    this.decorate(mark);
    this.suppressSpace = true;
    this.suppressBreak = true;
  }

  close(mark: string) {
    const space = this.pendingSpace;
    this.pendingSpace = false;
    this.pendingBreak = null;
    this.decorate(mark);
    this.pendingSpace = space;
    this.suppressSpace = false;
    this.suppressBreak = false;
  }

  separator(mark: string) {
    this.pendingSpace = false;
    this.flush();
    this.decorate(mark);
    this.suppressSpace = true;
    this.suppressBreak = false;
  }

  anchor(label: string) {
    this.flush();
    this.anchors.push({ offset: this.length, label });
  }

  text() {
    return this.parts.join("");
  }
}

interface RenderContext {
  /** Indent depth for block-level children. */
  depth: number;
  /** Inside a quoted block: amendment text, so no anchors and no toc accounting. */
  quoted: boolean;
  /** Enum chain of the enclosing levels, e.g. "(b)(2)". */
  chain: string;
}

function renderInline(el: XmlElement, w: UnitWriter, ctx: RenderContext) {
  for (const child of el.children) renderNode(child, w, ctx);
}

function renderNode(node: XmlNode, w: UnitWriter, ctx: RenderContext) {
  if (node.nodeType === 3) {
    w.source(node.data);
    return;
  }
  if (!isElement(node)) {
    if (node.nodeType === 4) {
      for (const child of node.children) renderNode(child, w, ctx);
    }
    return;
  }

  switch (node.name) {
    case "quoted-block": {
      w.breakLine(ctx.depth);
      w.open("“");
      const quoted = { ...ctx, quoted: true };
      let after: XmlElement | null = null;
      for (const child of node.children) {
        if (isElement(child) && child.name === "after-quoted-block") {
          after = child;
        } else {
          renderNode(child, w, quoted);
        }
      }
      w.close("”");
      if (after) renderInline(after, w, ctx);
      return;
    }
    case "quote":
      w.open("“");
      renderInline(node, w, ctx);
      w.close("”");
      return;
    case "toc": {
      const start = w.length;
      renderInline(node, w, ctx);
      if (!ctx.quoted) w.tocChars += w.length - start;
      return;
    }
    case "row": {
      if (stripWhitespace(textContent(node)) === "") return;
      w.breakLine(ctx.depth);
      let cells = 0;
      for (const child of node.children) {
        if (isElement(child) && child.name === "entry") {
          if (cells > 0) w.separator(" | ");
          cells += 1;
        }
        renderNode(child, w, ctx);
      }
      return;
    }
    case "linebreak":
      w.breakLine(ctx.depth);
      return;
    case "continuation-text":
      w.breakLine(ctx.depth - 1);
      // Text after a list belongs to the level that holds the list, not to its last item.
      if (!ctx.quoted) w.anchor(ctx.chain);
      renderInline(node, w, ctx);
      return;
  }

  if (LINE_ELEMENTS.has(node.name)) {
    w.breakLine(ctx.depth);
    for (const child of node.children) {
      // toc-enum, level-header and target sit flush against each other in the XML.
      if (isElement(child)) w.space();
      renderNode(child, w, ctx);
    }
    return;
  }

  if (isLevel(node)) {
    renderLevel(node, w, ctx);
    return;
  }

  renderInline(node, w, ctx);
}

function isLevel(el: XmlElement): boolean {
  if (el.name === "text" || el.name === "header") return false;
  return el.children.some(
    (child) =>
      isElement(child) &&
      (child.name === "enum" ||
        child.name === "header" ||
        child.name === "text"),
  );
}

function renderLevel(el: XmlElement, w: UnitWriter, ctx: RenderContext) {
  const enumEl = childNamed(el, "enum");
  const headerEl = childNamed(el, "header");
  const enumText = enumEl ? collapse(textContent(enumEl)) : "";
  const chain = ctx.chain + enumText;
  const runIn = RUN_IN_LEVELS.has(el.name);

  w.breakLine(ctx.depth);
  if (enumText && !ctx.quoted) w.anchor(chain);
  if (enumEl) renderInline(enumEl, w, ctx);
  if (headerEl) {
    w.space();
    renderInline(headerEl, w, ctx);
    if (runIn) w.close(".—");
  }
  let firstText: "own-line" | "flush" | "spaced" = "spaced";
  if (!runIn && (enumEl || headerEl)) firstText = "own-line";
  else if (headerEl) firstText = "flush";
  renderLevelBody(el, w, { ...ctx, chain }, firstText);
}

/**
 * Renders the children of a level after its enum and header. The first `text`
 * child continues the head line; any later one is flush text and starts its own.
 */
function renderLevelBody(
  el: XmlElement,
  w: UnitWriter,
  ctx: RenderContext,
  firstText: "own-line" | "flush" | "spaced",
) {
  const inner = { ...ctx, depth: ctx.depth + 1 };
  let first = true;
  for (const child of el.children) {
    if (!isElement(child)) {
      renderNode(child, w, inner);
      continue;
    }
    if (child.name === "enum" || child.name === "header") continue;
    if (child.name === "text") {
      if (first) {
        if (firstText === "own-line") w.breakLine(ctx.depth);
        else if (firstText === "spaced") w.space();
      } else {
        w.breakLine(ctx.depth);
        if (!ctx.quoted) w.anchor(ctx.chain);
      }
      renderInline(child, w, inner);
    } else {
      renderNode(child, w, inner);
    }
    first = false;
  }
}

// A unit's own children sit at depth 0, one level above `renderLevelBody`'s inner depth.
const UNIT_ROOT: RenderContext = { depth: -1, quoted: false, chain: "" };

interface UnitDraft {
  kind: SectionKind;
  path: readonly ContainerRef[];
  pathKey: string;
  /** Last key segment before collision suffixes. */
  slug: string;
  /** Enum and header exactly as the source has them; `text` excludes both. */
  head: string;
  enum: string | null;
  heading: string | null;
  text: string;
  anchors: readonly Anchor[];
  decorations: readonly [number, number][];
}

type Chunk = { label: string } | { unit: UnitDraft };

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const cleanEnum = (text: string) => collapse(text).replace(/\.$/, "");

function hasUnquotedSection(el: XmlElement): boolean {
  for (const child of el.children) {
    if (!isElement(child) || child.name === "quoted-block") continue;
    if (child.name === "section" || hasUnquotedSection(child)) return true;
  }
  return false;
}

class DocumentWalk {
  readonly chunks: Chunk[] = [];
  private counters = new Map<string, number>();

  private next(scope: string): number {
    const n = (this.counters.get(scope) ?? 0) + 1;
    this.counters.set(scope, n);
    return n;
  }

  private kindOf(base: SectionKind, w: UnitWriter): SectionKind {
    return w.length > 0 && w.tocChars / w.length >= TOC_SHARE ? "toc" : base;
  }

  private draft(
    w: UnitWriter,
    fields: Omit<UnitDraft, "text" | "anchors" | "decorations">,
  ) {
    this.chunks.push({
      unit: {
        ...fields,
        text: w.text(),
        anchors: w.anchors,
        decorations: w.decorations,
      },
    });
  }

  preamble(el: XmlElement) {
    const w = new UnitWriter();
    renderLevelBody(el, w, UNIT_ROOT, "flush");
    this.draft(w, {
      kind: "preamble",
      path: [],
      pathKey: "",
      slug: "preamble",
      head: "",
      enum: null,
      heading: null,
    });
  }

  private section(
    el: XmlElement,
    path: readonly ContainerRef[],
    pathKey: string,
  ) {
    const enumEl = childNamed(el, "enum");
    const headerEl = childNamed(el, "header");
    const enumText = enumEl ? cleanEnum(textContent(enumEl)) : "";
    const w = new UnitWriter();
    renderLevelBody(el, w, UNIT_ROOT, "flush");
    this.draft(w, {
      kind: this.kindOf("section", w),
      path,
      pathKey,
      // "SEC. __." placeholders have an enum with nothing to key on.
      slug: slugify(enumText)
        ? `sec-${slugify(enumText)}`
        : `sec@${this.next(`${pathKey}/sec`)}`,
      head: `${enumEl ? textContent(enumEl) : ""}${headerEl ? textContent(headerEl) : ""}`,
      enum: enumText || null,
      heading: headerEl ? collapse(textContent(headerEl)) || null : null,
    });
  }

  private block(
    nodes: readonly XmlNode[],
    path: readonly ContainerRef[],
    pathKey: string,
  ) {
    const w = new UnitWriter();
    const ctx = { depth: 0, quoted: false, chain: "" };
    for (const node of nodes) renderNode(node, w, ctx);
    if (w.length === 0) return;
    this.draft(w, {
      kind: this.kindOf("block", w),
      path,
      pathKey,
      slug: `text@${this.next(`${pathKey}/text`)}`,
      head: "",
      enum: null,
      heading: null,
    });
  }

  walk(
    el: XmlElement,
    path: readonly ContainerRef[],
    pathKey: string,
    isContainer: boolean,
  ) {
    let loose: XmlNode[] = [];
    const flush = () => {
      if (loose.length > 0) this.block(loose, path, pathKey);
      loose = [];
    };

    for (const child of el.children) {
      if (!isElement(child)) {
        if (stripWhitespace(textContent(child)) !== "") loose.push(child);
        continue;
      }
      if (isContainer && (child.name === "enum" || child.name === "header")) {
        flush();
        this.chunks.push({ label: textContent(child) });
      } else if (CONTAINER_KINDS.has(child.name)) {
        flush();
        const kind = child.name as ContainerKind;
        const enumEl = childNamed(child, "enum");
        const headerEl = childNamed(child, "header");
        const enumText = enumEl ? cleanEnum(textContent(enumEl)) : "";
        const prefix = kind === "division" ? "div" : kind;
        const segment = slugify(enumText)
          ? `${prefix}-${slugify(enumText)}`
          : `${prefix}@${this.next(`${pathKey}/${prefix}`)}`;
        this.walk(
          child,
          [
            ...path,
            {
              kind,
              enum: enumText || null,
              heading: headerEl
                ? collapse(textContent(headerEl)) || null
                : null,
            },
          ],
          pathKey ? `${pathKey}/${segment}` : segment,
          true,
        );
      } else if (child.name === "section") {
        flush();
        this.section(child, path, pathKey);
      } else if (hasUnquotedSection(child)) {
        flush();
        this.walk(child, path, pathKey, false);
      } else {
        loose.push(child);
      }
    }
    flush();
  }
}

const CONTAINER_LABEL: Record<ContainerKind, string> = {
  division: "Div.",
  title: "Title",
  subtitle: "Subtitle",
  part: "Part",
  subpart: "Subpart",
  chapter: "Chapter",
  subchapter: "Subchapter",
};

const containerLocator = (ref: ContainerRef) =>
  ref.enum
    ? `${CONTAINER_LABEL[ref.kind]} ${ref.enum}`
    : CONTAINER_LABEL[ref.kind];

function unitName(unit: UnitDraft): string {
  if (unit.kind === "preamble") return "Preamble";
  if (unit.enum) return `Sec. ${unit.enum}`;
  return unit.slug.startsWith("sec@")
    ? "Unnumbered section"
    : "Unnumbered text";
}

function assignLocators(units: readonly UnitDraft[]): string[] {
  const short = units.map((unit) => {
    const divisions = unit.path.filter((ref) => ref.kind === "division");
    return [...divisions.map(containerLocator), unitName(unit)].join(", ");
  });
  const seen = new Map<string, number>();
  for (const locator of short) seen.set(locator, (seen.get(locator) ?? 0) + 1);
  // Numbering that restarts per division or title is ambiguous without the full path.
  return units.map((unit, i) =>
    seen.get(short[i]!) === 1 && (unit.enum !== null || unit.path.length === 0)
      ? short[i]!
      : [...unit.path.map(containerLocator), unitName(unit)].join(", "),
  );
}

function assignKeys(units: readonly UnitDraft[]): SectionKey[] {
  const soleBody =
    units.filter((unit) => unit.kind !== "preamble").length === 1 &&
    units.some((unit) => unit.slug === "text@1" && unit.pathKey === "");
  const seen = new Map<string, number>();
  return units.map((unit) => {
    let key = unit.pathKey ? `${unit.pathKey}/${unit.slug}` : unit.slug;
    if (soleBody && unit.kind !== "preamble") key = "body";
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    return (count === 1 ? key : `${key}~${count}`) as SectionKey;
  });
}

function withoutDecorations(unit: UnitDraft): string {
  let out = "";
  let at = 0;
  for (const [start, end] of unit.decorations) {
    out += unit.text.slice(at, start);
    at = end;
  }
  return out + unit.text.slice(at);
}

/**
 * Every source character belongs to exactly one unit, in order. Compared against
 * the DOM's own text content, so a walk that skips or repeats a node fails here.
 */
function assertPartition(expectedText: string, chunks: readonly Chunk[]) {
  const want = stripWhitespace(expectedText);
  let got = "";
  for (const chunk of chunks) {
    if ("label" in chunk) {
      got += stripWhitespace(chunk.label);
    } else {
      got += stripWhitespace(chunk.unit.head + withoutDecorations(chunk.unit));
    }
  }
  if (want === got) return;
  let i = 0;
  while (i < want.length && want[i] === got[i]) i += 1;
  throw new BillParseError(
    `Sections do not partition the bill body at character ${i}: ` +
      `source has "${want.slice(Math.max(0, i - 30), i + 30)}", ` +
      `sections have "${got.slice(Math.max(0, i - 30), i + 30)}"`,
  );
}

function buildSource(
  meta: BillSourceMeta,
  structure: BillSource["structure"],
  units: readonly UnitDraft[],
  locators: readonly string[],
): BillSource {
  const keys = assignKeys(units);
  const sections = units.map(
    (unit, i): BillSection => ({
      key: keys[i]!,
      kind: unit.kind,
      ordinal: i,
      path: unit.path,
      enum: unit.enum,
      heading: unit.heading,
      locator: locators[i]!,
      text: unit.text,
      textHash: sha256(`${unit.heading ?? ""}\n${unit.text}`),
      anchors: unit.anchors,
    }),
  );
  return {
    bill: meta.bill,
    version: meta.version,
    structure,
    sections,
    textHash: sha256(sections.map((s) => `${s.key}\0${s.textHash}\n`).join("")),
    charCount: sections.reduce((sum, s) => sum + s.text.length, 0),
  };
}

function assertWholeDocument(xml: string, $: CheerioAPI) {
  const root = $.root().children().get(0);
  if (!root || root.name.toLowerCase() === "html") {
    throw new BillDownloadError("Response is not a bill XML document");
  }
  // The parser closes open elements at end of input, so a cut download would
  // otherwise parse as a shorter bill.
  if (!xml.trimEnd().endsWith(`</${root.name}>`)) {
    throw new BillDownloadError(`Bill XML ends before </${root.name}>`);
  }
}

export function parseBillXml(xml: string, meta: BillSourceMeta): BillSource {
  const $ = load(xml, { xml: true });
  assertWholeDocument(xml, $);
  // A reported version keeps a committee's struck text: whole elements marked
  // changed="deleted", and inline <deleted-phrase> spans shown in strikethrough
  // (S. 68, Reported in Senate). It is not operative, and reading it beside its
  // replacement fuses old and new wording into one phrase.
  $(
    '[changed="deleted"], deleted-phrase, [reported-display-style="strikethrough"]',
  ).remove();

  const selector = BODY_ROOTS.join(",");
  const roots = $(selector)
    .toArray()
    .filter(
      (el): el is XmlElement =>
        "attribs" in el &&
        $(el).parents(`${selector},quoted-block`).length === 0,
    );
  if (roots.length === 0) {
    throw new BillParseError(`Bill XML has none of: ${BODY_ROOTS.join(", ")}`);
  }

  const walk = new DocumentWalk();
  let expected = "";
  const preamble = $("preamble").get(0);
  if (preamble && $(preamble).parents(selector).length === 0) {
    expected += $(preamble).text();
    walk.preamble(preamble);
  }
  for (const root of roots) {
    expected += $(root).text();
    walk.walk(root, [], "", false);
  }

  assertPartition(expected, walk.chunks);
  const units = walk.chunks.flatMap((chunk) =>
    "unit" in chunk ? [chunk.unit] : [],
  );
  if (units.every((unit) => unit.text === "")) {
    throw new BillParseError("Bill XML body has no text");
  }

  const locators = assignLocators(units);
  const body = units.filter((unit) => unit.kind !== "preamble");
  if (body.length === 1 && body[0]!.enum === null) {
    locators[units.indexOf(body[0]!)] = "Body text";
  }
  return buildSource(meta, "xml", units, locators);
}

/** One unit holding the whole text. No splitting on "SEC.": a wrong split mislabels every locator after it. */
export function parseFlatText(text: string, meta: BillSourceMeta): BillSource {
  const body = text.replace(/\r\n?/g, "\n").trim();
  if (body === "") throw new BillParseError("Bill text is empty");
  const unit: UnitDraft = {
    kind: "block",
    path: [],
    pathKey: "",
    slug: "text@1",
    head: "",
    enum: null,
    heading: null,
    text: body,
    anchors: [],
    decorations: [],
  };
  return buildSource(meta, "flat", [unit], ["Full text"]);
}

/** "Div. A, Sec. 219(b)(2)" for the innermost labelled level at or before `offset`. */
export function locatorFor(section: BillSection, offset: number): string {
  if (section.kind !== "section" && section.kind !== "toc")
    return section.locator;
  let label = "";
  for (const anchor of section.anchors) {
    if (anchor.offset > offset) break;
    label = anchor.label;
  }
  return label.startsWith("(") ? `${section.locator}${label}` : section.locator;
}
