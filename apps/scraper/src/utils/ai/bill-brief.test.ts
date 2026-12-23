import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { BillBrief } from "@acme/validators";
import {
  BILL_ANALYSIS_VERSION,
  BILL_BRIEF_VERSION,
  BillBriefSchema,
  isCurrentBillBrief,
  isUsableBillBrief,
  parseBillBriefRecord,
} from "@acme/validators";

import { locateQuote, parseFlatText } from "../../bill-text/index.js";
import { parseBillXml } from "../../bill-text/parse.js";
import {
  attachChangeQuotes,
  BEFORE_NOT_COVERED,
  coerceAffectedDirections,
  deriveLegalStatus,
  dropContradictedClaims,
  dropUncitedContextPoints,
  dropUnrecognisedChangeKinds,
  findAbsenceClaims,
  findConditionalTense,
  findLoadedLanguage,
  findNameDrift,
  findOveremphasis,
  findUnexplainedJargon,
  findWordiness,
  GeneratedBriefQuoteSchema,
  GeneratedDeepDiveSchema,
  giveTakeawaysASubject,
  locateBriefQuotes,
  parseBriefWithSectionRecovery,
  trimAnswerBold,
  truncateOverlongLists,
  unifyRoleNames,
  verifyBriefContext,
  verifyBriefReading,
} from "./bill-brief.js";
import { fixtureModel } from "./fixtures/court-brief-fixtures.js";

const meta = {
  bill: { congress: 119, billType: "hr", billNumber: "7008" },
  version: {
    code: "eh",
    label: "Engrossed in House",
    date: "2026-07-22",
    url: "https://example.test/BILLS-119hr7008eh.xml",
  },
};
const hr7008 = parseBillXml(
  readFileSync(
    new URL("../../bill-text/__fixtures__/hr_7008.xml", import.meta.url),
    "utf8",
  ),
  meta,
);

const SOURCE = `
SEC. 4. WAIVER OF ENVIRONMENTAL REVIEW.

  (a) In general.--The Secretary may waive the requirements of section
102(2)(C) of the National Environmental Policy Act of 1969 with respect
to any covered project, if the Secretary determines that the waiver is
necessary to meet an operational deadline.

  (b) Authorization of appropriations.--There is authorized to be
appropriated $1,200,000,000 for fiscal year 2027 to carry out this
section.
`;

const flat = parseFlatText(SOURCE, meta);

function brief(overrides: Partial<BillBrief> = {}): BillBrief {
  return {
    summary:
      "The bill would let the Secretary **skip environmental reviews** to meet some operational deadlines.",
    hook: "The bill would let the Secretary skip environmental reviews for covered projects when an operational deadline is at risk. The text does not define which deadlines would qualify.",
    facts: [
      {
        label: "Authorized funding",
        value: "$1.2B",
        note: "For fiscal year 2027.",
      },
    ],
    changes: [
      {
        kind: "waives",
        title: "Environmental review can be skipped",
        before:
          "Covered projects must complete a review under the National Environmental Policy Act.",
        after:
          "The Secretary would be able to waive that review to meet an operational deadline.",
      },
    ],
    affected: [
      {
        group: "Communities near covered projects",
        takeaway:
          "Nearby communities would lose a required opportunity for public comment.",
        effect:
          "They would lose the public comment step that the review process provides.",
        direction: "loses",
      },
    ],
    unknowns: [
      "The text does not define what counts as an operational deadline.",
    ],
    terms: [],
    reading: [],
    ...overrides,
  };
}

void test("article headlines stay separate from provision labels and remain optional for old caches", () => {
  const legacy = brief();
  assert.equal(BillBriefSchema.parse(legacy).headline, undefined);
  const headline =
    "Environmental reviews could be waived for project deadlines";
  const authored = brief({ headline });
  const parsed = parseBriefWithSectionRecovery(authored, "TEST 1");
  assert.equal(parsed.headline, headline);
  assert.equal(
    locateBriefQuotes(parsed, flat.sections).brief.headline,
    headline,
  );
  assert.equal(parsed.changes[0]?.title, legacy.changes[0]?.title);
});

void test("article headlines participate in editorial checks", () => {
  assert.ok(
    findLoadedLanguage(
      brief({ headline: "A common sense plan for energy" }),
    ).includes("common sense"),
  );
  assert.ok(
    findOveremphasis(
      brief({ headline: "**Road funding** for states" }),
    ).includes("headline"),
  );
  assert.ok(
    findUnexplainedJargon(
      brief({ headline: "A discretionary grant for road construction" }),
    ).includes("discretionary grant"),
  );
});

void test("reader introductions survive validation without being invented for older briefs", () => {
  const legacy = brief();
  assert.equal(BillBriefSchema.parse(legacy).changes[0]?.reader, undefined);
  const change = legacy.changes[0];
  assert.ok(change);
  const reader = {
    summary:
      "The Secretary could skip a review when a project deadline is at risk.",
    question: "Which deadlines would qualify?",
    answer: "The source does not define which deadlines would qualify.",
  };
  const current = brief({ changes: [{ ...change, reader }] });
  assert.deepEqual(BillBriefSchema.parse(current).changes[0]?.reader, reader);
  const verified = locateBriefQuotes(current, flat.sections);
  assert.deepEqual(verified.brief.changes[0]?.reader, reader);
});

