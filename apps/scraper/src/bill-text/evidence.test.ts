import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import type {
  SectionCoverage,
  SectionKey,
  SectionNote,
  Understanding,
} from "./types.js";
import {
  composeWriterInput,
  findUnsupportedAbsenceClaims,
  groundingFor,
  locateQuote,
  normalizeForQuoteMatch,
  normalizeWithOffsets,
  verifyQuote,
  WriterBudgetError,
} from "./evidence.js";
import { parseBillXml } from "./parse.js";
import {
  DIGEST_WRITER_INPUT_MAX,
  fullWriterInputMax,
  QUOTE_MAX,
} from "./plan.js";
import { makeSource } from "./test-helpers.js";

const SEC_2 = [
  "SEC. 2. ENFORCEMENT.",
  "  (a) In general.—The Commission shall enforce this Act.",
  "  (b) Penalties.—",
  "    (1) Civil penalty.—A person who violates section 3 shall be liable for a civil penalty of not more than $5,000 for each violation.",
  "    (2) Repeat violations.—The amount under paragraph (1) is doubled for a second violation within 3 years.",
  "  (c) Amendment.—Section 5 of the Fair Fees Act is amended by adding “(d) Fees.—A covered entity may not charge a fee that exceeds 10% of the ticket price.”.",
].join("\n");

const small = makeSource([
  {
    enum: "1",
    heading: "Short title",
    text: "SEC. 1. SHORT TITLE.\n  This Act may be cited as the Fair Ticketing Transparency Act of 2026.",
  },
  { enum: "2", heading: "Enforcement", text: SEC_2 },
  {
    enum: "3",
    heading: "Disclosure",
    text: "SEC. 3. DISCLOSURE.\n  (a) Requirement.—A ticket seller shall disclose the total price of a ticket, including all fees, before the purchaser selects a ticket.",
  },
]);
const [sec1, sec2, sec3] = small.sections as [
  (typeof small.sections)[0],
  (typeof small.sections)[0],
  (typeof small.sections)[0],
];

test("normalizeWithOffsets agrees with normalizeForQuoteMatch and maps back to the source", () => {
  const samples = [
    SEC_2,
    "  “Smart” quotes — and dashes‐here; pro-\n  gram re-\n\n authorised.  ",
    "---\n-\n x - \n y",
    "İstanbul K 1,000.50% (A)(i)\tend-\n",
    "",
    "!!! ??? ",
    "a",
  ];
  for (const sample of samples) {
    const { normalized, toOriginal } = normalizeWithOffsets(sample);
    assert.equal(normalized, normalizeForQuoteMatch(sample));
    assert.equal(toOriginal.length, normalized.length);
    for (let i = 0; i < normalized.length; i++) {
      if (normalized[i] === " ") continue;
      assert.ok(sample[toOriginal[i]!]!.toLowerCase().includes(normalized[i]!));
    }
  }
});

test("a verified quote is the official wording with a locator computed from anchors", () => {
  const quote = verifyQuote(
    sec2,
    "shall be liable for a CIVIL PENALTY of not more than $5,000",
  );
  assert.deepEqual(
    { ...quote },
    {
      text: "shall be liable for a civil penalty of not more than $5,000",
      sectionKey: sec2.key,
      locator: "Sec. 2(b)(1)",
    },
  );
  assert.equal(
    verifyQuote(sec2, "$5,000 for each violation")?.text,
    "$5,000 for each violation",
  );
  assert.equal(
    verifyQuote(sec2, "exceeds 10% of the ticket price is banned"),
    null,
  );
  assert.equal(
    verifyQuote(sec2, "charge a fee that exceeds 10")?.text,
    "charge a fee that exceeds 10%",
  );
  assert.equal(
    verifyQuote(sec2, "ivil penalty of not more than")?.text,
    "civil penalty of not more than",
  );
});

test("a quote that is not in the section, or is under 20 characters, is not verified", () => {
  assert.equal(
    verifyQuote(
      sec2,
      "shall be liable for a criminal penalty of not more than $5,000",
    ),
    null,
  );
  assert.equal(verifyQuote(sec2, "civil penalty"), null);
  assert.equal(
    verifyQuote(sec1, "The Commission shall enforce this Act."),
    null,
  );
});

