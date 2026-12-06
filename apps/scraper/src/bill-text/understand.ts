import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { generateText, Output } from "ai";
import { inArray } from "drizzle-orm";
import pLimit from "p-limit";
import { z } from "zod";

import type { db } from "@acme/db/client";
import { BILL_ANALYSIS_VERSION, NoteFlagSchema } from "@acme/validators";

import type { Piece } from "./plan.js";
import type {
  BillSection,
  BillSource,
  CallBudget,
  ContainerRef,
  NoteFlag,
  ReducedNode,
  SectionCoverage,
  SectionKey,
  SectionNote,
  Understanding,
} from "./types.js";
import { getStructuredLlm } from "../utils/ai/provider.js";
import {
  AIRateLimitError,
  isRateLimitError,
  rateLimitHit,
  setRateLimitHit,
} from "../utils/ai/text-generation.js";
import { trackLLMUsage } from "../utils/costs.js";
import { createLogger } from "../utils/log.js";
import {
  clip,
  composeWriterInput,
  noteBody,
  renderLayer,
  sectionChars,
  verifyQuote,
} from "./evidence.js";
import {
  ANALYSIS_CONCURRENCY,
  breadcrumb,
  DIGEST_WRITER_INPUT_MAX,
  FULL_TEXT_BUDGET,
  fullWriterInputMax,
  LAYER_BUDGET,
  NODE_HEADLINE_MAX,
  NODE_HIGHLIGHTS_MAX,
  NODE_LABEL_MAX,
  nodeCap,
  NOTE_EFFECT_MAX,
  NOTE_EFFECTS_MAX,
  NOTE_FIGURE_LABEL_MAX,
  NOTE_FIGURE_VALUE_MAX,
  NOTE_FIGURES_MAX,
  NOTE_GIST_MAX,
  NOTE_UNSETTLED_ITEM_MAX,
  NOTE_UNSETTLED_MAX,
  packBatches,
  planGroups,
  sha256,
  toPieces,
} from "./plan.js";

const logger = createLogger("bill-text");

export function createCallBudget(limit: number): CallBudget {
  let used = 0;
  return {
    tryConsume() {
      if (used >= limit) return false;
      used++;
      return true;
    },
    get used() {
      return used;
    },
  };
}

export interface AnalysisCacheRow {
  key: string;
  kind: "note" | "digest";
  value: unknown;
}

/**
 * Content-addressed model output. A key names the exact input of one note or
 * digest, so a row is valid for any bill, and a second write of a key is a no-op.
 */
export interface AnalysisCache {
  getMany(keys: readonly string[]): Promise<Map<string, unknown>>;
  putMany(rows: readonly AnalysisCacheRow[]): Promise<void>;
}

export function createMemoryAnalysisCache(): AnalysisCache & {
  readonly size: number;
} {
  const rows = new Map<string, unknown>();
  return {
    async getMany(keys) {
      const found = new Map<string, unknown>();
      for (const key of keys) {
        if (rows.has(key)) found.set(key, structuredClone(rows.get(key)));
      }
      return found;
    },
    async putMany(incoming) {
      for (const row of incoming) {
        if (!rows.has(row.key)) rows.set(row.key, structuredClone(row.value));
      }
    },
    get size() {
      return rows.size;
    },
  };
}

type AnalysisCacheTable = PgTable & {
  key: PgColumn;
  kind: PgColumn;
  output: PgColumn;
  modelVersion: PgColumn;
};

const CACHE_READ_CHUNK = 500;

/**
 * The durable cache. `table` is the `bill_analysis_cache` table: `key` primary
 * key, `kind`, jsonb `output`, `modelVersion`. The caller passes it in so this
 * module does not depend on the schema that adds it.
 */
export function createDrizzleAnalysisCache(
  executor: Pick<typeof db, "select" | "insert">,
  table: AnalysisCacheTable,
  modelVersion: () => string,
): AnalysisCache {
  return {
    async getMany(keys) {
      const found = new Map<string, unknown>();
      for (let i = 0; i < keys.length; i += CACHE_READ_CHUNK) {
        const rows = await executor
          .select({ key: table.key, output: table.output })
          .from(table)
          .where(inArray(table.key, keys.slice(i, i + CACHE_READ_CHUNK)));
        for (const row of rows) found.set(String(row.key), row.output);
      }
      return found;
    },
    async putMany(rows) {
      if (rows.length === 0) return;
      await executor
        .insert(table)
        .values(
          rows.map((row) => ({
            key: row.key,
            kind: row.kind,
            output: row.value,
            modelVersion: modelVersion(),
          })),
        )
        .onConflictDoNothing();
    },
  };
}

