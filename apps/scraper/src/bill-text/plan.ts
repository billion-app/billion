import { createHash } from "node:crypto";

import { BILL_ANALYSIS_VERSION } from "@acme/validators";

import type {
  BillSection,
  BillSource,
  ContainerRef,
  SectionKey,
  Sha256,
} from "./types.js";

/** Every size in this module is a count of UTF-16 code units, as `String.length` reports it. */

/** At or under this many characters of section text, a bill is read verbatim and never analysed. */
export const FULL_TEXT_BUDGET = 60_000;
export const PIECE_MAX = 24_000;
export const BATCH_MAX_CHARS = 40_000;
export const BATCH_MAX_PIECES = 24;
export const ANALYSIS_CONCURRENCY = 6;
/** Default cap on analysis calls shared by every bill in one scraper run. */
export const DEFAULT_CALL_BUDGET = 400;

export const DIGEST_INPUT_MAX = 48_000;
export const LAYER_BUDGET = 56_000;
/** Label line and separators around a layer node; `nodeCap` reserves it per group. */
export const NODE_OVERHEAD = 150;
/** A few large groups should still fill the layer rather than leave most of it unused. */
export const NODE_CAP_MAX = 6_000;
export const NODE_LABEL_MAX = 136;
export const NODE_HEADLINE_MAX = 160;
export const NODE_HIGHLIGHTS_MAX = 5;

export const HEADER_BUDGET = 1_500;
export const FLAG_INDEX_BUDGET = 2_500;
export const FLAG_LOCATORS_MAX = 12;
export const OUTLINE_BUDGET = 6_000;
export const EVIDENCE_BUDGET = 24_000;
export const GROUNDING_BUDGET = 24_000;
/** The largest source block a digest-mode writer prompt can carry. */
export const DIGEST_WRITER_INPUT_MAX =
  HEADER_BUDGET +
  FLAG_INDEX_BUDGET +
  OUTLINE_BUDGET +
  LAYER_BUDGET +
  EVIDENCE_BUDGET;
/** One `FULL TEXT [key] locator` line. */
export const SECTION_LABEL_MAX = 160;

export const NOTE_GIST_MAX = 400;
export const NOTE_EFFECTS_MAX = 4;
export const NOTE_EFFECT_MAX = 220;
export const NOTE_FIGURES_MAX = 3;
export const NOTE_FIGURE_LABEL_MAX = 80;
export const NOTE_FIGURE_VALUE_MAX = 80;
export const NOTE_UNSETTLED_MAX = 2;
export const NOTE_UNSETTLED_ITEM_MAX = 200;
export const QUOTE_MAX = 400;

/** A full-mode writer block: the header plus every section under its label line. */
export function fullWriterInputMax(sectionCount: number): number {
  return (
    HEADER_BUDGET + FULL_TEXT_BUDGET + sectionCount * (SECTION_LABEL_MAX + 3)
  );
}

export function sha256(parts: readonly (string | number)[]): Sha256 {
  return createHash("sha256")
    .update(JSON.stringify(parts))
    .digest("hex") as Sha256;
}

/** A contiguous span of one section, small enough for one note. */
export interface Piece {
  sectionKey: SectionKey;
  /** Zero-based position among the section's pieces. */
  index: number;
  /** How many pieces the section was cut into. */
  count: number;
  start: number;
  end: number;
  text: string;
  hash: Sha256;
}

/** The container headings a note is written under. Enums are left out so renumbering reuses notes. */
export function breadcrumb(path: readonly ContainerRef[]): string {
  return path
    .map((c) => (c.heading ? `${c.kind}: ${c.heading}` : c.kind))
    .join(" > ");
}

/** The cache key of a piece's note: everything the note model is shown, and nothing else. */
export function pieceHash(
  section: Pick<BillSection, "heading" | "path">,
  text: string,
): Sha256 {
  return sha256([
    "note",
    BILL_ANALYSIS_VERSION,
    section.heading ?? "",
    breadcrumb(section.path),
    text,
  ]);
}

function lineStart(text: string, offset: number): number {
  let i = offset;
  while (i > 0 && (text[i - 1] === " " || text[i - 1] === "\t")) i--;
  return i === 0 || text[i - 1] === "\n" ? i : offset;
}

function anchorDepth(label: string): number {
  return Math.max(1, label.split("(").length - 1);
}

type SeamFinder = (start: number, end: number) => number[];