test("a verified quote prefers the piece it was written about and is clipped at a word", () => {
  const repeated = "The Secretary shall submit a report to Congress.";
  const text = `SEC. 4. REPORTS.\n  (a) First.—${repeated}\n  (b) Second.—${repeated}`;
  const [section] = makeSource([{ enum: "4", text }]).sections;
  const second = text.lastIndexOf("  (b)");
  assert.equal(verifyQuote(section!, repeated)?.locator, "Sec. 4(a)");
  assert.equal(
    verifyQuote(section!, repeated, { start: second, end: text.length })
      ?.locator,
    "Sec. 4(b)",
  );

  const long = `SEC. 5. LONG.\n  (a) ${"the agency shall act promptly ".repeat(40)}`;
  const [longSection] = makeSource([{ enum: "5", text: long }]).sections;
  const clipped = verifyQuote(
    longSection!,
    "the agency shall act promptly ".repeat(30),
  );
  assert.ok(clipped && clipped.text.length <= QUOTE_MAX);
  assert.ok(long.includes(clipped.text));
  assert.match(clipped.text, /promptly$|act$|shall$|agency$|the$/);
});

test("locateQuote returns the official span and corrects a wrong hint", () => {
  const typed =
    "a covered entity may not charge a fee that exceeds 10% of the ticket price";
  const official =
    "A covered entity may not charge a fee that exceeds 10% of the ticket price";
  assert.deepEqual(locateQuote(small.sections, typed, sec2.key), {
    text: official,
    sectionKey: sec2.key,
    locator: "Sec. 2(c)",
  });
  assert.deepEqual(locateQuote(small.sections, typed, sec3.key), {
    text: official,
    sectionKey: sec2.key,
    locator: "Sec. 2(c)",
  });
  assert.deepEqual(locateQuote(small.sections, typed, "not-a-key"), {
    text: official,
    sectionKey: sec2.key,
    locator: "Sec. 2(c)",
  });
  assert.equal(locateQuote(small.sections, typed)?.locator, "Sec. 2(c)");
  assert.equal(
    locateQuote(
      small.sections,
      "A ticket seller shall disclose the total price",
      sec2.key,
    )?.locator,
    "Sec. 3(a)",
  );
});

test("locateQuote rejects text found nowhere and text under 20 characters", () => {
  assert.equal(
    locateQuote(
      small.sections,
      "a covered entity may charge any fee it likes",
      sec2.key,
    ),
    null,
  );
  assert.equal(locateQuote(small.sections, "civil penalty", sec2.key), null);
});

test("a preamble or flat source gets its own locator, never an enum suffix", () => {
  const source = makeSource([
    {
      kind: "preamble",
      enum: null,
      text: "Whereas the cost of tickets has risen sharply;\n  (1) and whereas fees are hidden from purchasers until checkout;",
    },
  ]);
  assert.equal(
    locateQuote(
      source.sections,
      "fees are hidden from purchasers until checkout",
    )?.locator,
    "Preamble",
  );
});

test("an absence claim is flagged only when the complete text mentions the topic", () => {
  const claims = [
    "The bill does not specify penalties for sellers who break the rule.",
    "It sets a 10% cap on fees.",
  ];
  assert.deepEqual(findUnsupportedAbsenceClaims(claims, small), [
    "does not specify penalties for sellers who break the rule",
  ]);

  const noPenalties = makeSource([{ text: sec1.text }, { text: sec3.text }]);
  assert.deepEqual(findUnsupportedAbsenceClaims(claims, noPenalties), []);
  assert.deepEqual(
    findUnsupportedAbsenceClaims(
      ["The bill does not define a covered entity."],
      small,
    ),
    [],
  );
});