const RawNoteSchema = z.object({
  salience: z.number(),
  flags: z.array(z.string()).default([]),
  gist: z.string(),
  effects: z
    .array(z.object({ what: z.string(), quote: z.string().nullish() }))
    .default([]),
  figures: z
    .array(
      z.object({ label: z.string(), value: z.string(), quote: z.string() }),
    )
    .default([]),
  unsettled: z.array(z.string()).default([]),
});
type RawNote = z.infer<typeof RawNoteSchema>;

const IdentifiedNoteSchema = RawNoteSchema.extend({ piece: z.string() });
const NotesReplySchema = z.object({ notes: z.array(IdentifiedNoteSchema) });
const NotesEnvelopeSchema = z.object({ notes: z.array(z.unknown()) });

const DigestReplySchema = z.object({
  headline: z.string(),
  body: z.string(),
  highlights: z.array(z.string()).default([]),
});

export interface NoteRequest {
  prompt: string;
  /** `id` is the handle the reply must echo in each note's `piece` field. */
  pieces: readonly { id: string; hash: string; text: string }[];
}

export interface DigestRequest {
  prompt: string;
  /** Characters the headline and body may use together. */
  cap: number;
  /** Section keys the reply may name in `highlights`. */
  keys: readonly SectionKey[];
}

/**
 * The model behind analysis. Replies are untrusted: `understandBill` validates
 * them. Throw `AIRateLimitError` to defer the whole bill; any other error
 * counts as one failed call for the pieces or group in the request.
 */
export interface NoteModel {
  notes(request: NoteRequest): Promise<unknown>;
  digest(request: DigestRequest): Promise<unknown>;
}

export function createLlmNoteModel(): NoteModel {
  const call = async (
    prompt: string,
    schema: z.ZodType,
    maxOutputTokens: number,
  ): Promise<unknown> => {
    if (rateLimitHit) throw new AIRateLimitError();
    try {
      const { output, usage } = await generateText({
        model: getStructuredLlm(),
        output: Output.object({ schema }),
        prompt,
        maxOutputTokens,
      });
      trackLLMUsage(usage.inputTokens, usage.outputTokens);
      return output;
    } catch (error) {
      if (!isRateLimitError(error)) throw error;
      setRateLimitHit(true);
      throw new AIRateLimitError();
    }
  };
  return {
    notes: (request) => call(request.prompt, NotesReplySchema, 16_000),
    digest: (request) => call(request.prompt, DigestReplySchema, 4_000),
  };
}

const NOTE_RULES = `You are reading parts of a bill so that an editor can later write a plain, nonpartisan brief of the whole bill. Each part below is a section of the bill, or one piece of a long section. Write one note per part.

Rules:
- Describe mechanics only: who must or may do what, to whom, by when, with what money or penalty. Prefer the verbs creates, repeals, expands, restricts, requires, waives, funds, transfers. No praise, blame, motive, prediction, or either party's framing.
- Use only the text of the part. Never add facts from memory, including what a cited law says.
- "piece": the id in square brackets above the part, for example "P3". Return exactly one note for every part.
- "salience": 3 = a reader of a one-page brief must hear about this (a new program, right, ban, penalty, or large sum). 2 = a real change of narrower reach. 1 = a report, study, technical or administrative change. 0 = short title, table of contents, conforming or clerical edits.
- "flags": every one that applies, from: ${NoteFlagSchema.options.join(", ")}. "penalty" covers fines, civil or criminal penalties and offenses. "funding" covers amounts authorized, appropriated or limited. "deadline" covers any date or period by which something must happen. "sunset" covers an expiry or termination. "report_only" means the part only requires a report, study or briefing.
- "gist": one or two plain sentences, at most ${NOTE_GIST_MAX} characters, saying what the part does.
- "effects": at most ${NOTE_EFFECTS_MAX}. Each "what" is one sentence of at most ${NOTE_EFFECT_MAX} characters. Each "quote" is copied character for character from that same part, one continuous run of 20 to 300 characters, or null if you cannot copy one.
- "figures": at most ${NOTE_FIGURES_MAX} numbers the text states (an amount, count, percentage, date or duration). "label" says what the number is, "value" is the number as written, and "quote" is the copied run of text that contains it. Leave a figure out if you cannot quote it.
- "unsettled": at most ${NOTE_UNSETTLED_MAX} things the text itself leaves to a later decision, such as a fee the Secretary sets by rule. Do not list things you merely cannot see from here.
- Code compares every quote with the official text and discards any that does not match, so never paraphrase inside a quote.`;

