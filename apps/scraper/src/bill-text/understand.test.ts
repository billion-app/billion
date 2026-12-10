import assert from "node:assert/strict";
import { test } from "node:test";

import { NoteFlagSchema } from "@acme/validators";

import type { BillSource, Understanding } from "./types.js";
import type { DigestRequest, NoteModel, NoteRequest } from "./understand.js";
import { AIRateLimitError } from "../utils/ai/text-generation.js";
import { composeWriterInput, groundingFor, renderLayer } from "./evidence.js";
import {
  DEFAULT_CALL_BUDGET,
  DIGEST_WRITER_INPUT_MAX,
  EVIDENCE_BUDGET,
  GROUNDING_BUDGET,
  LAYER_BUDGET,
  packBatches,
  sectionPieces,
  toPieces,
} from "./plan.js";
import {
  makeNdaaShapedSource,
  makeSource,
  NDAA_SECTION_COUNT,
  replaceSectionText,
} from "./test-helpers.js";
import {
  createCallBudget,
  createMemoryAnalysisCache,
  planBill,
  understandBill,
} from "./understand.js";

type Digest = Extract<Understanding, { mode: "digest" }>;

function assertDigest(
  understanding: Understanding,
): asserts understanding is Digest {
  assert.equal(understanding.status, "complete");
  assert.equal(
    understanding.status === "complete" && understanding.mode,
    "digest",
  );
}

const quotable = (text: string) =>
  (text.split("\n")[1] ?? text).trim().slice(0, 120);

interface StubOptions {
  size?: "typical" | "max";
  /** Replace the reply for a note call. Return undefined to fall through to the default. */
  notes?: (request: NoteRequest, call: number) => unknown;
  digest?: (request: DigestRequest, call: number) => unknown;
}

function stubModel(options: StubOptions = {}) {
  const max = options.size === "max";
  const noteRequests: NoteRequest[] = [];
  const digestRequests: DigestRequest[] = [];
  const model: NoteModel = {
    async notes(request) {
      noteRequests.push(request);
      const custom = options.notes?.(request, noteRequests.length);
      if (custom !== undefined) return custom;
      return {
        notes: request.pieces.map((piece) => ({
          piece: piece.id,
          salience: max ? 3 : parseInt(piece.hash.slice(0, 2), 16) % 4,
          flags: max
            ? [...NoteFlagSchema.options, "invented_flag"]
            : piece.text.includes("$")
              ? ["funding"]
              : [],
          gist: max
            ? "Gist word ".repeat(300)
            : `Requires the action described in part ${piece.hash.slice(0, 8)} and sets conditions on the funds involved.`,
          effects: Array.from({ length: max ? 7 : 2 }, (_, i) => ({
            what: max
              ? `Effect ${i} `.repeat(80)
              : `Requires step ${i} of the part.`,
            quote: quotable(piece.text),
          })),
          figures: Array.from({ length: max ? 6 : 1 }, (_, i) => ({
            label: max ? `Label ${i} `.repeat(40) : "Amount",
            value: max ? `Value ${i} `.repeat(40) : "$1,000",
            quote: quotable(piece.text),
          })),
          unsettled: max
            ? Array.from({ length: 5 }, (_, i) =>
                `Open question ${i} `.repeat(60),
              )
            : [],
        })),
      };
    },
    async digest(request) {
      digestRequests.push(request);
      const custom = options.digest?.(request, digestRequests.length);
      if (custom !== undefined) return custom;
      return {
        headline: max
          ? "Headline word ".repeat(60)
          : "Sets rules for a run of defense programs.",
        body: max
          ? "Body word ".repeat(2_000)
          : "Requires reports, limits the use of funds and amends title 10.",
        highlights: max
          ? [...request.keys.slice(0, 9), "not-a-key"]
          : request.keys.slice(0, 2),
      };
    },
  };
  return {
    model,
    noteRequests,
    digestRequests,
    sentHashes: () => noteRequests.flatMap((r) => r.pieces.map((p) => p.hash)),
  };
}

