import assert from "node:assert/strict";
import { test } from "node:test";

import type { ContainerRef } from "./types.js";
import {
  BATCH_MAX_CHARS,
  BATCH_MAX_PIECES,
  LAYER_BUDGET,
  NODE_CAP_MAX,
  NODE_OVERHEAD,
  nodeCap,
  packBatches,
  PIECE_MAX,
  pieceHash,
  planGroups,
  sectionPieces,
  toPieces,
} from "./plan.js";
import {
  makeNdaaShapedSource,
  makeSource,
  NDAA_SECTION_COUNT,
  NDAA_TABLE_ENUM,
} from "./test-helpers.js";

const ndaa = makeNdaaShapedSource();

test("the synthetic source has the NDAA's shape", () => {
  assert.equal(ndaa.sections.length, NDAA_SECTION_COUNT);
  assert.equal(
    new Set(ndaa.sections.map((s) => s.key)).size,
    NDAA_SECTION_COUNT,
  );
  assert.equal(new Set(ndaa.sections.map((s) => s.path[0]?.enum)).size, 6);
  assert.equal(
    new Set(ndaa.sections.map((s) => s.path.map((c) => c.enum).join("/"))).size,
    38,
  );
  assert.ok(
    ndaa.charCount > 2_500_000 && ndaa.charCount < 3_200_000,
    String(ndaa.charCount),
  );
  assert.equal(ndaa.sections.filter((s) => s.kind === "toc").length, 1);
  assert.equal(
    ndaa.sections.find((s) => s.kind === "toc")?.text.length,
    106_000,
  );
  assert.equal(
    ndaa.sections.find((s) => s.enum === NDAA_TABLE_ENUM)?.text.length,
    70_000,
  );
});

test("pieces of every section concatenate to exactly its text and fit PIECE_MAX", () => {
  let multiPiece = 0;
  for (const section of ndaa.sections) {
    const pieces = sectionPieces(section);
    if (section.kind === "toc") {
      assert.deepEqual(pieces, []);
      continue;
    }
    assert.equal(pieces.map((p) => p.text).join(""), section.text);
    if (pieces.length > 1) multiPiece++;
    pieces.forEach((piece, index) => {
      assert.ok(piece.text.length > 0 && piece.text.length <= PIECE_MAX);
      assert.equal(piece.index, index);
      assert.equal(piece.count, pieces.length);
      assert.equal(section.text.slice(piece.start, piece.end), piece.text);
    });
  }
  assert.ok(multiPiece >= 2, "the fixture exercises cutting");
});

test("a long section is cut at its shallowest labels before deeper ones", () => {
  const paragraph = (label: string) =>
    `    ${label} ${"The Secretary shall act. ".repeat(190)}`;
  const subsection = (letter: string) =>
    [`  (${letter}) In general.—`, paragraph("(1)"), paragraph("(2)")].join(
      "\n",
    );
  const text = [
    "SEC. 9. LONG.",
    subsection("a"),
    subsection("b"),
    subsection("c"),
    subsection("d"),
  ].join("\n");
  const [section] = makeSource([{ text, enum: "9" }]).sections;
  const pieces = sectionPieces(section!);

  assert.equal(pieces.map((p) => p.text).join(""), text);
  assert.ok(pieces.length >= 2);
  for (const piece of pieces.slice(1)) {
    assert.match(piece.text, /^ {2}\([a-d]\) In general/);
  }
});

test("text with no labels is cut on lines, then sentences, then by length", () => {
  const lines = Array.from(
    { length: 900 },
    (_, i) => `Row ${i} | amount | account ${"x".repeat(40)}`,
  ).join("\n");
  const sentences = "The agency shall report to Congress each year. ".repeat(
    1_200,
  );
  const unbroken = "x".repeat(PIECE_MAX * 2 + 10);
  const source = makeSource([
    { text: lines },
    { text: sentences },
    { text: unbroken },
  ]);

  const [byLine, bySentence, byLength] = source.sections.map(sectionPieces);
  for (const piece of byLine!.slice(0, -1))
    assert.ok(piece.text.endsWith("\n"));
  for (const piece of bySentence!.slice(0, -1))
    assert.ok(piece.text.endsWith(". "));
  assert.deepEqual(
    byLength!.map((p) => p.text.length),
    [PIECE_MAX, PIECE_MAX, 10],
  );
  for (const [i, pieces] of [byLine!, bySentence!, byLength!].entries()) {
    assert.equal(pieces.map((p) => p.text).join(""), source.sections[i]!.text);
  }
});