function notePrompt(
  batch: readonly { id: string; piece: Piece; section: BillSection }[],
): string {
  const parts = batch.map(({ id, piece, section }) => {
    const context = [
      breadcrumb(section.path),
      section.heading,
      piece.count > 1 ? "one piece of a longer section" : null,
    ].filter(Boolean);
    return `[${id}] ${context.join(" | ")}\n<<<\n${piece.text}\n>>>`;
  });
  return `${NOTE_RULES}\n\nParts:\n\n${parts.join("\n\n")}`;
}

function digestPrompt(input: string, cap: number): string {
  return `You are condensing notes on a run of consecutive sections of one bill so that an editor can write a plain, nonpartisan brief of the whole bill. Each entry below is a note on one section, or an earlier summary of several sections.

Rules:
- Use only what the entries say. Mechanics only: no praise, blame, motive, prediction, or either party's framing.
- "headline": one sentence of at most ${NODE_HEADLINE_MAX} characters naming what this run of sections mainly does.
- "body": at most ${cap - NODE_HEADLINE_MAX} characters. Name the provisions with the largest effect on people, money, penalties and deadlines, with their section labels and figures, before anything routine. Account for the rest by category, for example "nine sections require reports". Never drop a high-salience penalty, sum or deadline to make room for routine material.
- "highlights": at most ${NODE_HIGHLIGHTS_MAX} section keys, copied from the square brackets in the entries, for the sections a reader most needs to see in full.

Entries:

${input}`;
}

/** A note as the cache holds it: quotes are official wording, stored without the section they sit in. */
type StoredNote = RawNote;

function groundNote(
  raw: RawNote,
  section: BillSection,
  piece: Piece,
): SectionNote | null {
  const gist = clip(raw.gist, NOTE_GIST_MAX);
  if (gist === "") return null;
  const salience = Math.min(3, Math.max(0, Math.round(raw.salience)));
  const validFlags = new Set(
    raw.flags.filter((f): f is NoteFlag => NoteFlagSchema.safeParse(f).success),
  );
  return {
    salience: salience as SectionNote["salience"],
    flags: NoteFlagSchema.options.filter((flag) => validFlags.has(flag)),
    gist,
    effects: raw.effects
      .filter((e) => e.what.trim() !== "")
      .slice(0, NOTE_EFFECTS_MAX)
      .map((e) => ({
        what: clip(e.what, NOTE_EFFECT_MAX),
        quote: e.quote ? verifyQuote(section, e.quote, piece) : null,
      })),
    figures: raw.figures
      .flatMap((f) => {
        const quote = verifyQuote(section, f.quote, piece);
        const label = clip(f.label, NOTE_FIGURE_LABEL_MAX);
        const value = clip(f.value, NOTE_FIGURE_VALUE_MAX);
        return quote && label && value ? [{ label, value, quote }] : [];
      })
      .slice(0, NOTE_FIGURES_MAX),
    unsettled: raw.unsettled
      .filter((u) => u.trim() !== "")
      .slice(0, NOTE_UNSETTLED_MAX)
      .map((u) => clip(u, NOTE_UNSETTLED_ITEM_MAX)),
  };
}

function storable(note: SectionNote): StoredNote {
  return {
    salience: note.salience,
    flags: [...note.flags],
    gist: note.gist,
    effects: note.effects.map((e) => ({
      what: e.what,
      quote: e.quote?.text ?? null,
    })),
    figures: note.figures.map((f) => ({ ...f, quote: f.quote.text })),
    unsettled: [...note.unsettled],
  };
}

function interleave<T>(lists: readonly (readonly T[])[], max: number): T[] {
  const out: T[] = [];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let i = 0; i < longest && out.length < max; i++) {
    for (const list of lists) {
      if (i < list.length && out.length < max) out.push(list[i]!);
    }
  }
  return out;
}