const ndaa = makeNdaaShapedSource();
const ndaaPieces = toPieces(ndaa);

function assertCoversEverySection(
  source: BillSource,
  digest: Digest["digest"],
) {
  assert.equal(digest.coverage.size, source.sections.length);
  const covered = digest.layer.flatMap((node) => node.coveredKeys);
  assert.deepEqual(
    [...new Set(covered)],
    source.sections.map((s) => s.key),
  );
}

function assertNoSectionCut(source: BillSource, text: string) {
  const byKey = new Map(source.sections.map((s) => [s.key as string, s]));
  const pack = text.slice(text.indexOf("EVIDENCE ("));
  const entries = [...pack.matchAll(/^FULL TEXT \[([^\]]+)\] .*\n/gm)];
  assert.ok(entries.length > 0, "the pack holds complete sections");
  for (const entry of entries) {
    const section = byKey.get(entry[1]!)!;
    const start = entry.index + entry[0].length;
    assert.equal(
      pack.slice(start, start + section.text.length + 2),
      `${section.text}\n\n`,
    );
  }
}

test("a bill within the full-text budget makes no model call and is read verbatim", async () => {
  const source = makeSource([
    {
      text: "SEC. 1. SHORT TITLE.\n  This Act may be cited as the Fair Ticketing Act.",
    },
    {
      text: "SEC. 2. PENALTIES.\n  (a) A seller who violates section 3 is liable for a civil penalty of $5,000.",
    },
  ]);
  const { model, noteRequests, digestRequests } = stubModel();
  const budget = createCallBudget(10);
  const understanding = await understandBill(source, {
    budget,
    model,
    label: "H.R. 1",
  });

  assert.deepEqual(understanding, { status: "complete", mode: "full", source });
  assert.equal(noteRequests.length + digestRequests.length, 0);
  assert.equal(budget.used, 0);
  const { text } = composeWriterInput(understanding as Digest);
  for (const section of source.sections) assert.ok(text.includes(section.text));
});

test("NDAA-shaped bill, maximum-length notes: bounded writer input within the call budget", async (t) => {
  const stub = stubModel({ size: "max" });
  const budget = createCallBudget(DEFAULT_CALL_BUDGET);
  const understanding = await understandBill(ndaa, {
    budget,
    model: stub.model,
    label: "H.R. 8800",
  });
  assertDigest(understanding);
  const { digest, calls } = understanding;

  assert.equal(calls.notes, packBatches(ndaaPieces).length);
  assert.equal(calls.notes, stub.noteRequests.length);
  assert.equal(calls.digests, stub.digestRequests.length);
  assert.equal(budget.used, calls.notes + calls.digests);
  assert.ok(budget.used <= DEFAULT_CALL_BUDGET);

  assertCoversEverySection(ndaa, digest);
  const statuses = [...digest.coverage.values()].map((c) => c.status);
  assert.equal(statuses.filter((s) => s === "structural").length, 1);
  assert.equal(
    statuses.filter((s) => s === "analysed").length,
    NDAA_SECTION_COUNT - 1,
  );
  assert.deepEqual(digest.unanalysed, []);

  const layerChars = renderLayer(digest.layer).length;
  assert.ok(layerChars <= LAYER_BUDGET);
  const input = composeWriterInput(understanding);
  assert.ok(input.chars <= DIGEST_WRITER_INPUT_MAX);
  assert.match(input.text, /^penalty: 1108 — /m);
  assertNoSectionCut(ndaa, input.text);
  const grounding = groundingFor(understanding);
  assert.ok(grounding.text.length <= GROUNDING_BUDGET);
  assert.equal(grounding.kind, "bill-digest");

  for (const request of stub.noteRequests) {
    assert.ok(request.pieces.length <= 24);
    assert.ok(request.pieces.reduce((n, p) => n + p.text.length, 0) <= 40_000);
  }
  t.diagnostic(
    `max notes: ${ndaa.charCount} chars, ${ndaaPieces.length} pieces, ${calls.notes} note calls, ${calls.digests} digest calls, layer ${digest.layer.length} nodes ${layerChars} chars, writer input ${input.chars} chars, grounding ${grounding.text.length} chars`,
  );
});