void test("reader summaries, questions and answers cannot bypass editorial checks", () => {
  const original = brief();
  const change = original.changes[0];
  assert.ok(change);
  const current = brief({
    changes: [
      {
        ...change,
        reader: {
          summary: "This common sense proposal would skip a review.",
          question: "Would this remove red tape?",
          answer:
            "The discretionary grant has a **new** and **different** test.",
        },
      },
    ],
  });
  assert.ok(findLoadedLanguage(current).includes("common sense"));
  assert.ok(findLoadedLanguage(current).includes("red tape"));
  assert.ok(findUnexplainedJargon(current).includes("discretionary grant"));
  assert.ok(findOveremphasis(current).includes("changes[0].reader.answer"));
});

const briefSource = {
  versionCode: "eh",
  versionLabel: "Engrossed in House",
  textHash: "0".repeat(64),
  sections: 3,
  mode: "full" as const,
  analysisVersion: BILL_ANALYSIS_VERSION,
  unanalysed: [],
};

void test("older brief records stay renderable, keep their own version and are not current cache hits", () => {
  const metadata = {
    legalStatus: "proposed" as const,
    verifiedQuotes: 0,
    generatedAt: "2026-07-26T00:00:00.000Z",
    modelVersion: "legacy-model",
  };
  const { summary: _summary, ...legacyBrief } = brief();
  for (const version of [5, 6, 7]) {
    const row = { ...legacyBrief, ...metadata, version };
    assert.equal(isUsableBillBrief(row), true);
    assert.equal(isCurrentBillBrief(row), false);
    const served = parseBillBriefRecord(row);
    assert.equal(served?.version, version);
    assert.match(served?.summary ?? "", /Secretary/);
  }

  const v8 = { ...brief(), ...metadata, version: 8 };
  const served = parseBillBriefRecord(v8);
  assert.equal(served?.version, 8, "a served v8 brief is not restamped");
  assert.equal(served?.source, undefined);
  assert.equal(served?.summary, brief().summary);
  assert.equal(isCurrentBillBrief(v8), false);
  assert.equal(
    isCurrentBillBrief(served),
    false,
    "a brief normalized for serving is never a cache hit",
  );
  assert.equal(
    isCurrentBillBrief({ ...v8, version: BILL_BRIEF_VERSION }),
    false,
    "version 9 without its source is not a brief",
  );
});

void test("a brief is current only at version 9 under the current section analysis", () => {
  const row = {
    ...brief(),
    version: BILL_BRIEF_VERSION,
    source: briefSource,
    legalStatus: "proposed" as const,
    verifiedQuotes: 0,
    generatedAt: "2026-12-05T00:00:00.000Z",
    modelVersion: "model",
  };
  assert.equal(BILL_BRIEF_VERSION, 9);
  assert.equal(isCurrentBillBrief(row), true);
  assert.deepEqual(parseBillBriefRecord(row)?.source, briefSource);
  assert.equal(
    isCurrentBillBrief({
      ...row,
      source: {
        ...briefSource,
        analysisVersion: BILL_ANALYSIS_VERSION + 1,
      },
    }),
    false,
  );
  assert.equal(
    isCurrentBillBrief({
      ...row,
      source: { ...briefSource, unanalysed: ["Sec. 3 (part 2 of 4)"] },
    }),
    false,
    "a brief written around unread parts is retried until they are read",
  );
});

void test("v1 briefs receive client defaults at the API boundary", () => {
  const current = brief();
  const v1 = {
    version: 1,
    hook: current.hook,
    facts: current.facts,
    changes: current.changes,
    affected: current.affected.map(({ takeaway: _takeaway, ...item }) => item),
    unknowns: current.unknowns,
    terms: current.terms,
    sections: [],
    legalStatus: "proposed" as const,
    verifiedQuotes: 0,
    generatedAt: "2026-07-26T00:00:00.000Z",
    modelVersion: "legacy-model",
  };
  const normalized = parseBillBriefRecord(v1);

  assert.equal(normalized?.version, 1);
  assert.deepEqual(normalized?.reading, []);
  assert.match(normalized?.summary ?? "", /Secretary/);
  assert.equal(normalized?.affected[0]?.takeaway, current.affected[0]?.effect);
});

void test("plain editorial copy is valid and excess emphasis is bounded", () => {
  assert.deepEqual(findOveremphasis(brief()), []);
  const overworked = brief({
    summary:
      "The bill would let the Secretary **skip reviews** to meet **some deadlines**.",
    hook: "The bill would **skip reviews**, **change a deadline**, and **remove public comment**.",
    changes: [
      {
        ...brief().changes[0]!,
        before: "Projects must **complete a review** with **public comment**.",
        quote: {
          text: "**An exact source** may **contain emphasis** and is not edited.",
        },
      },
    ],
  });
  assert.deepEqual(findOveremphasis(overworked), [
    "summary",
    "hook",
    "changes[0].before",
  ]);
});

void test("short, one-idea copy passes the wordiness check", () => {
  assert.deepEqual(findWordiness(brief()), []);
});

void test("a crammed hook, a long change and a status-only sentence are each named", () => {
  const wordy = findWordiness(
    brief({
      hook: "Companies developing powerful AI systems in California would need to give safety reports, notify regulators within **24 hours** of serious incidents, and could face fines up to $1 million per violation per day. The proposal also embeds government inspectors inside these companies. It is a proposal only and has not become law.",
      changes: [
        {
          ...brief().changes[0]!,
          after:
            "The proposal would expand whistleblower protections, require large AI companies to offer anonymous internal reporting with monthly updates, and let courts award attorney fees to workers who win retaliation lawsuits.",
        },
      ],
    }),
  );
  assert.deepEqual(wordy, [
    "hook has 52 words (limit 50)",
    "hook has a 33-word sentence (limit 20)",
    'hook spends a sentence on legal status: "It is a proposal only and has not become law."',
    "changes[0].after has 30 words (limit 25)",
    "changes[0].after has a 30-word sentence (limit 20)",
  ]);
});