/** One note for a section that was read in several pieces, within the same caps as any note. */
function mergeNotes(notes: readonly SectionNote[]): SectionNote {
  if (notes.length === 1) return notes[0]!;
  const flags = new Set(notes.flatMap((n) => n.flags));
  let gist = "";
  for (const note of notes) {
    const next = gist ? `${gist} ${note.gist}` : note.gist;
    if (gist && next.length > NOTE_GIST_MAX) break;
    gist = next;
  }
  return {
    salience: Math.max(
      ...notes.map((n) => n.salience),
    ) as SectionNote["salience"],
    flags: NoteFlagSchema.options.filter((flag) => flags.has(flag)),
    gist,
    effects: interleave(
      notes.map((n) => n.effects),
      NOTE_EFFECTS_MAX,
    ),
    figures: interleave(
      notes.map((n) => n.figures),
      NOTE_FIGURES_MAX,
    ),
    unsettled: interleave(
      notes.map((n) => n.unsettled),
      NOTE_UNSETTLED_MAX,
    ),
  };
}

type Halt = { kind: "budget" } | { kind: "error"; error: unknown } | null;

/** Shared by every call of one `understandBill` run. Once halted, no further call starts. */
interface Run {
  budget: CallBudget;
  model: NoteModel;
  cache: AnalysisCache;
  limit: ReturnType<typeof pLimit>;
  label: string;
  halt: Halt;
  calls: { notes: number; digests: number };
  /** What the run set out to do, counted whether or not the budget let it. */
  planned: { noteBatches: number; groups: number; cachedGroups: number };
}

/**
 * Run tasks under the concurrency limit and wait for all of them, so that
 * calls already in flight finish and store their results before the run
 * returns or throws.
 */
async function runAll(run: Run, tasks: readonly (() => Promise<void>)[]) {
  await Promise.all(
    tasks.map((task) =>
      run.limit(async () => {
        if (run.halt) return;
        try {
          await task();
        } catch (error) {
          run.halt ??= { kind: "error", error };
        }
      }),
    ),
  );
  if (run.halt?.kind === "error") throw run.halt.error;
}

type CallResult =
  | { status: "replied"; reply: unknown }
  | { status: "failed" }
  | { status: "refused" };

/** Make one model call against the budget. `refused` means the budget is spent and the run is halted. */
async function callModel(
  run: Run,
  kind: "notes" | "digests",
  call: () => Promise<unknown>,
): Promise<CallResult> {
  if (!run.budget.tryConsume()) {
    run.halt ??= { kind: "budget" };
    return { status: "refused" };
  }
  run.calls[kind]++;
  try {
    return { status: "replied", reply: await call() };
  } catch (error) {
    if (error instanceof AIRateLimitError) throw error;
    logger.warn(`${run.label}: ${kind} call failed`, String(error));
    return { status: "failed" };
  }
}

interface NoteOutcome {
  stored: Map<string, StoredNote>;
  /**
   * Hashes of pieces the model answered twice without a usable note. Only
   * these may be declared unanalysed: a call that errored says nothing about
   * the piece, so a piece it touched stays missing and the bill is deferred.
   */
  failed: Set<string>;
  cachedPieces: number;
  /** The model produced nothing usable, which points at the provider and not at any piece. */
  modelDown: boolean;
}