function seamFinders(section: BillSection): SeamFinder[] {
  const { text, anchors } = section;
  const byDepth = new Map<number, number[]>();
  for (const anchor of anchors) {
    const depth = anchorDepth(anchor.label);
    const seams = byDepth.get(depth) ?? [];
    seams.push(lineStart(text, anchor.offset));
    byDepth.set(depth, seams);
  }
  const within = (seams: number[]) => (start: number, end: number) =>
    seams.filter((s) => s > start && s < end);
  const matches = (pattern: RegExp) => (start: number, end: number) => {
    const seams: number[] = [];
    pattern.lastIndex = start;
    for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
      const seam = m.index + m[0].length;
      if (seam >= end) break;
      if (seam > start) seams.push(seam);
    }
    return seams;
  };
  const hard: SeamFinder = (start, end) => {
    const seams: number[] = [];
    for (let s = start + PIECE_MAX; s < end; s += PIECE_MAX) {
      const splitsSurrogatePair = /[\uD800-\uDBFF]/.test(text[s - 1] ?? "");
      seams.push(splitsSurrogatePair ? s - 1 : s);
    }
    return seams;
  };
  return [
    ...[...byDepth.keys()]
      .sort((a, b) => a - b)
      .map((depth) => within(byDepth.get(depth) ?? [])),
    matches(/\n/g),
    matches(/[.;:!?]["”’)]*\s+/g),
    hard,
  ];
}

function cut(
  finders: readonly SeamFinder[],
  level: number,
  start: number,
  end: number,
): [number, number][] {
  if (end - start <= PIECE_MAX) return [[start, end]];
  const finder = finders[level];
  if (!finder) return [[start, end]];
  const seams = finder(start, end);
  if (seams.length === 0) return cut(finders, level + 1, start, end);

  const out: [number, number][] = [];
  const bounds = [start, ...seams, end];
  let open: [number, number] | null = null;
  for (let i = 0; i + 1 < bounds.length; i++) {
    const from = bounds[i]!;
    const to = bounds[i + 1]!;
    if (open && to - open[0] <= PIECE_MAX) {
      open[1] = to;
      continue;
    }
    if (open) out.push(open);
    open = null;
    if (to - from > PIECE_MAX) out.push(...cut(finders, level + 1, from, to));
    else open = [from, to];
  }
  if (open) out.push(open);
  return out;
}

/**
 * Cut one section into pieces whose texts concatenate to exactly `section.text`.
 * A cut falls on the shallowest structural label that works, then on a line
 * break, then after a sentence. A table of contents yields no pieces.
 */
export function sectionPieces(section: BillSection): Piece[] {
  if (section.kind === "toc") return [];
  const ranges = cut(seamFinders(section), 0, 0, section.text.length);
  return ranges.map(([start, end], index) => {
    const text = section.text.slice(start, end);
    return {
      sectionKey: section.key,
      index,
      count: ranges.length,
      start,
      end,
      text,
      hash: pieceHash(section, text),
    };
  });
}

export function toPieces(source: BillSource): Piece[] {
  return source.sections.flatMap(sectionPieces);
}

/** Greedy, in document order. A batch never exceeds either limit. */
export function packBatches(
  pieces: readonly Piece[],
  limits: { maxChars?: number; maxPieces?: number } = {},
): Piece[][] {
  const maxChars = limits.maxChars ?? BATCH_MAX_CHARS;
  const maxPieces = limits.maxPieces ?? BATCH_MAX_PIECES;
  const batches: Piece[][] = [];
  let open: Piece[] = [];
  let chars = 0;
  for (const piece of pieces) {
    const fits =
      open.length < maxPieces && chars + piece.text.length <= maxChars;
    if (open.length > 0 && !fits) {
      batches.push(open);
      open = [];
      chars = 0;
    }
    open.push(piece);
    chars += piece.text.length;
  }
  if (open.length > 0) batches.push(open);
  return batches;
}

/** What `planGroups` needs to know about one node of the layer being reduced. */
export interface GroupItem {
  path: readonly ContainerRef[];
  /** Rendered size of the node as a digest call will read it. */
  chars: number;
}

/** A run of consecutive items, `start` inclusive and `end` exclusive. */
export interface GroupRange {
  start: number;
  end: number;
}

function sameContainer(
  a: ContainerRef | undefined,
  b: ContainerRef | undefined,
) {
  if (!a || !b) return a === b;
  return a.kind === b.kind && a.enum === b.enum && a.heading === b.heading;
}

/**
 * Partition items into consecutive groups that each fit `max`, following the
 * container tree: a container that fits is one group, one that does not is
 * replaced by its children, and adjacent groups merge while they still fit. A
 * flat run that does not fit is cut into consecutive runs.
 */
export function planGroups(
  items: readonly GroupItem[],
  max: number = DIGEST_INPUT_MAX,
): GroupRange[] {
  const prefix = [0];
  for (const item of items)
    prefix.push(prefix[prefix.length - 1]! + item.chars);
  const size = (start: number, end: number) => prefix[end]! - prefix[start]!;

  const mergeAdjacent = (groups: GroupRange[]): GroupRange[] => {
    const merged: GroupRange[] = [];
    for (const group of groups) {
      const last = merged[merged.length - 1];
      if (last && size(last.start, group.end) <= max) last.end = group.end;
      else merged.push({ ...group });
    }
    return merged;
  };

  const plan = (start: number, end: number, depth: number): GroupRange[] => {
    if (end - start <= 1 || size(start, end) <= max) return [{ start, end }];
    const children: GroupRange[] = [];
    let childStart = start;
    for (let i = start + 1; i <= end; i++) {
      const boundary =
        i === end ||
        !sameContainer(items[i]!.path[depth], items[childStart]!.path[depth]);
      if (!boundary) continue;
      children.push({ start: childStart, end: i });
      childStart = i;
    }
    const isFlat = (child: GroupRange) =>
      items[child.start]!.path[depth] === undefined;
    return mergeAdjacent(
      children.flatMap((child) =>
        isFlat(child)
          ? Array.from({ length: child.end - child.start }, (_, k) => ({
              start: child.start + k,
              end: child.start + k + 1,
            }))
          : plan(child.start, child.end, depth + 1),
      ),
    );
  };

  return items.length === 0 ? [] : plan(0, items.length, 0);
}

/**
 * Characters a group's headline and body may use, so that `groups` nodes plus
 * their label overhead fit LAYER_BUDGET whenever there are at most 86 groups.
 */
export function nodeCap(groups: number): number {
  const share = Math.floor(LAYER_BUDGET / Math.max(1, groups)) - NODE_OVERHEAD;
  return Math.min(NODE_CAP_MAX, Math.max(500, share));
}