test("absence claims are checked per topic: funding, deadlines and effective dates", () => {
  const source = makeSource([
    {
      text: "SEC. 1. FUNDS.\n  There is authorized to be appropriated $10,000,000 to carry out this Act.",
    },
    {
      text: "SEC. 2. RULES.\n  Not later than 180 days after enactment, the Secretary shall issue rules.",
    },
  ]);
  const flagged = findUnsupportedAbsenceClaims(
    [
      "The text does not provide any funding for the program.",
      "No deadline is set for the rules.",
      "The bill does not say when it takes effect.",
      "The rules are due no later than 2027, and funding follows.",
    ],
    source,
  );
  assert.equal(flagged.length, 2);
  assert.match(flagged[0]!, /funding/);
  assert.match(flagged[1]!, /deadline/i);
});

test("full mode: the writer reads every section verbatim under its key", () => {
  const understanding = {
    status: "complete",
    mode: "full",
    source: small,
  } as const;
  const input = composeWriterInput(understanding);
  for (const section of small.sections) {
    assert.ok(
      input.text.includes(
        `FULL TEXT [${section.key}] ${section.locator}\n${section.text}\n`,
      ),
    );
  }
  assert.match(input.text, /Engrossed in House \(eh\), dated 2026-09-10/);
  assert.equal(input.chars, input.text.length);
  assert.ok(input.chars <= fullWriterInputMax(small.sections.length));

  const grounding = groundingFor(understanding);
  assert.equal(grounding.kind, "bill-full");
  assert.equal(grounding.key, small.textHash);
  for (const section of small.sections)
    assert.ok(grounding.text.includes(section.text));
});

const note = (over: Partial<SectionNote>): SectionNote => ({
  salience: 1,
  flags: [],
  gist: "A gist.",
  effects: [],
  figures: [],
  unsettled: [],
  ...over,
});

function digestOf(
  source: typeof small,
  notes: (SectionNote | null)[],
  unanalysed: string[] = [],
): Extract<Understanding, { mode: "digest" }> {
  const coverage = new Map<SectionKey, SectionCoverage>(
    source.sections.map((s, i) => [
      s.key,
      notes[i]
        ? { status: "analysed", note: notes[i] }
        : { status: "unanalysed", reason: "failed" },
    ]),
  );
  return {
    status: "complete",
    mode: "digest",
    source,
    digest: {
      coverage,
      unanalysed,
      layer: source.sections.map((s) => ({
        coveredKeys: [s.key],
        label: s.locator,
        headline: "Headline.",
        body: "Body.",
        highlights: [],
        maxSalience: 1,
      })),
    },
    calls: { notes: 1, digests: 0, cachedPieces: 0 },
  };
}

test("digest mode: the flag index prints exact counts, zero included, and lists locators", () => {
  const input = composeWriterInput(
    digestOf(small, [
      note({}),
      note({ flags: ["penalty", "amends_existing_law"], salience: 3 }),
      note({ flags: ["new_requirement"] }),
    ]),
  );
  assert.match(input.text, /^penalty: 1 — Sec\. 2$/m);
  assert.match(input.text, /^funding: 0$/m);
  assert.match(input.text, /^new_requirement: 1 — Sec\. 3$/m);
  assert.match(
    input.text,
    /Sections: 3 analysed, 0 structural \(tables of contents\), 0 not analysed\./,
  );
  assert.doesNotMatch(input.text, /NOT ANALYSED/);
  assert.ok(input.chars <= DIGEST_WRITER_INPUT_MAX);
});

test("digest mode: unanalysed parts are declared and absence claims forbidden", () => {
  const input = composeWriterInput(
    digestOf(small, [note({}), null, note({})], ["Sec. 2"]),
  );
  assert.match(
    input.text,
    /Sections: 2 analysed, 0 structural \(tables of contents\), 1 not analysed\./,
  );
  assert.match(
    input.text,
    /NOT ANALYSED\. You know nothing about these parts\..*\nSec\. 2; /,
  );
  assert.ok(!input.text.includes(`FULL TEXT [${sec2.key}]`));
});