async function analysePieces(
  run: Run,
  pieces: readonly Piece[],
  sectionOf: (piece: Piece) => BillSection,
): Promise<NoteOutcome> {
  const unique = [...new Map(pieces.map((p) => [p.hash, p])).values()];
  const stored = new Map<string, StoredNote>();
  const cached = await run.cache.getMany(unique.map((p) => p.hash));
  for (const piece of unique) {
    const hit = RawNoteSchema.safeParse(cached.get(piece.hash));
    if (hit.success) stored.set(piece.hash, hit.data);
  }
  const cachedPieces = stored.size;
  const attempts = new Map<string, { rejected: number; errored: number }>();
  const failed = new Set<string>();
  const exhausted = new Set<string>();

  const analyseBatch = async (batch: readonly Piece[]) => {
    const entries = batch.map((piece, i) => ({
      id: `P${i + 1}`,
      piece,
      section: sectionOf(piece),
    }));
    const result = await callModel(run, "notes", () =>
      run.model.notes({
        prompt: notePrompt(entries),
        pieces: entries.map(({ id, piece }) => ({
          id,
          hash: piece.hash,
          text: piece.text,
        })),
      }),
    );
    if (result.status === "refused") return;

    const envelope = NotesEnvelopeSchema.safeParse(
      result.status === "replied" ? result.reply : undefined,
    );
    const byId = new Map<string, RawNote>();
    for (const item of envelope.success ? envelope.data.notes : []) {
      const note = IdentifiedNoteSchema.safeParse(item);
      if (note.success && !byId.has(note.data.piece)) {
        byId.set(note.data.piece, note.data);
      }
    }
    const rows: { key: string; kind: "note"; value: StoredNote }[] = [];
    for (const { id, piece, section } of entries) {
      const raw = byId.get(id);
      const note = raw ? groundNote(raw, section, piece) : null;
      if (note) {
        const value = storable(note);
        stored.set(piece.hash, value);
        rows.push({ key: piece.hash, kind: "note", value });
        continue;
      }
      const tally = attempts.get(piece.hash) ?? { rejected: 0, errored: 0 };
      if (result.status === "failed") tally.errored++;
      else tally.rejected++;
      attempts.set(piece.hash, tally);
      if (tally.rejected >= 2) failed.add(piece.hash);
      else if (tally.rejected + tally.errored >= 2) exhausted.add(piece.hash);
    }
    await run.cache.putMany(rows);
  };

  const pending = () =>
    unique.filter(
      (p) =>
        !stored.has(p.hash) && !failed.has(p.hash) && !exhausted.has(p.hash),
    );

  let modelDown = false;
  for (
    let round = 0;
    pending().length > 0 && !run.halt && !modelDown;
    round++
  ) {
    const isRetry = round > 0;
    const before = stored.size;
    // A piece that failed once is retried alone, so one bad piece cannot take its neighbours down with it.
    const batches = packBatches(pending(), isRetry ? { maxPieces: 1 } : {});
    if (!isRetry) run.planned.noteBatches = batches.length;
    await runAll(
      run,
      batches.map((batch) => () => analyseBatch(batch)),
    );
    // Two or more separate first calls with nothing to show is an outage. Retrying each piece alone would spend the budget on it.
    // A run the budget halted made no calls at all, which says nothing about the model.
    modelDown =
      !run.halt && !isRetry && batches.length >= 2 && stored.size === before;
  }
  modelDown ||= unique.length > 0 && stored.size === 0 && !run.halt;
  return { stored, failed, cachedPieces, modelDown };
}

/** A node of the layer under reduction, with what grouping and labelling need. */
interface LayerEntry {
  node: ReducedNode;
  path: readonly ContainerRef[];
  first: BillSection;
  last: BillSection;
  /** Keys a digest of this entry may highlight. */
  citable: readonly SectionKey[];
}

function digestInput(entry: LayerEntry): string {
  const { node } = entry;
  return [
    `## ${node.label}`,
    `Keys: ${entry.citable.map((key) => `[${key}]`).join(" ") || "none"}`,
    `Salience: ${node.maxSalience}`,
    node.headline,
    node.body,
    "",
    "",
  ].join("\n");
}

function pieceLocator(section: BillSection, piece: Piece): string {
  return piece.count > 1
    ? `${section.locator} (part ${piece.index + 1} of ${piece.count})`
    : section.locator;
}

function leafEntry(
  section: BillSection,
  label: string,
  note: Pick<ReducedNode, "headline" | "body" | "maxSalience">,
): LayerEntry {
  return {
    node: {
      coveredKeys: [section.key],
      label: clip(label, NODE_LABEL_MAX),
      highlights: [],
      ...note,
    },
    path: section.path,
    first: section,
    last: section,
    citable: [section.key],
  };
}

function commonPath(
  a: readonly ContainerRef[],
  b: readonly ContainerRef[],
): ContainerRef[] {
  const shared: ContainerRef[] = [];
  for (let i = 0; i < a.length && i < b.length; i++) {
    const [x, y] = [a[i]!, b[i]!];
    if (x.kind !== y.kind || x.enum !== y.enum || x.heading !== y.heading)
      break;
    shared.push(x);
  }
  return shared;
}