test("a piece hash ignores the section number and changes with text, heading or container", () => {
  const path: ContainerRef[] = [
    { kind: "title", enum: "I", heading: "Procurement" },
  ];
  const base = pieceHash({ heading: "Reports", path }, "body");
  assert.equal(
    pieceHash(
      { heading: "Reports", path: [{ ...path[0]!, enum: "II" }] },
      "body",
    ),
    base,
  );
  assert.notEqual(pieceHash({ heading: "Reports", path }, "body."), base);
  assert.notEqual(pieceHash({ heading: "Studies", path }, "body"), base);
  assert.notEqual(pieceHash({ heading: "Reports", path: [] }, "body"), base);
});

test("batches hold every piece once, in order, within both limits", () => {
  const pieces = toPieces(ndaa);
  const batches = packBatches(pieces);
  assert.deepEqual(batches.flat(), pieces);
  for (const batch of batches) {
    assert.ok(batch.length >= 1 && batch.length <= BATCH_MAX_PIECES);
    assert.ok(batch.reduce((n, p) => n + p.text.length, 0) <= BATCH_MAX_CHARS);
  }
  const chars = pieces.reduce((n, p) => n + p.text.length, 0);
  assert.ok(
    batches.length <=
      Math.ceil((2 * chars) / BATCH_MAX_CHARS) +
        Math.ceil(pieces.length / BATCH_MAX_PIECES),
  );
  assert.deepEqual(
    packBatches(pieces.slice(0, 3), { maxPieces: 1 }).map((b) => b.length),
    [1, 1, 1],
  );
});

const title = (division: string, enumText: string): ContainerRef[] => [
  { kind: "division", enum: division, heading: `Division ${division}` },
  { kind: "title", enum: enumText, heading: `Title ${enumText}` },
];

test("groups follow the container tree and merge adjacent siblings that fit", () => {
  const items = [
    ...Array.from({ length: 4 }, () => ({ path: title("A", "I"), chars: 100 })),
    ...Array.from({ length: 4 }, () => ({
      path: title("A", "II"),
      chars: 100,
    })),
    ...Array.from({ length: 6 }, () => ({ path: title("B", "I"), chars: 100 })),
  ];
  assert.deepEqual(planGroups(items, 2_000), [{ start: 0, end: 14 }]);
  assert.deepEqual(planGroups(items, 1_000), [
    { start: 0, end: 8 },
    { start: 8, end: 14 },
  ]);
  assert.deepEqual(planGroups(items, 500), [
    { start: 0, end: 4 },
    { start: 4, end: 8 },
    { start: 8, end: 13 },
    { start: 13, end: 14 },
  ]);
});

test("groups partition any item list into consecutive runs that fit", () => {
  const items = ndaa.sections.map((s, i) => ({
    path: s.path,
    chars: 300 + ((i * 7919) % 2_200),
  }));
  const max = 48_000;
  const groups = planGroups(items, max);
  let next = 0;
  for (const group of groups) {
    assert.equal(group.start, next);
    assert.ok(group.end > group.start);
    assert.ok(
      items.slice(group.start, group.end).reduce((n, i) => n + i.chars, 0) <=
        max,
    );
    next = group.end;
  }
  assert.equal(next, items.length);
  const total = items.reduce((n, i) => n + i.chars, 0);
  assert.ok(groups.length <= Math.ceil((2 * total) / max) + 1);
  assert.deepEqual(planGroups([]), []);
});

test("the node cap makes up to 86 groups fit the layer by arithmetic", () => {
  assert.equal(nodeCap(1), NODE_CAP_MAX);
  assert.equal(nodeCap(9), 6_000);
  assert.equal(nodeCap(50), 970);
  assert.equal(nodeCap(500), 500);
  for (let groups = 1; groups <= 86; groups++) {
    assert.ok(
      groups * (nodeCap(groups) + NODE_OVERHEAD) <= LAYER_BUDGET,
      String(groups),
    );
  }
});