test("digest mode: evidence is whole sections by rank, or notes with quotes, never a cut section", () => {
  const big = `SEC. 2. BIG.\n  (a) ${"The Administrator shall maintain the registry described in this subsection. ".repeat(400)}`;
  const source = makeSource([
    { enum: "1", text: sec1.text },
    { enum: "2", text: big },
    { enum: "3", text: sec3.text },
  ]);
  const quote = verifyQuote(
    source.sections[1]!,
    "The Administrator shall maintain the registry",
  )!;
  const understanding = digestOf(source, [
    note({ salience: 0 }),
    note({
      salience: 3,
      gist: "Creates a registry.",
      effects: [{ what: "Creates a registry.", quote }],
    }),
    note({ salience: 2 }),
  ]);
  const { text } = composeWriterInput(understanding);
  const pack = text.slice(text.indexOf("EVIDENCE ("));

  assert.ok(
    pack.includes(
      `NOTES ONLY [${source.sections[1]!.key}] Sec. 2\nCreates a registry.\n- “${quote.text}” (Sec. 2(a))`,
    ),
  );
  assert.ok(!pack.includes(big));
  assert.ok(
    pack.includes(
      `FULL TEXT [${source.sections[2]!.key}] Sec. 3\n${sec3.text}\n`,
    ),
  );
  assert.ok(
    pack.indexOf("NOTES ONLY") < pack.indexOf("Sec. 3\n"),
    "salience 3 ranks first",
  );
  assert.ok(
    pack.indexOf("Sec. 3\n") < pack.indexOf("Sec. 1\n"),
    "salience 2 before 0",
  );
});

test("digest mode: highlighted sections lead the evidence pack, round-robin across nodes", () => {
  const understanding = digestOf(small, [
    note({ salience: 0 }),
    note({ salience: 3 }),
    note({ salience: 3 }),
  ]);
  const layer = [
    {
      ...understanding.digest.layer[0]!,
      coveredKeys: [sec1.key, sec2.key],
      highlights: [sec1.key],
    },
    { ...understanding.digest.layer[2]!, highlights: [sec3.key] },
  ];
  const { text } = composeWriterInput({
    ...understanding,
    digest: { ...understanding.digest, layer },
  });
  const order = [...text.matchAll(/^FULL TEXT \[[^\]]+\] (Sec\. \d)$/gm)].map(
    (m) => m[1],
  );
  assert.deepEqual(order, ["Sec. 1", "Sec. 3", "Sec. 2"]);
});

test("a layer over its budget is refused, not silently shipped", () => {
  const understanding = digestOf(small, [note({}), note({}), note({})]);
  const layer = understanding.digest.layer.map((n) => ({
    ...n,
    body: "x".repeat(30_000),
  }));
  assert.throws(
    () =>
      composeWriterInput({
        ...understanding,
        digest: { ...understanding.digest, layer },
      }),
    WriterBudgetError,
  );
});

test("H.R. 7008's old 'no penalties' claim is caught against its real text", () => {
  const xml = readFileSync(
    new URL("./__fixtures__/hr_7008.xml", import.meta.url),
    "utf8",
  );
  const source = parseBillXml(xml, {
    bill: { congress: 119, billType: "hr", billNumber: "H.R. 7008" },
    version: {
      code: "pcs",
      label: "Placed on Calendar Senate",
      date: null,
      url: "https://www.congress.gov/119/bills/hr7008/BILLS-119hr7008pcs.xml",
    },
  });
  const claim = "The bill does not specify penalties for violations.";
  assert.deepEqual(findUnsupportedAbsenceClaims([claim], source).length, 1);
});

test("a quote that cuts a figure is not located inside a larger figure", () => {
  const source = makeSource([
    {
      text: "There is appropriated for the subtitle $50,000,000 for fiscal year 2027, and the rate shall be 136.55 percent of the loan rate per pound. Of which not less than $28,000,000 is for grants, of which not less than 2 percent shall be transferred.",
    },
  ]);
  assert.equal(
    locateQuote(source.sections, "appropriated for the subtitle $50,000"),
    null,
  );
  assert.equal(
    locateQuote(source.sections, "55 percent of the loan rate per pound"),
    null,
  );
  assert.equal(
    locateQuote(source.sections, "of which not less than 2 percent shall")
      ?.text,
    "of which not less than 2 percent shall",
  );
  assert.match(
    locateQuote(source.sections, "appropriated for the subtitle $50,000,000")
      ?.text ?? "",
    /\$50,000,000$/,
  );
});