function groupLabel(members: readonly LayerEntry[]): string {
  const first = members[0]!.first;
  const last = members[members.length - 1]!.last;
  const sections = new Set(members.flatMap((m) => m.node.coveredKeys)).size;
  const containers = commonPath(first.path, last.path)
    .map((c) =>
      `${c.kind[0]!.toUpperCase()}${c.kind.slice(1)} ${c.enum ?? ""}`.trim(),
    )
    .join(", ");
  const range =
    first === last ? first.locator : `${first.locator} to ${last.locator}`;
  return clip(
    `${containers ? `${containers}: ` : ""}${range} (${sections} section${sections === 1 ? "" : "s"})`,
    NODE_LABEL_MAX,
  );
}

async function digestGroup(
  run: Run,
  members: readonly LayerEntry[],
  cap: number,
  input: string,
  cached: unknown,
  key: string,
): Promise<LayerEntry | null> {
  const citable = [...new Set(members.flatMap((m) => m.citable))];
  const prompt = digestPrompt(input, cap);
  const allowed = new Set<string>(citable);
  const parse = (reply: unknown) => {
    const parsed = DigestReplySchema.safeParse(reply);
    if (!parsed.success || parsed.data.headline.trim() === "") return null;
    const headline = clip(parsed.data.headline, NODE_HEADLINE_MAX);
    return {
      headline,
      body: clip(parsed.data.body, cap - headline.length),
      highlights: [...new Set(parsed.data.highlights)]
        .filter((k): k is SectionKey => allowed.has(k))
        .slice(0, NODE_HIGHLIGHTS_MAX),
    };
  };

  let digest = parse(cached);
  for (let attempt = 0; attempt < 2 && !digest; attempt++) {
    const result = await callModel(run, "digests", () =>
      run.model.digest({ prompt, cap, keys: citable }),
    );
    if (result.status === "refused") return null;
    digest = result.status === "replied" ? parse(result.reply) : null;
    if (digest)
      await run.cache.putMany([{ key, kind: "digest", value: digest }]);
  }
  // No stand-in: cutting the members' lines to fit the cap would drop
  // sections while the header still counted them as read.
  if (!digest) {
    logger.warn(`${run.label}: a digest failed twice; deferring the bill`);
    return null;
  }
  const { headline, body, highlights } = digest;
  const first = members[0]!.first;
  const last = members[members.length - 1]!.last;
  return {
    node: {
      coveredKeys: [...new Set(members.flatMap((m) => m.node.coveredKeys))],
      label: groupLabel(members),
      headline,
      body,
      highlights,
      maxSalience: Math.max(
        ...members.map((m) => m.node.maxSalience),
      ) as ReducedNode["maxSalience"],
    },
    path: commonPath(first.path, last.path),
    first,
    last,
    citable: highlights,
  };
}

/** Reduce until the layer fits LAYER_BUDGET. Returns null when the budget ran out or a digest failed twice. */
async function reduce(
  run: Run,
  leaves: readonly LayerEntry[],
): Promise<LayerEntry[] | null> {
  let level = [...leaves];
  while (renderLayer(level.map((e) => e.node)).length > LAYER_BUDGET) {
    const inputs = level.map(digestInput);
    const groups = planGroups(
      level.map((entry, i) => ({ path: entry.path, chars: inputs[i]!.length })),
    );
    if (groups.length >= level.length) {
      throw new Error(
        `${run.label}: reduce made no progress at ${level.length} nodes`,
      );
    }
    const cap = nodeCap(groups.length);
    const plans = groups.map((group) => {
      const input = inputs.slice(group.start, group.end).join("");
      return {
        members: level.slice(group.start, group.end),
        input,
        key: sha256(["digest", BILL_ANALYSIS_VERSION, cap, input]),
      };
    });
    const cached = await run.cache.getMany(plans.map((p) => p.key));
    run.planned.groups += plans.length;
    run.planned.cachedGroups += plans.filter((p) => cached.has(p.key)).length;
    const next: (LayerEntry | null)[] = plans.map(() => null);
    await runAll(
      run,
      plans.map((plan, i) => async () => {
        next[i] = await digestGroup(
          run,
          plan.members,
          cap,
          plan.input,
          cached.get(plan.key),
          plan.key,
        );
      }),
    );
    const done = next.filter((entry) => entry !== null);
    if (done.length < plans.length) return null;
    level = done;
  }
  return level;
}

