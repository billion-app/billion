import { createHash } from "node:crypto";

import type {
  Anchor,
  BillSection,
  BillSource,
  ContainerRef,
  SectionKey,
  SectionKind,
  Sha256,
} from "./types.js";

export interface SectionSpec {
  text: string;
  enum?: string | null;
  heading?: string | null;
  kind?: SectionKind;
  path?: readonly ContainerRef[];
  anchors?: readonly Anchor[];
}

const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex") as Sha256;

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** Anchors for text rendered one enumerated element per line, two spaces per depth. */
export function anchorsFor(text: string): Anchor[] {
  const anchors: Anchor[] = [];
  const chain: string[] = [];
  let offset = 0;
  for (const line of text.split("\n")) {
    const match = /^( *)(\([A-Za-z0-9]+\))/.exec(line);
    if (match && match[1]!.length >= 2) {
      const depth = match[1]!.length / 2;
      chain.length = depth - 1;
      chain[depth - 1] = match[2]!;
      anchors.push({
        offset: offset + match[1]!.length,
        label: chain.join(""),
      });
    }
    offset += line.length + 1;
  }
  return anchors;
}

/** A BillSource built directly from section specs, standing in for the XML parser. */
export function makeSource(
  specs: readonly SectionSpec[],
  version: { code?: string; label?: string } = {},
): BillSource {
  const sections: BillSection[] = specs.map((spec, ordinal) => {
    const kind = spec.kind ?? "section";
    const path = spec.path ?? [];
    const enumText = spec.enum === undefined ? String(ordinal + 1) : spec.enum;
    const heading = spec.heading === undefined ? null : spec.heading;
    const division = path.find((c) => c.kind === "division");
    const base =
      kind === "preamble" ? "Preamble" : `Sec. ${enumText ?? ordinal + 1}`;
    return {
      key: [
        ...path.map((c) => `${c.kind.slice(0, 3)}-${slug(c.enum ?? "x")}`),
        kind === "preamble"
          ? "preamble"
          : `sec-${slug(enumText ?? `o${ordinal}`)}`,
      ].join("/") as SectionKey,
      kind,
      ordinal,
      path,
      enum: enumText,
      heading,
      locator: division?.enum ? `Div. ${division.enum}, ${base}` : base,
      text: spec.text,
      textHash: hash(`${heading ?? ""}\n${spec.text}`),
      anchors: spec.anchors ?? anchorsFor(spec.text),
    };
  });
  return {
    bill: { congress: 119, billType: "hr", billNumber: "8800" },
    version: {
      code: version.code ?? "eh",
      label: version.label ?? "Engrossed in House",
      date: "2026-09-10",
      url: "https://www.congress.gov/bill/119th-congress/house-bill/8800/text",
    },
    structure: "xml",
    sections,
    textHash: hash(sections.map((s) => `${s.key}:${s.textHash}`).join("\n")),
    charCount: sections.reduce((sum, s) => sum + s.text.length, 0),
  };
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CLAUSES = [
  "the Secretary of Defense shall submit to the congressional defense committees a report on the implementation of this section",
  "not later than 180 days after the date of the enactment of this Act, the Secretary shall prescribe regulations to carry out this subsection",
  "funds authorized to be appropriated by this Act may not be obligated or expended until the certification described in this paragraph is made",
  "the term covered entity means a person that enters into a contract with the Department for the procurement of covered items",
  "section 2302 of title 10, United States Code, is amended by striking the period at the end and inserting a semicolon",
  "the authority provided by this section shall terminate on the date that is five years after the date of the enactment of this Act",
  "the Under Secretary shall establish a pilot program to assess the feasibility of the activities described in this subsection",
  "nothing in this section shall be construed to limit the authority of the head of an element of the intelligence community",
];

const ROMAN = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
  "XIII",
  "XIV",
  "XV",
  "XVI",
  "XVII",
  "XVIII",
  "XIX",
  "XX",
];

function sectionBody(
  enumText: string,
  heading: string,
  targetChars: number,
  random: () => number,
): string {
  const lines = [`SEC. ${enumText}. ${heading.toUpperCase()}.`];
  let chars = lines[0]!.length;
  const letters = "abcdefghijklmnopqrstuvwxyz";
  for (let sub = 0; chars < targetChars; sub++) {
    const subEnum = letters[sub % 26]!.repeat(1 + Math.floor(sub / 26));
    const paragraphs = 1 + Math.floor(random() * 5);
    for (let p = 0; p <= paragraphs && chars < targetChars; p++) {
      const clause = CLAUSES[Math.floor(random() * CLAUSES.length)]!;
      const line =
        p === 0
          ? `  (${subEnum}) In general.—With respect to section ${enumText}, ${clause}.`
          : `    (${p}) For purposes of section ${enumText}(${subEnum}), ${clause}; and the amount is $${(sub + 1) * 1_000 + p},000.`;
      lines.push(line);
      chars += line.length + 1;
    }
  }
  return lines.join("\n");
}