test("NDAA-shaped bill, typical notes: a rerun is free and one changed section costs its pieces plus one digest", async (t) => {
  const cache = createMemoryAnalysisCache();
  const first = stubModel();
  const cold = await understandBill(ndaa, {
    budget: createCallBudget(DEFAULT_CALL_BUDGET),
    model: first.model,
    cache,
    label: "H.R. 8800",
  });
  assertDigest(cold);
  assert.equal(cold.calls.cachedPieces, 0);
  assert.ok(cold.calls.digests >= 2, "the fixture needs a reduce level");
  const input = composeWriterInput(cold);
  assert.ok(input.chars <= DIGEST_WRITER_INPUT_MAX);
  assert.ok(
    input.text.slice(input.text.indexOf("EVIDENCE (")).length >
      EVIDENCE_BUDGET * 0.9,
    "the pack is used",
  );
  assertNoSectionCut(ndaa, input.text);
  assertCoversEverySection(ndaa, cold.digest);
  t.diagnostic(
    `typical notes: ${cold.calls.notes} note calls, ${cold.calls.digests} digest calls, layer ${cold.digest.layer.length} nodes ${renderLayer(cold.digest.layer).length} chars, writer input ${input.chars} chars`,
  );

  const second = stubModel();
  const warmBudget = createCallBudget(DEFAULT_CALL_BUDGET);
  const warm = await understandBill(ndaa, {
    budget: warmBudget,
    model: second.model,
    cache,
    label: "H.R. 8800",
  });
  assertDigest(warm);
  assert.equal(warmBudget.used, 0);
  assert.equal(warm.calls.cachedPieces, ndaaPieces.length);
  assert.deepEqual(warm.digest.layer, cold.digest.layer);

  const target = ndaa.sections[500]!;
  assert.equal(sectionPieces(target).length, 1);
  const amended = replaceSectionText(
    ndaa,
    target.ordinal,
    `${target.text}\n  (zz) Sunset.—This section ceases to have effect on September 30, 2031.`,
  );
  const third = stubModel();
  const next = await understandBill(amended, {
    budget: createCallBudget(DEFAULT_CALL_BUDGET),
    model: third.model,
    cache,
    label: "H.R. 8800",
  });
  assertDigest(next);
  assert.deepEqual(
    third.sentHashes(),
    sectionPieces(amended.sections[500]!).map((p) => p.hash),
  );
  assert.equal(next.calls.notes, 1);
  assert.equal(next.calls.digests, 1);
  assert.equal(next.calls.cachedPieces, ndaaPieces.length - 1);
  assert.ok(third.digestRequests[0]!.keys.includes(target.key));
});

