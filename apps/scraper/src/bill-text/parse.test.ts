import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { BillSection, BillSource } from "./types";
import {
  BillDownloadError,
  BillParseError,
  locatorFor,
  parseBillXml,
  parseFlatText,
} from "./parse";

const fixture = (name: string) =>
  readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8");

const meta = {
  bill: { congress: 119, billType: "hr", billNumber: "H.R. 0000" },
  version: {
    code: "ih",
    label: "Introduced in House",
    date: "2026-01-01",
    url: "https://www.congress.gov/119/bills/hr0000/BILLS-119hr0000ih.xml",
  },
};

const FIXTURES = [
  "hr_7008.xml",
  "hr_8800.excerpt.xml",
  "omnibus.xml",
  "resolution.xml",
  "no-sections.xml",
];

const squash = (text: string) => text.replace(/[\s.“”|—]+/g, "");

/** The body's text as the XML states it, with tags dropped and entities decoded. */
function bodyText(xml: string): string {
  const roots = [
    ...xml.matchAll(
      /<(preamble|legis-body|resolution-body|amendment-body)[\s>][\s\S]*?<\/\1>/g,
    ),
  ];
  return roots
    .map(([root]) => root.replace(/<[^>]*>/g, ""))
    .join("")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Container labels are not section text, so the document order is rebuilt from `path`. */
function sourceText(source: BillSource): string {
  let out = "";
  let open: BillSection["path"] = [];
  for (const section of source.sections) {
    section.path.forEach((ref, depth) => {
      if (open[depth] === ref) return;
      open = open.slice(0, depth);
      out += `${ref.enum ?? ""}${ref.heading ?? ""}`;
    });
    open = section.path;
    out += `${section.enum ?? ""}${section.heading ?? ""}${section.text}`;
  }
  return out;
}

/** Reports the first difference: a whole-bill string diff is megabytes long. */
function assertPartitions(source: BillSource, xml: string) {
  const got = squash(sourceText(source));
  const want = squash(bodyText(xml));
  let i = 0;
  while (i < want.length && want[i] === got[i]) i += 1;
  assert.ok(
    got === want,
    `first difference at ${i}: sections "${got.slice(i - 40, i + 40)}", body "${want.slice(i - 40, i + 40)}"`,
  );
}

const byLocator = (source: BillSource, locator: string) => {
  const section = source.sections.find((s) => s.locator === locator);
  assert.ok(section, `no section with locator ${locator}`);
  return section;
};

function countKinds(source: BillSource) {
  const counts: Record<string, number> = {};
  for (const { kind } of source.sections)
    counts[kind] = (counts[kind] ?? 0) + 1;
  return counts;
}

for (const name of FIXTURES) {
  test(`${name}: sections hold every character of the body once, in order`, () => {
    const xml = fixture(name);
    const source = parseBillXml(xml, meta);
    assertPartitions(source, xml);
    assert.equal(
      source.charCount,
      source.sections.reduce((sum, s) => sum + s.text.length, 0),
    );
  });

  test(`${name}: keys are unique and identical across two parses`, () => {
    const xml = fixture(name);
    const first = parseBillXml(xml, meta);
    const second = parseBillXml(xml, meta);
    const keys = first.sections.map((s) => s.key);
    assert.equal(new Set(keys).size, keys.length);
    assert.deepEqual(
      second.sections.map((s) => s.key),
      keys,
    );
    assert.equal(second.textHash, first.textHash);
  });
}

test("H.R. 7008 keeps the enforcement text that sits inside a quoted block", () => {
  const source = parseBillXml(fixture("hr_7008.xml"), meta);
  assert.deepEqual(
    source.sections.map((s) => [s.key, s.kind, s.locator]),
    [
      ["sec-1", "section", "Sec. 1"],
      ["sec-2", "section", "Sec. 2"],
      ["sec-3", "section", "Sec. 3"],
    ],
  );

  const restrictions = source.sections[1]!;
  assert.equal(restrictions.heading, "Restrictions on covered investments");
  for (const phrase of [
    "13153. Enforcement",
    "incur a fee, as calculated in subsection (b), to be paid by the Member of Congress who—",
    "(b) Calculation of fees.—The fee required under subsection (a) shall be equal to the sum of—",
    "has the authority to refer a former Member of Congress to the Department of Justice",
    "”.\n(c) Effective date.—This section and the amendments made by this section shall take effect",
  ]) {
    assert.ok(
      restrictions.text.includes(phrase),
      `Sec. 2 is missing: ${phrase}`,
    );
  }

  const photoId = source.sections[2]!;
  assert.match(photoId.heading ?? "", /photo identification/i);
  assert.ok(photoId.text.includes("“303A. Photo identification requirements"));
});

test("locators come from anchors and ignore enums inside quoted blocks", () => {
  const source = parseBillXml(fixture("hr_7008.xml"), meta);
  const restrictions = source.sections[1]!;
  const at = (phrase: string) => {
    const offset = restrictions.text.indexOf(phrase);
    assert.notEqual(offset, -1, phrase);
    return locatorFor(restrictions, offset);
  };

  assert.equal(at("The table of contents for"), "Sec. 2(a)");
  assert.equal(at("This section and the amendments made"), "Sec. 2(c)");
  // The quoted 5 U.S.C. 13153(b) is amendment text under the bill's Sec. 2(b).
  assert.equal(at("Calculation of fees"), "Sec. 2(b)");
  assert.deepEqual(
    restrictions.anchors.map((a) => a.label),
    ["(a)", "(b)", "(c)"],
  );

  const omnibus = parseBillXml(fixture("omnibus.xml"), meta);
  const loans = byLocator(omnibus, "Div. A, Sec. 101");
  assert.equal(
    locatorFor(loans, loans.text.indexOf("$500,000")),
    "Div. A, Sec. 101(b)",
  );
});

test("an omnibus that restarts numbering gets a distinct key and locator per division", () => {
  const source = parseBillXml(fixture("omnibus.xml"), meta);
  assert.deepEqual(
    source.sections.map((s) => [s.key, s.locator]),
    [
      ["sec-1", "Sec. 1"],
      ["div-a/title-i/sec-101", "Div. A, Sec. 101"],
      ["div-a/title-i/sec-102", "Div. A, Sec. 102"],
      ["div-a/title-ii/sec-201", "Div. A, Sec. 201"],
      ["div-b/title-i/sec-101", "Div. B, Sec. 101"],
      ["div-b/title-i/sec-102", "Div. B, Sec. 102"],
    ],
  );
  assert.deepEqual(source.sections[4]!.path, [
    { kind: "division", enum: "B", heading: "Energy Appropriations" },
    { kind: "title", enum: "I", heading: "Energy programs" },
  ]);
});

test("sections that repeat a number get ~2, and placeholders are keyed by position", () => {
  const section = (number: string, text: string) =>
    `<section><enum>${number}</enum><header>Heading</header><text>${text}</text></section>`;
  const source = parseBillXml(
    `<bill><legis-body>${[
      section("5.", "First."),
      section("5.", "Second."),
      section("__.", "Third."),
      section("__.", "Fourth."),
      section("5.", "Fifth."),
    ].join("")}</legis-body></bill>`,
    meta,
  );
  assert.deepEqual(
    source.sections.map((s) => s.key),
    ["sec-5", "sec-5~2", "sec@1", "sec@2", "sec-5~3"],
  );
});

test("the NDAA excerpt keeps its structure", () => {
  const source = parseBillXml(fixture("hr_8800.excerpt.xml"), meta);

  const contents = byLocator(source, "Sec. 2");
  assert.equal(contents.kind, "toc");
  assert.ok(
    contents.text.includes("Sec. 219. United States–Israel Defense Technology"),
  );

  assert.equal(
    byLocator(source, "Div. A, Sec. 219").key,
    "div-a/title-ii/subtitle-b/sec-219",
  );
  assert.deepEqual(
    [
      ...new Set(
        source.sections.flatMap((s) => s.path.slice(0, 1)).map((c) => c.enum),
      ),
    ],
    ["A", "B", "D"],
  );

  const strengths = byLocator(source, "Div. A, Sec. 415");
  assert.ok(
    strengths.text.includes("\n  1,100 | 68 | 18\n  1,200 | 75 | 20\n"),
  );

  // 49 U.S.C. chapter 140 is inserted whole: its sections stay inside Sec. 354.
  const registry = byLocator(source, "Div. A, Sec. 354");
  assert.ok(
    registry.text.includes("“140 Secure Defense Freight Carrier Registry"),
  );
  assert.ok(registry.text.includes("14004. Use of registry\n"));
  assert.deepEqual(
    registry.anchors.map((a) => a.label),
    ["(a)", "(b)"],
  );
  assert.equal(
    source.sections.some((s) => s.enum?.startsWith("1400")),
    false,
  );

  // Title XIV carries a table of contents directly under the title.
  const loose = source.sections.find((s) => s.key === "div-a/title-xiv/text@1");
  assert.equal(loose?.kind, "toc");
  assert.equal(loose.locator, "Div. A, Title XIV, Unnumbered text");
});

test("a resolution's whereas clauses become a preamble unit before the body", () => {
  const source = parseBillXml(fixture("resolution.xml"), meta);
  assert.deepEqual(
    source.sections.map((s) => [s.key, s.kind, s.locator]),
    [
      ["preamble", "preamble", "Preamble"],
      ["sec@1", "section", "Body text"],
    ],
  );
  assert.equal(source.sections[0]!.text.split("\n").length, 3);
  assert.ok(
    source.sections[1]!.text.startsWith(
      "That the House of Representatives—\n(1) recognizes",
    ),
  );
});

test("a body with no sections is one block unit", () => {
  const source = parseBillXml(fixture("no-sections.xml"), meta);
  assert.deepEqual(
    source.sections.map((s) => [s.key, s.kind, s.locator]),
    [["body", "block", "Body text"]],
  );
  assert.ok(
    source.sections[0]!.text.includes(
      "strike “$500,000” and insert “$750,000”.",
    ),
  );
  assert.ok(
    source.sections[0]!.text.includes(
      "(3) Audit.—The Inspector General shall audit",
    ),
  );
});

test("renumbering a section keeps its text hash", () => {
  const xml = fixture("omnibus.xml");
  const renumbered = xml.replace("<enum>201.</enum>", "<enum>205.</enum>");
  assert.notEqual(renumbered, xml);
  const before = byLocator(parseBillXml(xml, meta), "Div. A, Sec. 201");
  const after = byLocator(parseBillXml(renumbered, meta), "Div. A, Sec. 205");
  assert.equal(after.textHash, before.textHash);
  assert.notEqual(after.key, before.key);

  const reworded = byLocator(
    parseBillXml(xml.replace("$10,000,000", "$12,000,000"), meta),
    "Div. A, Sec. 201",
  );
  assert.notEqual(reworded.textHash, before.textHash);
});

test("flat text is one complete unit", () => {
  const text =
    "SECTION 1. SHORT TITLE.\r\n\r\nThis Act may be cited as the Example Act.\r\n\r\nSEC. 2. PENALTY.\r\n\r\nA violation is punishable by a fine of $500.\r\n";
  const source = parseFlatText(text, meta);
  assert.equal(source.structure, "flat");
  assert.equal(source.sections.length, 1);
  const [body] = source.sections;
  assert.equal(body!.key, "body");
  assert.equal(body!.locator, "Full text");
  assert.equal(body!.text, text.replaceAll("\r\n", "\n").trim());
  assert.equal(locatorFor(body!, body!.text.indexOf("fine")), "Full text");
  assert.equal(source.charCount, body!.text.length);
  assert.throws(() => parseFlatText(" \n ", meta), BillParseError);
});

test("a download that is not a whole bill document throws BillDownloadError", () => {
  const xml = fixture("hr_7008.xml");
  const cases: [string, string][] = [
    [
      "an HTML error page",
      "<html><body><h1>503 Service Unavailable</h1></body></html>",
    ],
    ["a download cut mid-file", xml.slice(0, Math.floor(xml.length / 2))],
    ["an empty string", ""],
  ];
  for (const [label, input] of cases) {
    assert.throws(() => parseBillXml(input, meta), BillDownloadError, label);
  }
});

test("a whole document that cannot be sectioned throws BillParseError", () => {
  const cases: [string, string][] = [
    [
      "a bill with no body",
      "<bill><form><legis-num>H. R. 1</legis-num></form></bill>",
    ],
    ["an empty body", "<bill><legis-body>  </legis-body></bill>"],
  ];
  for (const [label, input] of cases) {
    assert.throws(() => parseBillXml(input, meta), BillParseError, label);
  }
});

const fullNdaa = process.env.BILL_TEXT_FULL_NDAA;

test(
  "the full H.R. 8800 parses into 1,109 numbered sections",
  {
    skip: fullNdaa ? false : "set BILL_TEXT_FULL_NDAA to the full hr_8800.xml",
  },
  () => {
    const xml = readFileSync(fullNdaa!, "utf8");
    const started = performance.now();
    const source = parseBillXml(xml, meta);
    const ms = performance.now() - started;

    // Title XXXV opens with a Subtitle A that has a heading and nothing else. It
    // is on no section's path, so a BillSource cannot reproduce its label.
    const emptySubtitle =
      '<subtitle id="HB3665CB45C314D509364DBE03E63DE74"><enum>A</enum><header>Authorization of Appropriations</header></subtitle>';
    assert.ok(xml.includes(emptySubtitle));
    assertPartitions(source, xml.replace(emptySubtitle, ""));

    // 1,109 <section> elements sit outside quoted blocks; each is one unit of
    // kind section or toc with an enum. The one other unit is Title XIV's
    // table of contents, which has no enum.
    const numbered = source.sections.filter((s) => s.enum !== null);
    assert.equal(numbered.length, 1109);
    assert.ok(numbered.every((s) => s.kind === "section" || s.kind === "toc"));
    assert.deepEqual(countKinds(source), { section: 1108, toc: 2 });
    assert.equal(byLocator(source, "Sec. 2").kind, "toc");
    assert.equal(new Set(source.sections.map((s) => s.key)).size, 1110);
    assert.equal(new Set(source.sections.map((s) => s.locator)).size, 1110);

    const largest = source.sections
      .filter((s) => s.kind !== "toc")
      .reduce((a, b) => (b.text.length > a.text.length ? b : a));
    assert.equal(largest.locator, "Div. D, Sec. 4201");
    assert.ok(ms < 5000, `parse took ${Math.round(ms)} ms`);
    console.log(
      `H.R. 8800: ${source.sections.length} units ${JSON.stringify(countKinds(source))}, ` +
        `${source.charCount} chars, largest non-toc ${largest.locator} ${largest.text.length} chars, ` +
        `parse ${Math.round(ms)} ms`,
    );
  },
);

test("text a committee struck in a reported version is not part of the bill", () => {
  const xml = `<?xml version="1.0"?>
<bill bill-stage="Reported-in-House"><legis-body changed="deleted" reported-display-style="strikethrough"><section><enum>1.</enum><header>Original penalty</header><text>A violation is punishable by a fine of $100.</text></section></legis-body><legis-body changed="added" reported-display-style="italic"><section><enum>1.</enum><header>Substitute penalty</header><text>A violation is punishable by a fine of $5,000.</text></section></legis-body></bill>`;
  const source = parseBillXml(xml, meta);
  assert.equal(source.sections.length, 1);
  assert.equal(source.sections[0]!.heading, "Substitute penalty");
  assert.ok(source.sections[0]!.text.includes("$5,000"));
  assert.ok(!source.sections.some((s) => s.text.includes("$100")));
});

test("an inline struck phrase in a reported bill is not fused to its replacement", () => {
  const xml = `<?xml version="1.0"?>
<bill bill-stage="Reported-in-Senate"><legis-body><section><enum>2.</enum><header>Administrator</header><text>(referred to in this <deleted-phrase reported-display-style="strikethrough">section</deleted-phrase><added-phrase reported-display-style="italic">subsection</added-phrase> as the Administrator).</text></section></legis-body></bill>`;
  const [section] = parseBillXml(xml, meta).sections;
  assert.match(section!.text, /in this subsection as/);
  assert.doesNotMatch(section!.text, /sectionsubsection/);
});

test("text after a list is located at the level that holds the list", () => {
  const xml = `<?xml version="1.0"?>
<bill><legis-body><section><enum>529.</enum><header>Limits</header><subsection><enum>(a)</enum><header>In general</header><text>No funds may be used for—</text><paragraph><enum>(1)</enum><text>travel;</text></paragraph><paragraph><enum>(2)</enum><text>lodging;</text></paragraph><continuation-text>unless the Secretary certifies the need to the committees in writing.</continuation-text></subsection></section></legis-body></bill>`;
  const [section] = parseBillXml(xml, meta).sections;
  const at = section!.text.indexOf("unless the Secretary");
  assert.equal(locatorFor(section!, at), "Sec. 529(a)");
  assert.equal(
    locatorFor(section!, section!.text.indexOf("lodging")),
    "Sec. 529(a)(2)",
  );
});