export interface UnderstandDeps {
  /** Shared across the bills of one scraper run. See DEFAULT_CALL_BUDGET. */
  budget: CallBudget;
  model?: NoteModel;
  cache?: AnalysisCache;
  concurrency?: number;
  /** Names the bill in logs, e.g. "H.R. 8800". Never sent to the model. */
  label: string;
}

/**
 * Read a bill for the writer. A bill within FULL_TEXT_BUDGET is returned as
 * is, with no model call. A longer one gets a note per piece and is reduced
 * along its structure until the notes fit LAYER_BUDGET.
 *
 * Notes and digests are cached by content as each call returns, so a run that
 * stops early (`incomplete`, or a thrown AIRateLimitError) loses nothing and
 * the next run pays only for what is missing.
 */
export async function understandBill(
  source: BillSource,
  deps: UnderstandDeps,
): Promise<Understanding> {
  if (sectionChars(source) <= FULL_TEXT_BUDGET) {
    return { status: "complete", mode: "full", source };
  }
  return digestBill(source, newRun(deps));
}

function newRun(deps: UnderstandDeps): Run {
  return {
    budget: deps.budget,
    model: deps.model ?? createLlmNoteModel(),
    cache: deps.cache ?? createMemoryAnalysisCache(),
    limit: pLimit(deps.concurrency ?? ANALYSIS_CONCURRENCY),
    label: deps.label,
    halt: null,
    calls: { notes: 0, digests: 0 },
    planned: { noteBatches: 0, groups: 0, cachedGroups: 0 },
  };
}

async function digestBill(
  source: BillSource,
  run: Run,
): Promise<Understanding> {
  const sectionByKey = new Map(source.sections.map((s) => [s.key, s]));
  const pieces = toPieces(source);
  const { stored, failed, cachedPieces, modelDown } = await analysePieces(
    run,
    pieces,
    (piece) => sectionByKey.get(piece.sectionKey)!,
  );
  const missingPieces = pieces.filter(
    (p) => !stored.has(p.hash) && (modelDown || !failed.has(p.hash)),
  ).length;
  if (missingPieces > 0) {
    return {
      status: "incomplete",
      reason: modelDown
        ? "the analysis model returned nothing usable"
        : run.halt?.kind === "budget"
          ? "call budget exhausted during section analysis"
          : "a section-analysis call failed; finished notes are cached for the next run",
      missingPieces,
    };
  }

  const coverage = new Map<SectionKey, SectionCoverage>();
  const unanalysed: string[] = [];
  const leaves: LayerEntry[] = [];
  const piecesBySection = new Map<SectionKey, Piece[]>();
  for (const piece of pieces) {
    const list = piecesBySection.get(piece.sectionKey) ?? [];
    list.push(piece);
    piecesBySection.set(piece.sectionKey, list);
  }
  for (const section of source.sections) {
    if (section.kind === "toc") {
      coverage.set(section.key, { status: "structural" });
      leaves.push(
        leafEntry(section, section.locator, {
          headline:
            "Table of contents. It lists the bill's sections and changes nothing itself.",
          body: "",
          maxSalience: 0,
        }),
      );
      continue;
    }
    const notes: SectionNote[] = [];
    const sectionPieces = piecesBySection.get(section.key) ?? [];
    for (const piece of sectionPieces) {
      const raw = stored.get(piece.hash);
      const note = raw ? groundNote(raw, section, piece) : null;
      const label = [pieceLocator(section, piece), section.heading]
        .filter(Boolean)
        .join(" — ");
      if (!note) {
        unanalysed.push(pieceLocator(section, piece));
        leaves.push(
          leafEntry(section, label, {
            headline:
              "NOT ANALYSED. Reading this text failed, so nothing is known about it.",
            body: "",
            maxSalience: 0,
          }),
        );
        continue;
      }
      notes.push(note);
      leaves.push(
        leafEntry(section, label, {
          headline: note.gist,
          body: noteBody(note),
          maxSalience: note.salience,
        }),
      );
    }
    // A section is analysed only when every piece of it is: a partly read
    // section cannot vouch for what it does not contain.
    coverage.set(
      section.key,
      notes.length === sectionPieces.length
        ? { status: "analysed", note: mergeNotes(notes) }
        : {
            status: "unanalysed",
            reason: `${sectionPieces.length - notes.length} of ${sectionPieces.length} parts could not be read`,
          },
    );
  }

  const layer = await reduce(run, leaves);
  if (!layer) {
    return {
      status: "incomplete",
      reason:
        run.halt?.kind === "budget"
          ? "call budget exhausted during reduction"
          : "a digest call failed twice; notes and finished digests are cached for the next run",
      missingPieces: 0,
    };
  }
  if (unanalysed.length > 0) {
    logger.warn(
      `${run.label}: ${unanalysed.length} parts not analysed: ${unanalysed.slice(0, 10).join("; ")}`,
    );
  }
  return {
    status: "complete",
    mode: "digest",
    source,
    digest: { coverage, layer: layer.map((entry) => entry.node), unanalysed },
    calls: { ...run.calls, cachedPieces },
  };
}