test("an exhausted budget returns incomplete and the next run repeats no piece", async () => {
  const cache = createMemoryAnalysisCache();
  const first = stubModel();
  const stopped = await understandBill(ndaa, {
    budget: createCallBudget(10),
    model: first.model,
    cache,
    label: "H.R. 8800",
  });
  assert.equal(stopped.status, "incomplete");
  assert.equal(first.noteRequests.length, 10);
  const analysed = new Set(first.sentHashes());
  assert.equal(
    stopped.status === "incomplete" && stopped.missingPieces,
    ndaaPieces.length - analysed.size,
  );

  const noteCalls = packBatches(ndaaPieces).length;
  const second = stubModel();
  const duringReduce = await understandBill(ndaa, {
    budget: createCallBudget(noteCalls - 10 + 2),
    model: second.model,
    cache,
    label: "H.R. 8800",
  });
  assert.deepEqual(duringReduce, {
    status: "incomplete",
    reason: "call budget exhausted during reduction",
    missingPieces: 0,
  });
  assert.equal(second.digestRequests.length, 2);
  for (const hash of second.sentHashes())
    assert.ok(!analysed.has(hash), "no piece is analysed twice");
  assert.equal(
    new Set([...analysed, ...second.sentHashes()]).size,
    ndaaPieces.length,
  );

  const third = stubModel();
  const resumed = await understandBill(ndaa, {
    budget: createCallBudget(DEFAULT_CALL_BUDGET),
    model: third.model,
    cache,
    label: "H.R. 8800",
  });
  assertDigest(resumed);
  assert.equal(third.noteRequests.length, 0);
  assert.equal(resumed.calls.cachedPieces, ndaaPieces.length);
  const digestInputs = new Set(second.digestRequests.map((r) => r.prompt));
  for (const request of third.digestRequests)
    assert.ok(!digestInputs.has(request.prompt), "no digest is repeated");
});

const section = (n: number) =>
  [
    `SEC. ${n}. PROGRAM ${n}.`,
    `  (a) In general.—The Administrator shall carry out program ${n} and may award grants of not more than $${n},000,000 in each fiscal year.`,
    `  (b) Report.—${`The Administrator shall report on program ${n} each year. `.repeat(55)}`,
  ].join("\n");
const midSource = makeSource(
  Array.from({ length: 40 }, (_, i) => ({
    text: section(i + 1),
    heading: `Program ${i + 1}`,
  })),
);
const midPieces = toPieces(midSource);
const noteFor = (piece: NoteRequest["pieces"][number], over: object = {}) => ({
  piece: piece.id,
  salience: 2,
  flags: ["funding"],
  gist: "Creates a grant program.",
  effects: [],
  figures: [],
  unsettled: [],
  ...over,
});
const run = (
  source: BillSource,
  model: NoteModel,
  cache = createMemoryAnalysisCache(),
  limit = 100,
) =>
  understandBill(source, {
    budget: createCallBudget(limit),
    model,
    cache,
    label: "H.R. 2",
  });

test("a quote that is not in the text is removed: the figure goes, the effect stays", async () => {
  assert.ok(midSource.charCount > 60_000);
  const stub = stubModel({
    notes: (request) => ({
      notes: request.pieces.map((piece) =>
        noteFor(piece, {
          effects: [
            {
              what: "Caps grants.",
              quote: "may award grants of not more than",
            },
            {
              what: "Bans lobbying.",
              quote: "no funds may be used for lobbying of any kind",
            },
          ],
          figures: [
            {
              label: "Grant cap",
              value: "stated",
              quote: /not more than \$[\d,]+ in each fiscal year/
                .exec(piece.text)![0]
                .toUpperCase(),
            },
            {
              label: "Invented cap",
              value: "$9 billion",
              quote: "may award grants of not more than $9 billion",
            },
          ],
        }),
      ),
    }),
  });
  const understanding = await run(midSource, stub.model);
  assertDigest(understanding);
  assert.equal(understanding.calls.digests, 0);
  const sec3 = midSource.sections[2]!;
  const coverage = understanding.digest.coverage.get(sec3.key);
  assert.equal(coverage?.status, "analysed");
  const note = coverage?.status === "analysed" ? coverage.note : null;
  assert.deepEqual(
    note?.figures.map((f) => f.label),
    ["Grant cap"],
  );
  assert.deepEqual(
    { ...note?.figures[0]?.quote },
    {
      text: "not more than $3,000,000 in each fiscal year",
      sectionKey: sec3.key,
      locator: "Sec. 3(a)",
    },
  );
  assert.deepEqual(
    note?.effects.map((e) => [e.what, e.quote?.text ?? null]),
    [
      ["Caps grants.", "may award grants of not more than"],
      ["Bans lobbying.", null],
    ],
  );
});