void test("a sentence that mentions status alongside a real change is not filler", () => {
  assert.deepEqual(
    findWordiness(
      brief({
        hook: "The bill passed the House but has not become law. It would let the Secretary skip some reviews.",
      }),
    ),
    [],
  );
  assert.equal(
    findWordiness(
      brief({ hook: "It would skip reviews. It has not become law." }),
    ).length,
    1,
  );
});

void test("an answer bolds its answering phrase, not a whole list", () => {
  const answering = (answer: string) =>
    findWordiness(
      brief({
        changes: [
          {
            ...brief().changes[0]!,
            reader: {
              summary: "The Secretary could skip some environmental reviews.",
              question: "Which deadlines count?",
              answer,
            },
          },
        ],
      }),
    );
  assert.deepEqual(
    answering("Only **deadlines set by an emergency order** would count."),
    [],
  );
  assert.deepEqual(
    answering(
      "**Deadlines for flood repair, wildfire recovery, bridge safety work and power restoration** would count.",
    ),
    [
      "changes[0].reader.answer bolds 12 words (limit 8): bold only the answering phrase",
    ],
  );
});

// AB 1's shape: one role the bill names often, a separate group it names
// twice, and "monitor" only as a verb.
const evaluatorBill = parseFlatText(
  `SEC. 1. EMBEDDED EVALUATORS.

  (a) The office shall assign an embedded evaluator to each large developer.
${Array.from(
  { length: 10 },
  (_, i) =>
    `  (${i + 1}) The evaluator shall review the developer's tests and the evaluators shall report.`,
).join("\n")}
  (b) The developer shall monitor its models. Registered AI auditors shall