/** What a run of `understandBill` would do for a bill, read from the cache alone. */
export interface BillPlan {
  mode: "full" | "digest";
  units: number;
  chars: number;
  /** Pieces a model reads. Zero in full mode, where nothing is analysed. */
  pieces: number;
  cachedPieces: number;
  /** Note calls a run would open with, for the pieces that have no cached note. */
  noteBatches: number;
  /**
   * Digest calls, counted as far as the cache reaches. Groups are planned from
   * the sizes of the notes, so this is `null` until every note is cached, and
   * it stops at the first reduction level with a digest missing.
   */
  groups: number | null;
  cachedGroups: number | null;
  /** Exact once every note and digest is cached. Until then only `writerInputMax` is known. */
  writerInputChars: number | null;
  writerInputMax: number;
}

/**
 * Plan a bill without calling a model: the same code path as `understandBill`,
 * run against a budget of zero, so every call it would make is counted and
 * refused.
 */
export async function planBill(
  source: BillSource,
  cache: AnalysisCache,
): Promise<BillPlan> {
  const base = {
    units: source.sections.length,
    chars: sectionChars(source),
  };
  if (base.chars <= FULL_TEXT_BUDGET) {
    return {
      ...base,
      mode: "full",
      pieces: 0,
      cachedPieces: 0,
      noteBatches: 0,
      groups: 0,
      cachedGroups: 0,
      writerInputChars: composeWriterInput({
        status: "complete",
        mode: "full",
        source,
      }).chars,
      writerInputMax: fullWriterInputMax(source.sections.length),
    };
  }

  const refuse = () =>
    Promise.reject(new Error("planBill never calls a model"));
  const run = newRun({
    budget: createCallBudget(0),
    cache,
    model: { notes: refuse, digest: refuse },
    label: "plan",
  });
  const pieces = new Set(toPieces(source).map((piece) => piece.hash));
  const cachedNotes = await cache.getMany([...pieces]);
  const cachedPieces = [...pieces].filter(
    (hash) => RawNoteSchema.safeParse(cachedNotes.get(hash)).success,
  ).length;
  const understanding = await digestBill(source, run);
  const notesCached = cachedPieces === pieces.size;
  return {
    ...base,
    mode: "digest",
    pieces: pieces.size,
    cachedPieces,
    noteBatches: run.planned.noteBatches,
    groups: notesCached ? run.planned.groups : null,
    cachedGroups: notesCached ? run.planned.cachedGroups : null,
    writerInputChars:
      understanding.status === "complete"
        ? composeWriterInput(understanding).chars
        : null,
    writerInputMax: DIGEST_WRITER_INPUT_MAX,
  };
}

/** One line for an operator: what `planBill` found. */
export function describeBillPlan(plan: BillPlan): string {
  const n = (value: number) => value.toLocaleString("en-US");
  const size = `${n(plan.units)} units · ${n(plan.chars)} chars`;
  const writer =
    plan.writerInputChars === null
      ? `writer input at most ${n(plan.writerInputMax)} chars`
      : `writer input ${n(plan.writerInputChars)} chars`;
  if (plan.mode === "full") {
    return `full mode · ${size} · no analysis calls · ${writer}`;
  }
  return [
    "digest mode",
    size,
    `${n(plan.pieces)} pieces, ${n(plan.cachedPieces)} cached`,
    `${n(plan.noteBatches)} note batches to run`,
    plan.groups === null
      ? "groups unknown until every note is cached"
      : `${n(plan.groups)} groups, ${n(plan.cachedGroups ?? 0)} cached`,
    writer,
  ].join(" · ");
}