test("a piece the model leaves out is asked for again alone; the rest of the reply is kept", async () => {
  const dropped = midPieces[5]!.hash;
  const stub = stubModel({
    notes: (request, call) =>
      call === 1
        ? {
            notes: request.pieces
              .filter((p) => p.hash !== dropped)
              .map((p) => noteFor(p)),
          }
        : undefined,
  });
  const understanding = await run(midSource, stub.model);
  assertDigest(understanding);
  const retried = stub.noteRequests.filter((r) =>
    r.pieces.some((p) => p.hash === dropped),
  );
  assert.deepEqual(
    retried.map((r) => r.pieces.length),
    [stub.noteRequests[0]!.pieces.length, 1],
  );
  assert.equal(stub.sentHashes().length, midPieces.length + 1);
  assert.deepEqual(understanding.digest.unanalysed, []);
});

test("a piece the model answers twice without a usable note is declared unanalysed and never cached", async () => {
  const bad = midPieces[5]!.hash;
  const cache = createMemoryAnalysisCache();
  const failing = stubModel({
    notes: (request) => ({
      notes: request.pieces.map((p) =>
        p.hash === bad ? { piece: p.id, salience: "high" } : noteFor(p),
      ),
    }),
  });
  const understanding = await run(midSource, failing.model, cache);
  assertDigest(understanding);
  assert.deepEqual(understanding.digest.unanalysed, ["Sec. 6"]);
  assert.equal(
    understanding.digest.coverage.get(midSource.sections[5]!.key)?.status,
    "unanalysed",
  );
  assert.equal(cache.size, midPieces.length - 1);
  const { text } = composeWriterInput(understanding);
  assert.match(
    text,
    /39 analysed, 0 structural \(tables of contents\), 1 not analysed/,
  );
  assert.match(
    text,
    /NOT ANALYSED\. You know nothing about these parts\.[^\n]*\nSec\. 6; /,
  );

  const healthy = stubModel();
  const retry = await run(midSource, healthy.model, cache);
  assertDigest(retry);
  assert.deepEqual(healthy.sentHashes(), [bad]);
  assert.deepEqual(retry.digest.unanalysed, []);
});

test("a call that errors leaves its piece missing, so the bill is deferred rather than published with a gap", async () => {
  const bad = midPieces[5]!.hash;
  const cache = createMemoryAnalysisCache();
  const flaky = stubModel({
    notes: (request) => {
      if (request.pieces.some((p) => p.hash === bad))
        throw new Error("ECONNRESET (provider 503)");
      return undefined;
    },
  });
  const understanding = await run(midSource, flaky.model, cache);
  assert.equal(understanding.status, "incomplete");
  assert.ok(understanding.status === "incomplete");
  assert.match(understanding.reason, /call failed/);
  assert.ok(understanding.missingPieces >= 1);

  const healthy = stubModel();
  const resumed = await run(midSource, healthy.model, cache);
  assertDigest(resumed);
  assert.deepEqual(resumed.digest.unanalysed, []);
  assert.ok(healthy.sentHashes().includes(bad));
  assert.ok(healthy.sentHashes().length < midPieces.length);
});

test("a failed piece of a long section is named by its part, the other parts keep their notes, and the section is not counted as read", async () => {
  const long = `SEC. 1. LONG.\n${Array.from({ length: 700 }, (_, i) => `  (${i}) The Secretary shall carry out activity number ${i} under this section and report on it.`).join("\n")}`;
  const source = makeSource([
    { text: long, heading: "Long" },
    ...Array.from({ length: 3 }, (_, i) => ({ text: section(i + 2) })),
  ]);
  const parts = sectionPieces(source.sections[0]!);
  assert.equal(parts.length, 3);
  const stub = stubModel({
    notes: (request) => ({
      notes: request.pieces
        .filter((p) => p.hash !== parts[1]!.hash)
        .map((p) => noteFor(p)),
    }),
  });
  const understanding = await run(source, stub.model);
  assertDigest(understanding);
  assert.deepEqual(understanding.digest.unanalysed, ["Sec. 1 (part 2 of 3)"]);
  assert.equal(
    understanding.digest.coverage.get(source.sections[0]!.key)?.status,
    "unanalysed",
  );
  assert.deepEqual(
    understanding.digest.layer
      .slice(0, 3)
      .map((n) => [n.label, n.headline.startsWith("NOT ANALYSED")]),
    [
      ["Sec. 1 (part 1 of 3) — Long", false],
      ["Sec. 1 (part 2 of 3) — Long", true],
      ["Sec. 1 (part 3 of 3) — Long", false],
    ],
  );
});