certify the report, and an auditor may not be an employee.
`,
  meta,
);

function roles(summary: string, hook: string, answer?: string): BillBrief {
  const base = brief({ summary, hook });
  return answer
    ? {
        ...base,
        changes: [
          {
            ...base.changes[0]!,
            reader: { summary, question: "What would they do?", answer },
          },
        ],
      }
    : base;
}

void test("one role named two ways is flagged, one name is not", () => {
  assert.deepEqual(
    findNameDrift(
      roles(
        "State evaluators would work inside large AI companies.",
        "Evaluators would check safety tests. Companies would monitor nothing.",
      ),
      evaluatorBill,
    ),
    [],
  );
  assert.deepEqual(
    findNameDrift(
      roles(
        "State monitors would work inside large AI companies.",
        "Evaluators would check safety tests.",
      ),
      evaluatorBill,
    ),
    [
      'the brief calls one role "evaluator" and "monitor": use one plain name in every field, including before, after, answers and the deepDive',
    ],
  );
});

void test("a group the bill names separately is not drift", () => {
  assert.deepEqual(
    findNameDrift(
      roles(
        "State evaluators would work inside large AI companies.",
        "Registered auditors would certify the evaluators' reports.",
      ),
      evaluatorBill,
    ),
    [],
  );
});

void test("a role named two ways takes the bill's word, and other groups keep theirs", () => {
  const unified = unifyRoleNames(
    roles(
      "A monitor would work inside each large AI company.",
      "Safety Monitors would check tests. Evaluators would report. Auditors would certify.",
      "Monitors would see the models. The company must let them monitor its work.",
    ),
    evaluatorBill,
  );
  assert.equal(
    unified.summary,
    "An evaluator would work inside each large AI company.",
  );
  assert.equal(
    unified.hook,
    "Safety Evaluators would check tests. Evaluators would report. Auditors would certify.",
  );
  assert.equal(
    unified.changes[0]!.reader!.answer,
    "Evaluators would see the models. The company must let them monitor its work.",
  );
  assert.deepEqual(findNameDrift(unified, evaluatorBill), []);
});

void test("without a clear word in the bill, the brief's names are left alone", () => {
  const drifting = roles(
    "State monitors would work inside large AI companies.",
    "Evaluators would check safety tests.",
  );
  assert.equal(unifyRoleNames(drifting, flat), drifting);
});

void test("a bolded list in an answer loses its bold, a key phrase keeps it", () => {
  const trimmed = trimAnswerBold(
    roles(
      "State evaluators would work inside large AI companies.",
      "Evaluators would check safety tests.",
      "They would get **access to information, staff, computers, buildings and every model**. Reports are due in **15 days**.",
    ),
  );
  assert.equal(
    trimmed.changes[0]!.reader!.answer,
    "They would get access to information, staff, computers, buildings and every model. Reports are due in **15 days**.",
  );
});

void test("a loaded word the bill itself uses, or inside a hyphenated description, is not flagged", () => {
  const hook =
    "Companies would report dangerous incidents. A dangerous-disease exception would remain.";
  assert.deepEqual(findLoadedLanguage(brief({ hook })), ["dangerous"]);
  assert.deepEqual(
    findLoadedLanguage(
      brief({ hook }),
      parseFlatText(
        "SEC. 1. A developer shall report a dangerous capability.",
        meta,
      ),
    ),
    [],
  );
  assert.deepEqual(
    findLoadedLanguage(
      brief({ hook: "A dangerous-disease exception would remain." }),
    ),
    [],
  );
});

void test("a takeaway without a subject gets the pronoun for its group", () => {
  const base = brief();
  const fixed = giveTakeawaysASubject({
    ...base,
    affected: [
      {
        ...base.affected[0]!,
        group: "Large AI companies",
        takeaway: "Would need to publish monthly reports.",
      },
      {
        ...base.affected[0]!,
        group: "State emergency office",
        takeaway: "Could fine AI companies.",
      },
      {
        ...base.affected[0]!,
        group: "Workers",
        takeaway: "Workers would gain new protections.",
      },
      {
        ...base.affected[0]!,
        group: "Death-row prisoners in state custody",
        takeaway: "Would lose most access to federal courts.",
      },
      {
        ...base.affected[0]!,
        group: "California's Office of Emergency Services",
        takeaway: "Would gain power to adjust the limit.",
      },
    ],
  });
  assert.deepEqual(
    fixed.affected.map((group) => group.takeaway),
    [
      "They would need to publish monthly reports.",
      "It could fine AI companies.",
      "Workers would gain new protections.",
      "They would lose most access to federal courts.",
      "It would gain power to adjust the limit.",
    ],
  );
});

void test("a sentence that opens on its verb is named", () => {
  assert.deepEqual(
    findWordiness(
      brief({
        affected: [
          {
            ...brief().affected[0]!,
            takeaway: "Would face the same trading ban.",
          },
        ],
      }),
    ),
    [
      'affected[0].takeaway starts a sentence without saying who: "Would face the…"',
    ],
  );
});

void test("a deep dive written as paragraphs is stored with blank lines between them", () => {
  const parsed = GeneratedDeepDiveSchema.parse({
    title: "Inspectors inside AI companies",
    dek: "What the state's evaluators could see, and how often they would report.",
    paragraphs: [
      "## What changes",
      "State evaluators would work inside large AI companies.",
    ],
  });
  assert.equal(
    parsed.body,
    "## What changes\n\nState evaluators would work inside large AI companies.",
  );
  assert.equal("paragraphs" in parsed, false);
});

void test("further reading keeps only URLs found by the research loop", () => {
  const result = verifyBriefReading(
    brief({
      reading: [
        {
          title: "A useful researched explainer",
          publisher: "Congressional Research Service",
          url: "https://example.com/researched/",
          whyRead:
            "It explains how Congress turns a spending limit into money.",
        },
        {
          title: "A convincing but invented article",
          publisher: "Made Up News",
          url: "https://example.com/invented",
          whyRead:
            "The model created this URL, so readers should never see it.",
        },
      ],
    }),
    [
      {
        id: 1,
        title: "Researched source",
        url: "https://example.com/researched",
      },
    ],
  );

  assert.deepEqual(
    result.reading.map((item) => item.url),
    ["https://example.com/researched"],
  );
});

void test("historical context requires two opened research sources", () => {
  const researched = [
    {
      id: 1,
      title: "First opened source",
      url: "https://example.com/first",
    },
    {
      id: 2,
      title: "Second opened source",
      url: "https://example.com/second",
    },
  ];
  const result = verifyBriefContext(
    brief({
      whyNotBefore: {
        summary:
          "Earlier proposals stalled because lawmakers had not resolved two separate implementation questions.",
        points: [
          {
            text: "The first documented disagreement concerned which existing rules the proposal would replace.",
            citations: [
              {
                title: "First opened source",
                publisher: "Research Office",
                url: "https://example.com/first/",
              },
              {
                title: "Invented source",
                publisher: "Made Up News",
                url: "https://example.com/invented",
              },
            ],
          },
          {
            text: "A second source documents a separate disagreement over how the new rule would be enforced.",
            citations: [
              {
                title: "Second opened source",
                publisher: "Research Office",
                url: "https://example.com/second",
              },
            ],
          },
        ],
      },
    }),
    researched,
    "H.R. 1",
  );

  assert.deepEqual(
    result.whyNotBefore?.points.flatMap((point) =>
      point.citations.map((citation) => citation.url),
    ),
    ["https://example.com/first", "https://example.com/second"],
  );

  const underSourced = verifyBriefContext(
    brief({
      whyNotBefore: {
        summary:
          "One opened page alone is not enough to support this historical explanation.",
        points: [
          {
            text: "This claim has only one source, so the whole optional section should be removed.",
            citations: [
              {
                title: "First opened source",
                publisher: "Research Office",
                url: "https://example.com/first",
              },
            ],
          },
        ],
      },
    }),
    researched,
    "H.R. 1",
  );
  assert.equal(underSourced.whyNotBefore, undefined);
});

void test("a located quote is stored as the bill's own words, with its section and a computed locator", () => {
  const fees = hr7008.sections.find((section) => section.key === "sec-2");
  assert.ok(fees);
  const input = brief({
    facts: [
      {
        label: "Fee for a violation",
        value: "Set by formula",
        // Retyped in lower case with straight punctuation, cited to the wrong
        // section, and carrying a locator the model made up.
        quote: {
          text: "any amounts collected in fees authorized by this section shall be deposited in the general fund of the treasury",
          sectionKey: "sec-3",
          locator: "Sec. 9(z)",
        },
      },
    ],
  });

  const { brief: located, verified } = locateBriefQuotes(
    input,
    hr7008.sections,
  );
  const quote = located.facts[0]?.quote;

  assert.equal(verified, 1);
  assert.equal(quote?.sectionKey, "sec-2");
  assert.match(quote?.locator ?? "", /^Sec\. 2\(/);
  assert.ok(quote && fees.text.includes(quote.text), "official span");
  assert.match(quote.text, /^Any amounts collected in fees/);
});

void test("a claim that the bill is silent is flagged when its text addresses the topic", () => {
  const silent = "The bill does not specify a deadline for the new rules.";
  const open = "The text does not define what counts as a covered investment.";
  const baseline = findAbsenceClaims(brief({ unknowns: [open] }), hr7008);
  assert.ok(!baseline.some((claim) => open.includes(claim)));

  const flagged = brief({ unknowns: [silent, open] });
  assert.equal(findAbsenceClaims(flagged, hr7008).length, baseline.length + 1);
  assert.deepEqual(dropContradictedClaims(flagged, hr7008).unknowns, [open]);

  const only = brief({ unknowns: [silent] });
  assert.deepEqual(
    dropContradictedClaims(only, hr7008).unknowns,
    [silent],
    "a brief keeps its last unknown",
  );
});

void test("a contradicted claim is cut from prose, and a before that is only the claim says it is not covered", () => {
  const silent = "The bill does not specify a deadline for the new rules.";
  const base = brief();
  const repaired = dropContradictedClaims(
    {
      ...base,
      hook: `The Secretary could skip some reviews. ${silent}`,
      changes: [{ ...base.changes[0]!, before: silent }],
      deepDive: {
        title: "How the waiver would work",
        dek: "The Secretary could skip reviews to meet a deadline.",
        body: `## The waiver\n\nThe Secretary could skip a review. ${silent}\n\n${silent}`,
      },
    },
    hr7008,
  );
  assert.equal(repaired.hook, "The Secretary could skip some reviews.");
  assert.equal(repaired.changes[0]!.before, BEFORE_NOT_COVERED);
  assert.equal(
    repaired.deepDive?.body,
    `## The waiver\n\nThe Secretary could skip a review.\n\n${silent}`,
    "a one-sentence paragraph is kept; the caller's warning records it",
  );
});