export const NDAA_SECTION_COUNT = 1_109;
export const NDAA_TOC_ENUM = "2";
export const NDAA_TABLE_ENUM = "3105";

/**
 * A source shaped like H.R. 8800: 1,109 sections in 5 divisions and 37 titles,
 * a log-normal size distribution around a 1,566-character median, one 106k
 * table of contents and one 70k funding table, about 2.8M characters in all.
 */
export function makeNdaaShapedSource(): BillSource {
  const random = mulberry32(8800);
  const titlesPerDivision = [17, 8, 5, 4, 3];
  const containers: ContainerRef[][] = titlesPerDivision.flatMap(
    (titles, d) => {
      const division: ContainerRef = {
        kind: "division",
        enum: "ABCDE"[d]!,
        heading: `Division ${"ABCDE"[d]} Authorizations and Related Matters`,
      };
      return Array.from({ length: titles }, (_, t) => [
        division,
        {
          kind: "title" as const,
          enum: ROMAN[t]!,
          heading: `Title ${ROMAN[t]} of Division ${"ABCDE"[d]} Programs`,
        },
      ]);
    },
  );

  const specs: SectionSpec[] = [
    {
      enum: "1",
      heading: "Short title",
      text: "SEC. 1. SHORT TITLE.\n  This Act may be cited as the National Defense Authorization Act for Fiscal Year 2027.",
    },
    {
      enum: NDAA_TOC_ENUM,
      heading: "Organization of Act into divisions; table of contents",
      kind: "toc",
      text: Array.from(
        { length: 2_650 },
        (_, i) => `Sec. ${i + 100}. Heading of a section listed in the table.`,
      )
        .join("\n")
        .slice(0, 106_000),
    },
  ];
  const sectionsInTitles = NDAA_SECTION_COUNT - specs.length;
  const perTitle = containers.map((_, i) => 12 + ((i * 37) % 36));
  const scale = sectionsInTitles / perTitle.reduce((a, b) => a + b, 0);
  let assigned = 0;
  containers.forEach((path, i) => {
    const isLast = i === containers.length - 1;
    const count = isLast
      ? sectionsInTitles - assigned
      : Math.round(perTitle[i]! * scale);
    assigned += count;
    const base = (i + 1) * 100;
    for (let n = 1; n <= count; n++) {
      const enumText = String(base + n);
      const heading = `Matters relating to program ${enumText}`;
      if (enumText === NDAA_TABLE_ENUM) {
        const rows = Array.from(
          { length: 1_400 },
          (_, r) =>
            `Line ${r + 1} | Account ${r + 1} for procurement | $${r + 7},500,000`,
        ).join("\n");
        specs.push({
          enum: enumText,
          heading: "Funding table",
          path,
          text: `SEC. ${enumText}. FUNDING TABLE.\n${rows}`.slice(0, 70_000),
          anchors: [],
        });
        continue;
      }
      const gaussian =
        Math.sqrt(-2 * Math.log(1 - random())) *
        Math.cos(2 * Math.PI * random());
      const target = Math.min(
        60_000,
        Math.max(250, Math.round(1_566 * Math.exp(0.92 * gaussian))),
      );
      specs.push({
        enum: enumText,
        heading,
        path,
        text: sectionBody(enumText, heading, target, random),
      });
    }
  });
  return makeSource(specs);
}

/** The same source with one section's text replaced, as a new text version would deliver it. */
export function replaceSectionText(
  source: BillSource,
  ordinal: number,
  text: string,
): BillSource {
  const sections = source.sections.map((section) =>
    section.ordinal === ordinal
      ? {
          ...section,
          text,
          textHash: hash(`${section.heading ?? ""}\n${text}`),
          anchors: anchorsFor(text),
        }
      : section,
  );
  return {
    ...source,
    sections,
    textHash: hash(sections.map((s) => `${s.key}:${s.textHash}`).join("\n")),
    charCount: sections.reduce((sum, s) => sum + s.text.length, 0),
  };
}