test("a rate limit propagates, and replies that arrived before it stay cached", async () => {
  const cache = createMemoryAnalysisCache();
  const limited = stubModel({
    notes: (_request, call) => {
      if (call === 3) throw new AIRateLimitError();
      return undefined;
    },
  });
  await assert.rejects(
    understandBill(midSource, {
      budget: createCallBudget(100),
      model: limited.model,
      cache,
      concurrency: 1,
      label: "H.R. 2",
    }),
    AIRateLimitError,
  );
  assert.equal(limited.noteRequests.length, 3);
  assert.equal(
    cache.size,
    limited.noteRequests[0]!.pieces.length +
      limited.noteRequests[1]!.pieces.length,
  );

  const healthy = stubModel();
  const resumed = await run(midSource, healthy.model, cache);
  assertDigest(resumed);
  assert.equal(
    resumed.calls.cachedPieces,
    cache.size - healthy.sentHashes().length,
  );
  assert.equal(
    new Set([
      ...limited.noteRequests
        .slice(0, 2)
        .flatMap((r) => r.pieces.map((p) => p.hash)),
      ...healthy.sentHashes(),
    ]).size,
    midPieces.length,
  );
});

test("when every first call fails the bill is incomplete, not a digest of nothing", async () => {
  const down = stubModel({
    notes: () => {
      throw new Error("503 from provider");
    },
  });
  const understanding = await run(midSource, down.model);
  assert.deepEqual(understanding, {
    status: "incomplete",
    reason: "the analysis model returned nothing usable",
    missingPieces: midPieces.length,
  });
  assert.equal(down.noteRequests.length, packBatches(midPieces).length);
});

test("a digest that fails twice defers the bill, and the next run pays only for that digest", async () => {
  const cache = createMemoryAnalysisCache();
  const notes = stubModel();
  await understandBill(ndaa, {
    budget: createCallBudget(DEFAULT_CALL_BUDGET),
    model: notes.model,
    cache,
    label: "H.R. 8800",
  });

  const amended = replaceSectionText(
    ndaa,
    500,
    `${ndaa.sections[500]!.text}\n  (zz) Repeal.—Section 9 is repealed.`,
  );
  const broken = stubModel({ digest: () => ({ headline: 7 }) });
  const understanding = await understandBill(amended, {
    budget: createCallBudget(DEFAULT_CALL_BUDGET),
    model: broken.model,
    cache,
    label: "H.R. 8800",
  });
  assert.equal(understanding.status, "incomplete");
  assert.equal(broken.digestRequests.length, 2);

  const healthy = stubModel();
  const resumed = await understandBill(amended, {
    budget: createCallBudget(DEFAULT_CALL_BUDGET),
    model: healthy.model,
    cache,
    label: "H.R. 8800",
  });
  assertDigest(resumed);
  assert.equal(healthy.noteRequests.length, 0);
  assert.equal(healthy.digestRequests.length, 1);
  assert.ok(renderLayer(resumed.digest.layer).length <= LAYER_BUDGET);
});