void test("verification strips unverified quotes but keeps the claim", () => {
  const input = brief({
    facts: [
      {
        label: "Authorized funding",
        value: "$1.2B",
        quote: { text: "appropriated $1,200,000,000 for fiscal year 2027" },
      },
    ],
    changes: [
      {
        kind: "waives",
        title: "Environmental review can be skipped",
        before: "Covered projects must complete a review.",
        after: "The Secretary would be able to waive that review.",
        quote: {
          text: "The Secretary shall have unlimited authority to ignore all federal law",
          locator: "Sec. 4(a)",
        },
      },
    ],
  });

  const {
    brief: cleaned,
    verified,
    dropped,
  } = locateBriefQuotes(input, flat.sections);
  assert.equal(verified, 1);
  assert.equal(dropped.length, 1);
  assert.ok(cleaned.facts[0]?.quote, "grounded quote is kept");
  assert.equal(cleaned.changes[0]?.quote, undefined, "invented quote is gone");
  assert.equal(
    cleaned.changes[0]?.title,
    "Environmental review can be skipped",
    "the surrounding claim survives",
  );
});

void test("framing lint flags loaded language in the model's own voice", () => {
  assert.deepEqual(findLoadedLanguage(brief()), []);

  const loaded = findLoadedLanguage(
    brief({
      hook: "This common sense bill guts a burdensome review requirement.",
      unknowns: ["Whether this radical shift survives review."],
    }),
  );
  assert.deepEqual(loaded.sort(), [
    "burdensome",
    "common sense",
    "guts",
    "radical",
  ]);
});

void test("framing lint exempts verbatim quotes from the source", () => {
  // A sponsor calling their own bill "common sense" is reportable; repeating it
  // inside a quote must not trip the lint.
  const withLoadedQuote = brief({
    changes: [
      {
        kind: "waives",
        title: "Environmental review can be skipped",
        before: "Covered projects must complete a review.",
        after: "The Secretary would be able to waive that review.",
        quote: {
          text: "this common sense reform cuts red tape for job-killing delays",
        },
      },
    ],
  });
  assert.deepEqual(findLoadedLanguage(withLoadedQuote), []);
});

void test("plain-language lint flags unexplained policy jargon", () => {
  const jargonBrief = brief({
    facts: [],
    changes: [
      {
        kind: "funds",
        title: "Road funding changes",
        before:
          "Cities currently compete through discretionary federal grants.",
        after:
          "States would receive a longer funding horizon under the proposal.",
      },
    ],
  });

  assert.deepEqual(findUnexplainedJargon(jargonBrief), [
    "funding horizon",
    "discretionary grant",
  ]);
});

void test("plain-language lint allows an essential term defined up front", () => {
  const definedBrief = brief({
    changes: [
      {
        kind: "funds",
        title: "Congress sets a spending limit",
        before: "Congress currently approves the program for a shorter period.",
        after: "The bill would create a ten-year authorization.",
      },
    ],
    terms: [
      {
        term: "Authorization",
        plain:
          "Congress allows a program to spend up to a limit but does not provide the money yet.",
      },
    ],
  });

  assert.deepEqual(findUnexplainedJargon(definedBrief), []);
});