test("a bill whose first reduce level still overflows is reduced again and stays covered", async (t) => {
  const titles = Array.from({ length: 60 }, (_, i) => [
    { kind: "title" as const, enum: String(i + 1), heading: `Title ${i + 1}` },
  ]);
  const source = makeSource(
    Array.from({ length: 3_000 }, (_, i) => ({
      path: titles[Math.floor(i / 50)],
      heading: `Item ${i + 1}`,
      text: `SEC. ${i + 1}. ITEM ${i + 1}.\n  (a) The Secretary shall carry out item ${i + 1} of the program and shall report on it to Congress each year.`,
    })),
  );
  const stub = stubModel({ size: "max" });
  const budget = createCallBudget(DEFAULT_CALL_BUDGET);
  const understanding = await understandBill(source, {
    budget,
    model: stub.model,
    label: "H.R. 3",
  });
  assertDigest(understanding);

  const firstLevel = stub.digestRequests.filter((r) => r.cap === 500).length;
  assert.ok(firstLevel > 86, `first level has ${firstLevel} groups`);
  assert.ok(stub.digestRequests.length > firstLevel, "a second level ran");
  assert.ok(renderLayer(understanding.digest.layer).length <= LAYER_BUDGET);
  assertCoversEverySection(source, understanding.digest);
  assert.ok(composeWriterInput(understanding).chars <= DIGEST_WRITER_INPUT_MAX);
  for (const node of understanding.digest.layer) {
    for (const key of node.highlights)
      assert.ok(node.coveredKeys.includes(key));
  }
  t.diagnostic(
    `two levels: ${understanding.calls.notes} note calls, ${firstLevel} then ${stub.digestRequests.length - firstLevel} digest calls, layer ${understanding.digest.layer.length} nodes`,
  );
});

test("a budget that is already spent reports the budget, not a model outage", async () => {
  const stub = stubModel();
  const spent = await understandBill(ndaa, {
    budget: createCallBudget(0),
    model: stub.model,
    label: "H.R. 8800",
  });
  assert.deepEqual(spent, {
    status: "incomplete",
    reason: "call budget exhausted during section analysis",
    missingPieces: ndaaPieces.length,
  });
  assert.equal(stub.noteRequests.length, 0);
});

test("planBill counts the calls a run would make and makes none", async () => {
  const cache = createMemoryAnalysisCache();
  const pieceCount = new Set(ndaaPieces.map((piece) => piece.hash)).size;

  const cold = await planBill(ndaa, cache);
  assert.deepEqual(cold, {
    mode: "digest",
    units: NDAA_SECTION_COUNT,
    chars: ndaa.charCount,
    pieces: pieceCount,
    cachedPieces: 0,
    noteBatches: packBatches(ndaaPieces).length,
    groups: null,
    cachedGroups: null,
    writerInputChars: null,
    writerInputMax: DIGEST_WRITER_INPUT_MAX,
  });
  assert.equal(cache.size, 0);

  const stub = stubModel();
  const understood = await understandBill(ndaa, {
    budget: createCallBudget(DEFAULT_CALL_BUDGET),
    model: stub.model,
    cache,
    label: "H.R. 8800",
  });
  assertDigest(understood);
  const rows = cache.size;

  const warm = await planBill(ndaa, cache);
  assert.equal(warm.cachedPieces, pieceCount);
  assert.equal(warm.noteBatches, 0);
  assert.equal(warm.groups, understood.calls.digests);
  assert.equal(warm.cachedGroups, understood.calls.digests);
  assert.equal(warm.writerInputChars, composeWriterInput(understood).chars);
  assert.equal(cache.size, rows);
});

test("planBill reads a small bill as full mode with its exact writer input", async () => {
  const source = makeSource([
    {
      enum: "1",
      heading: "Short title",
      text: "This Act may be cited as the Test Act.",
    },
  ]);
  const plan = await planBill(source, createMemoryAnalysisCache());
  assert.equal(plan.mode, "full");
  assert.equal(plan.pieces, 0);
  assert.equal(
    plan.writerInputChars,
    composeWriterInput({ status: "complete", mode: "full", source }).chars,
  );
});