void test("official words are caught, with the group names included", () => {
  const official = brief({
    affected: [
      {
        group: "Wildfire claimants",
        direction: "unclear",
        takeaway: "They could settle without litigation.",
        effect: "The proposal would offer a faster payment process.",
      },
    ],
  });

  const found = findUnexplainedJargon(official);
  assert.ok(found.includes("claimant"));
  assert.ok(found.includes("litigation"));

  const defined = findUnexplainedJargon({
    ...official,
    terms: [
      { term: "Claimant", plain: "Someone who asks to be paid for a loss." },
      { term: "Litigation", plain: "Taking a dispute to court." },
    ],
  });
  assert.ok(!defined.includes("claimant"));
  assert.ok(!defined.includes("litigation"));
});

void test("legal status comes from the scraped lifecycle record", () => {
  assert.equal(deriveLegalStatus("Became Public Law No: 118-42"), "enacted");
  assert.equal(deriveLegalStatus("Signed by President"), "enacted");
  assert.equal(deriveLegalStatus("Introduced"), "proposed");
  assert.equal(deriveLegalStatus("Passed House"), "proposed");
  assert.equal(deriveLegalStatus(null), "proposed");
  assert.equal(
    deriveLegalStatus(
      "Passed/agreed to in Senate",
      [{ text: "Passed/agreed to in Senate", actionCode: "17000" }],
      "S.J.Res. 21",
    ),
    "proposed",
  );
  assert.equal(
    deriveLegalStatus(
      "Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.",
      [
        {
          text: "Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.",
        },
        {
          text: "Agreed to in Senate: Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.",
          actionCode: "17000",
        },
      ],
      "S.Res. 1011",
    ),
    "adopted",
  );
});

/* ---------- transport shapes that must not cost a brief ---------- */

test("a quote sent as a bare string is accepted and wrapped", () => {
  // 68 failures came from this shape. The text is what gets verified against
  // the source, so the missing envelope costs nothing.
  const parsed = GeneratedBriefQuoteSchema.parse(
    "A State shall not establish lifetime or annual limits",
  );
  assert.deepEqual(parsed, {
    text: "A State shall not establish lifetime or annual limits",
  });
});

test("a quote's cited section is kept as the search hint and its locator discarded", () => {
  const parsed = GeneratedBriefQuoteSchema.parse({
    text: "shall waive the requirement described in paragraph (1)",
    section: "sec-3",
    locator: "SEC. 3(a)(2)",
  });
  assert.deepEqual(parsed, {
    text: "shall waive the requirement described in paragraph (1)",
    sectionKey: "sec-3",
  });
});

test("a null locator survives the union", () => {
  const parsed = GeneratedBriefQuoteSchema.parse({
    text: "an email to each enrolled student at least once each academic year",
    locator: null,
  });
  assert.equal(
    (parsed as { text: string }).text,
    "an email to each enrolled student at least once each academic year",
  );
});

test("a change with an invented kind is dropped, the valid ones survive", () => {
  // H.Res. 1174's shape: "clarifies" for one change lost the other three.
  const cleaned = dropUnrecognisedChangeKinds(
    {
      changes: [
        { kind: "creates", title: "one" },
        { kind: "clarifies", title: "invented" },
        { kind: "restricts", title: "three" },
      ],
    },
    "H.Res. 1174",
  ) as { changes: { kind: string }[] };

  assert.deepEqual(
    cleaned.changes.map((c) => c.kind),
    ["creates", "restricts"],
  );
});

test("a brief with only valid kinds is returned untouched", () => {
  const input = { changes: [{ kind: "funds", title: "one" }] };
  assert.equal(dropUnrecognisedChangeKinds(input, "S. 1"), input);
});

test("dropping every change leaves an empty list for the schema to reject", () => {
  // Deliberately not an error here: BillBriefSchema's min(1) is what refuses a
  // brief with nothing in "What would change".
  const cleaned = dropUnrecognisedChangeKinds(
    { changes: [{ kind: "clarifies", title: "only" }] },
    "S. 2",
  ) as { changes: unknown[] };
  assert.equal(cleaned.changes.length, 0);
});

test("a payload without a changes array is passed through", () => {
  const input = { hook: "no changes key" };
  assert.equal(dropUnrecognisedChangeKinds(input, "S. 3"), input);
});

test("an over-long list is trimmed rather than costing the brief", () => {
  // S. 4238 returned four unknowns against a maximum of three.
  const cleaned = truncateOverlongLists(
    { unknowns: ["one", "two", "three", "four"] },
    "S. 4238",
  ) as { unknowns: string[] };
  assert.deepEqual(cleaned.unknowns, ["one", "two", "three"]);
});

test("lists within their caps are returned untouched", () => {
  const input = { unknowns: ["one"], facts: [1, 2, 3, 4] };
  assert.equal(truncateOverlongLists(input, "S. 1"), input);
});

test("trimming keeps the earliest items, which the model ranks first", () => {
  const cleaned = truncateOverlongLists(
    { terms: ["a", "b", "c", "d", "e", "f", "g"] },
    "S. 2",
  ) as { terms: string[] };
  assert.deepEqual(cleaned.terms, ["a", "b", "c", "d", "e"]);
});

test("trimming and kind-dropping compose in the order the pipeline applies them", () => {
  // Invalid kinds go first, so a valid change is never dropped in favour of an
  // invalid one when the list is then capped at five.
  const changes = [
    { kind: "clarifies", title: "invalid" },
    { kind: "creates", title: "1" },
    { kind: "creates", title: "2" },
    { kind: "creates", title: "3" },
    { kind: "creates", title: "4" },
    { kind: "creates", title: "5" },
  ];
  const cleaned = truncateOverlongLists(
    dropUnrecognisedChangeKinds({ changes }, "S. 3"),
    "S. 3",
  ) as { changes: { title: string }[] };
  assert.deepEqual(
    cleaned.changes.map((c) => c.title),
    ["1", "2", "3", "4", "5"],
  );
});

test("an uncited context point is dropped, cited ones survive", () => {
  // H.R. 8244's shape: citations arrived empty and the whole brief was rejected
  // before verifyBriefContext could drop just that point.
  const cleaned = dropUncitedContextPoints(
    {
      whyNotBefore: {
        summary: "s",
        points: [
          { text: "uncited", citations: [] },
          { text: "cited", citations: [{ url: "https://example.com" }] },
        ],
      },
    },
    "H.R. 8244",
  ) as { whyNotBefore: { points: { text: string }[] } };

  assert.deepEqual(
    cleaned.whyNotBefore.points.map((p) => p.text),
    ["cited"],
  );
});

test("whyNotBefore is removed entirely when every point is uncited", () => {
  const cleaned = dropUncitedContextPoints(
    { hook: "h", whyNotBefore: { summary: "s", points: [{ citations: [] }] } },
    "S. 1",
  ) as Record<string, unknown>;
  assert.equal("whyNotBefore" in cleaned, false);
  assert.equal(cleaned.hook, "h");
});

test("a fully cited context section is returned untouched", () => {
  const input = {
    whyNotBefore: {
      summary: "s",
      points: [{ citations: [{ url: "https://example.com" }] }],
    },
  };
  assert.equal(dropUncitedContextPoints(input, "S. 2"), input);
});

test("a brief with no whyNotBefore is passed through", () => {
  const input = { hook: "h" };
  assert.equal(dropUncitedContextPoints(input, "S. 3"), input);
});

test("an unrecognised direction becomes unclear rather than losing the brief", () => {
  // H.R. 1352 returned "clear" — an "unclear" with the negation dropped.
  const cleaned = coerceAffectedDirections(
    {
      affected: [
        { group: "a", direction: "gains" },
        { group: "b", direction: "clear" },
      ],
    },
    "H.R. 1352",
  ) as { affected: { group: string; direction: string }[] };

  assert.deepEqual(cleaned.affected, [
    { group: "a", direction: "gains" },
    { group: "b", direction: "unclear" },
  ]);
});

test("valid directions are returned untouched", () => {
  const input = {
    affected: [{ direction: "loses" }, { direction: "mixed" }],
  };
  assert.equal(coerceAffectedDirections(input, "S. 1"), input);
});

test("coercion is honest because unclear is the schema's own escape valve", () => {
  // Unlike an invented `kind`, which is dropped: `unclear` means "the text does
  // not settle it", which is exactly true of a value we could not read.
  const cleaned = coerceAffectedDirections(
    { affected: [{ group: "x", direction: "somewhat positive" }] },
    "S. 2",
  ) as { affected: { direction: string }[] };
  assert.equal(cleaned.affected[0]?.direction, "unclear");
});

/* ---------- the backstop under the targeted normalisers ---------- */

const validBrief = () => ({
  summary:
    "The measure would require agencies to **report programme spending every year**.",
  hook: "This measure would change how a federal programme reports its spending, and it would take effect after a two-year delay that the text does not explain.",
  facts: [],
  changes: [
    {
      kind: "requires",
      title: "Annual reporting on programme spending",
      before:
        "Agencies report spending once every five years under current law.",
      after: "Agencies would report spending **every year** to the Secretary.",
    },
  ],
  affected: [
    {
      group: "Federal agencies",
      takeaway:
        "Agencies would file **an annual report** instead of one every five years.",
      effect:
        "The reporting burden rises, though no new funding is provided to meet it.",
      direction: "loses",
    },
  ],
  unknowns: [
    "Whether the **first report** is due before or after the delay ends.",
  ],
  terms: [],
  reading: [],
});

test("a valid brief parses unchanged", () => {
  const parsed = parseBriefWithSectionRecovery(validBrief(), "S. 1");
  assert.equal(parsed.changes.length, 1);
  assert.equal(parsed.affected[0]?.direction, "loses");
});

test("a malformed citation costs whyNotBefore, not the brief", () => {
  // H.R. 2789's shape: an unparseable citation URL.
  const parsed = parseBriefWithSectionRecovery(
    {
      ...validBrief(),
      whyNotBefore: {
        summary:
          "Earlier attempts stalled over the cost of collecting the data every year.",
        points: [
          {
            text: "A previous version of this requirement was dropped in committee after agencies objected to the annual cost.",
            citations: [
              { title: "A report", publisher: "GAO", url: "not a url" },
            ],
          },
        ],
      },
    },
    "H.R. 2789",
  );
  assert.equal(parsed.whyNotBefore, undefined);
  assert.equal(parsed.changes.length, 1, "the brief itself survives");
});

test("a broken losable array is emptied rather than deleted", () => {
  // `terms` is a required key, so it must come back as [] not vanish.
  const parsed = parseBriefWithSectionRecovery(
    { ...validBrief(), terms: [{ term: "x" }] },
    "S. 2",
  );
  assert.deepEqual(parsed.terms, []);
});

test("a failure in required content still rejects the brief", () => {
  // The backstop must not quietly manufacture a brief with no changes.
  assert.throws(() =>
    parseBriefWithSectionRecovery({ ...validBrief(), changes: [] }, "S. 3"),
  );
});

void test("an absence claim is caught in running prose and in subject-first form", () => {
  const hook =
    "The bill sets no penalties for anyone who trades in violation of the rules.";
  assert.ok(
    findAbsenceClaims(brief({ hook }), hr7008).some((c) => /penalt/.test(c)),
  );
  for (const unknown of [
    "Penalties are not specified in the text.",
    "Penalties are not set out in the bill.",
  ]) {
    assert.ok(
      findAbsenceClaims(brief({ unknowns: [unknown] }), hr7008).some((c) =>
        /penalt/i.test(c),
      ),
      unknown,
    );
  }
  const fact = {
    label: "Penalties",
    value: "None",
    note: "no penalty is specified in the bill",
  };
  const kept = dropContradictedClaims(brief({ facts: [fact] }), hr7008);
  assert.deepEqual(kept.facts, []);
});

void test("the absence check reads common phrasings and does not treat a fee as funding", () => {
  for (const claim of [
    "The bill doesn\u2019t specify any penalties.",
    "Nothing in the bill sets a penalty.",
    "The bill leaves penalties unspecified.",
    "Penalties aren\u2019t spelled out.",
  ]) {
    assert.ok(
      findAbsenceClaims(brief({ unknowns: [claim] }), hr7008).some((phrase) =>
        /penalt/i.test(phrase),
      ),
      claim,
    );
  }
  const tile = { label: "Penalties", value: "None" };
  assert.deepEqual(
    dropContradictedClaims(brief({ facts: [tile] }), hr7008).facts,
    [],
  );
  assert.deepEqual(
    findAbsenceClaims(
      brief({ unknowns: ["The bill does not appropriate any money."] }),
      hr7008,
    ).filter((c) => /appropriate any money/.test(c)),
    [],
  );
});

void test("the quote lookup fills changes without a quote and keeps only spans found in the bill", async () => {
  const { quote: _quote, ...unquoted } = brief().changes[0]!;
  const quoted = {
    ...unquoted,
    title: "Already quoted",
    quote: { text: "There is authorized to be appropriated $1,200,000,000" },
  };
  const input = brief({
    changes: [
      quoted,
      { ...unquoted, title: "Environmental review can be skipped" },
      { ...unquoted, title: "Agencies must report" },
      { ...unquoted, title: "The same waiver, again" },
    ],
  });
  const model = fixtureModel([
    {
      quotes: [
        {
          change: 2,
          quote: {
            text: "The Secretary may waive the requirements of section 102(2)(C)",
            section: "sec-4",
          },
        },
        {
          change: 3,
          quote: { text: "Each agency shall report to Congress every year" },
        },
        {
          change: 4,
          quote: {
            text: "The Secretary may waive the requirements of section 102(2)(C)",
          },
        },
      ],
    },
  ]);

  const { brief: result, added } = await attachChangeQuotes({
    brief: input,
    billNumber: "H.R. 7008",
    sourceBlock: "FULL TEXT",
    mode: "full",
    sections: flat.sections,
    model,
  });

  assert.equal(added, 1);
  assert.deepEqual(
    result.changes[0]?.quote,
    quoted.quote,
    "an existing quote is untouched",
  );
  assert.match(
    result.changes[1]?.quote?.text ?? "",
    /^The Secretary may waive the requirements of section\s+102\(2\)\(C\)$/,
    "the stored quote is the bill's own span",
  );
  assert.equal(
    result.changes[2]?.quote,
    undefined,
    "a span not in the bill is not attached",
  );
  assert.equal(
    result.changes[3]?.quote,
    undefined,
    "a span already used for another change is not repeated",
  );
  const prompt = JSON.stringify(model.doGenerateCalls[0]?.prompt);
  assert.ok(
    !prompt.includes("Already quoted"),
    "a quoted change is not asked about",
  );
});

void test("the quote lookup makes no call when every change is quoted", async () => {
  const input = brief({
    changes: [
      {
        ...brief().changes[0]!,
        quote: {
          text: "There is authorized to be appropriated $1,200,000,000",
        },
      },
    ],
  });
  const model = fixtureModel([]);
  const { added } = await attachChangeQuotes({
    brief: input,
    billNumber: "H.R. 7008",
    sourceBlock: "FULL TEXT",
    mode: "full",
    sections: flat.sections,
    model,
  });
  assert.equal(added, 0);
  assert.equal(model.doGenerateCalls.length, 0);
});

void test("a located quote keeps the brackets its own citation opens and closes", () => {
  const found = locateQuote(
    flat.sections,
    "a) In general.--The Secretary may waive the requirements of section 102(2)(C",
  );
  assert.match(found?.text ?? "", /^\(a\) In general/);
  assert.match(found?.text ?? "", /102\(2\)\(C\)$/);
});

void test("an adopted measure written as a proposal is sent back for present tense", () => {
  const brief = {
    summary: "Senators would be barred from sexual relationships with staff.",
    hook: "Senate rules bar these relationships.",
    changes: [],
    affected: [],
  } as unknown as Parameters<typeof findConditionalTense>[0];
  assert.deepEqual(findConditionalTense(brief, "proposed"), []);
  assert.equal(findConditionalTense(brief, "adopted").length, 1);
  assert.match(
    findConditionalTense(brief, "adopted")[0] ?? "",
    /^summary says "would"/,
  );
});
