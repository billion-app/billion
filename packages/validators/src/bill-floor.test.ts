import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

import type { BillAction, ChamberDecision } from "./bill-floor";
import {
  billExplanation,
  billTextOrigin,
  billTextProvenance,
  classifyChamberDecision,
  pendingPlainLines,
  pendingPlainText,
  recordCitation,
} from "./bill-floor";

type Row = [
  text: string,
  chamber: ChamberDecision["chamber"],
  result: ChamberDecision["result"],
  method: ChamberDecision["method"],
  tally: ChamberDecision["tally"],
  suspension: boolean,
];

const FIXTURE_DECISIONS: Row[] = [
  [
    "Passed Senate without amendment by Unanimous Consent.",
    "Senate",
    "passed",
    "unanimous-consent",
    null,
    false,
  ],
  [
    "Passed Senate with an amendment by Voice Vote.",
    "Senate",
    "passed",
    "voice-vote",
    null,
    false,
  ],
  [
    "Passed Senate with an amendment by Unanimous Consent.",
    "Senate",
    "passed",
    "unanimous-consent",
    null,
    false,
  ],
  [
    "Senate agreed to the House amendments to Senate amendments 1 and 3 to H.R. 2290 by Voice Vote.",
    "Senate",
    "passed",
    "voice-vote",
    null,
    false,
  ],
  [
    "Passed Senate without amendment by Voice Vote.",
    "Senate",
    "passed",
    "voice-vote",
    null,
    false,
  ],
  [
    "Introduced in the Senate, read twice, considered, read the third time, and passed without amendment by Unanimous Consent.",
    "Senate",
    "passed",
    "unanimous-consent",
    null,
    false,
  ],
  [
    "Senate agreed, under the order of 12/20/2026, having achieved 60 votes in the affirmative, to the House amendment to S. 1353 by Yea-Nay Vote. 73 - 25 . Record Vote Number: 339",
    "Senate",
    "passed",
    "recorded-vote",
    { yeas: 73, nays: 25, roll: 339 },
    false,
  ],
  [
    "Senate agreed to the House amendments to S. 4668 by Yea-Nay Vote. 71 - 27. Record Vote Number: 333",
    "Senate",
    "passed",
    "recorded-vote",
    { yeas: 71, nays: 27, roll: 333 },
    false,
  ],
  [
    "Resolution agreed to in Senate with an amendment and an amended preamble by Unanimous Consent.",
    "Senate",
    "passed",
    "unanimous-consent",
    null,
    false,
  ],
  [
    "Resolution agreed to in Senate without amendment and with a preamble by Unanimous Consent.",
    "Senate",
    "passed",
    "unanimous-consent",
    null,
    false,
  ],
  [
    "Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.",
    "Senate",
    "passed",
    "unanimous-consent",
    null,
    false,
  ],
  [
    "Submitted in the Senate, considered, and agreed to without amendment and with a preamble by Unanimous Consent.",
    "Senate",
    "passed",
    "unanimous-consent",
    null,
    false,
  ],
  [
    "On passage Passed without objection.",
    "House",
    "passed",
    "without-objection",
    null,
    false,
  ],
  [
    "On motion that the House suspend the rules and agree to the Senate amendment Agreed to by the Yeas and Nays: (2/3 required): 372 - 51 (Roll no. 378).",
    "House",
    "passed",
    "recorded-vote",
    { yeas: 372, nays: 51, roll: 378 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill, as amended Agreed to by the Yeas and Nays: (2/3 required): 413 - 10 (Roll no. 377).",
    "House",
    "passed",
    "recorded-vote",
    { yeas: 413, nays: 10, roll: 377 },
    true,
  ],
  [
    "On motion to suspend the rules and agree to the resolution Agreed to by the Yeas and Nays: (2/3 required): 408 - 15 (Roll no. 376).",
    "House",
    "passed",
    "recorded-vote",
    { yeas: 408, nays: 15, roll: 376 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill Agreed to by the Yeas and Nays: (2/3 required): 423 - 0 (Roll no. 375).",
    "House",
    "passed",
    "recorded-vote",
    { yeas: 423, nays: 0, roll: 375 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill Failed by the Yeas and Nays: (2/3 required): 217 - 206 (Roll no. 374).",
    "House",
    "failed",
    "recorded-vote",
    { yeas: 217, nays: 206, roll: 374 },
    true,
  ],
  [
    "On motion that the House suspend the rules and agree to the Senate amendment Failed by the Yeas and Nays: (2/3 required): 216 - 208 (Roll no. 373).",
    "House",
    "failed",
    "recorded-vote",
    { yeas: 216, nays: 208, roll: 373 },
    true,
  ],
  [
    "On motion to suspend the rules and pass Failed by the Yeas and Nays: (2/3 required): 250 - 173 (Roll no. 372).",
    "House",
    "failed",
    "recorded-vote",
    { yeas: 250, nays: 173, roll: 372 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill, as amended Failed by the Yeas and Nays: (2/3 required): 117 - 301 (Roll no. 371).",
    "House",
    "failed",
    "recorded-vote",
    { yeas: 117, nays: 301, roll: 371 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill Failed by the Yeas and Nays: (2/3 required): 204 - 213 (Roll no. 370).",
    "House",
    "failed",
    "recorded-vote",
    { yeas: 204, nays: 213, roll: 370 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill, as amended Agreed to by the Yeas and Nays: (2/3 required): 376 - 44 (Roll no. 369).",
    "House",
    "passed",
    "recorded-vote",
    { yeas: 376, nays: 44, roll: 369 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill, as amended Agreed to by the Yeas and Nays: (2/3 required): 416 - 4 (Roll no. 368).",
    "House",
    "passed",
    "recorded-vote",
    { yeas: 416, nays: 4, roll: 368 },
    true,
  ],
  [
    "On motion that the House suspend the rules and agree to the Senate amendment Agreed to by the Yeas and Nays: (2/3 required): 413 - 9 (Roll no. 367).",
    "House",
    "passed",
    "recorded-vote",
    { yeas: 413, nays: 9, roll: 367 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill Failed by the Yeas and Nays: (2/3 required): 205 - 216 (Roll no. 366).",
    "House",
    "failed",
    "recorded-vote",
    { yeas: 205, nays: 216, roll: 366 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill, as amended Agreed to by the Yeas and Nays: (2/3 required): 333 - 88 (Roll no. 365).",
    "House",
    "passed",
    "recorded-vote",
    { yeas: 333, nays: 88, roll: 365 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill Agreed to by voice vote.",
    "House",
    "passed",
    "voice-vote",
    null,
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill, as amended Agreed to by voice vote.",
    "House",
    "passed",
    "voice-vote",
    null,
    true,
  ],
  [
    "On motion that the House suspend the rules and agree to the Senate amendment Agreed to by voice vote.",
    "House",
    "passed",
    "voice-vote",
    null,
    true,
  ],
  [
    "On motion to suspend the rules and agree to the resolution Agreed to by voice vote.",
    "House",
    "passed",
    "voice-vote",
    null,
    true,
  ],
  [
    "On motion that the House suspend the rules and agree to the Senate amendments Failed by the Yeas and Nays: (2/3 required): 182 - 150 (Roll no. 383).",
    "House",
    "failed",
    "recorded-vote",
    { yeas: 182, nays: 150, roll: 383 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill Agreed to by the Yeas and Nays: (2/3 required): 331 - 0 (Roll no. 382).",
    "House",
    "passed",
    "recorded-vote",
    { yeas: 331, nays: 0, roll: 382 },
    true,
  ],
  [
    "On motion to suspend the rules and pass the bill Failed by the Yeas and Nays: (2/3 required): 159 - 173 (Roll no. 381).",
    "House",
    "failed",
    "recorded-vote",
    { yeas: 159, nays: 173, roll: 381 },
    true,
  ],
  [
    "On motion to suspend the rules and agree to the resolution, as amended Agreed to by voice vote.",
    "House",
    "passed",
    "voice-vote",
    null,
    true,
  ],
];

const FIXTURES = new URL(
  "../../../apps/scraper/src/floor/__fixtures__/",
  import.meta.url,
);

function fixtureLines(): string[] {
  const lines = new Set<string>();
  const read = (name: string) => readFileSync(new URL(name, FIXTURES), "utf8");
  const clean = (raw: string) =>
    raw
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .trim();
  for (const m of read("senate-floor-2026-12-19.xml").matchAll(
    /<document_status_text>([\s\S]*?)<\/document_status_text>/g,
  )) {
    lines.add(clean(m[1] ?? ""));
  }
  for (const name of [
    "house-floor-2026-12-16.xml",
    "house-floor-2026-12-21.xml",
  ]) {
    for (const m of read(name).matchAll(
      /<action_description>([\s\S]*?)<\/action_description>/g,
    )) {
      lines.add(clean(m[1] ?? ""));
    }
  }
  return [...lines];
}

void describe("classifyChamberDecision", () => {
  for (const [
    text,
    chamber,
    result,
    method,
    tally,
    suspension,
  ] of FIXTURE_DECISIONS) {
    void test(text, () => {
      assert.deepEqual(classifyChamberDecision(text), {
        chamber,
        result,
        method,
        tally,
        suspension,
      });
    });
  }

  void test("the fixtures decide exactly the listed lines and no others", () => {
    const decided = fixtureLines().filter(
      (line) => classifyChamberDecision(line) !== null,
    );
    assert.deepEqual(
      decided.sort(),
      FIXTURE_DECISIONS.map(([text]) => text).sort(),
    );
  });

  const congressGov: Row[] = [
    [
      "Agreed to in Senate: Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.",
      "Senate",
      "passed",
      "unanimous-consent",
      null,
      false,
    ],
    [
      "Passed/agreed to in House: On motion to suspend the rules and pass the bill, as amended Agreed to by the Yeas and Nays: (2/3 required): 413 - 10 (Roll no. 377).",
      "House",
      "passed",
      "recorded-vote",
      { yeas: 413, nays: 10, roll: 377 },
      true,
    ],
    [
      "Passed Senate without amendment by Unanimous Consent.",
      "Senate",
      "passed",
      "unanimous-consent",
      null,
      false,
    ],
    [
      "Passed Senate with an amendment by Yea-Nay Vote. 71 - 27. Record Vote Number: S333.",
      "Senate",
      "passed",
      "recorded-vote",
      { yeas: 71, nays: 27, roll: 333 },
      false,
    ],
    [
      "On passage Passed by the Yeas and Nays: 217 - 211 (Roll no. 400).",
      "House",
      "passed",
      "recorded-vote",
      { yeas: 217, nays: 211, roll: 400 },
      false,
    ],
    [
      "On agreeing to the resolution Agreed to by voice vote.",
      "House",
      "passed",
      "voice-vote",
      null,
      false,
    ],
    [
      "Failed of passage in Senate by Yea-Nay Vote. 48 - 50. Record Vote Number: 12.",
      "Senate",
      "failed",
      "recorded-vote",
      { yeas: 48, nays: 50, roll: 12 },
      false,
    ],
  ];
  for (const [
    text,
    chamber,
    result,
    method,
    tally,
    suspension,
  ] of congressGov) {
    void test(`Congress.gov: ${text}`, () => {
      assert.deepEqual(classifyChamberDecision(text), {
        chamber,
        result,
        method,
        tally,
        suspension,
      });
    });
  }

  void test("a hint for the other chamber rejects the line", () => {
    assert.equal(
      classifyChamberDecision("On passage Passed without objection.", "Senate"),
      null,
    );
    assert.equal(
      classifyChamberDecision("On passage Passed without objection.", "House")
        ?.method,
      "without-objection",
    );
  });

  const notDecisions = [
    "Motion to reconsider laid on the table Agreed to without objection.",
    "Motion by Senator Thune to reconsider the vote (Record Vote No. 195) by which cloture was not invoked on the motion to proceed to the measure agreed to in Senate by Voice Vote.",
    "Cloture on the motion to concur in the House amendments to S. 4668 invoked in Senate by Yea-Nay Vote. 71 - 27. Record Vote Number: 332",
    "Upon reconsideration, cloture on the motion to proceed to the measure not invoked in Senate by Yea-Nay Vote. 56 - 42.",
    "Motion to proceed to consideration of measure agreed to in Senate by Voice Vote.",
    "Amendment SA 7125 agreed to in Senate by Voice Vote.",
    "Senate Committee on the Judiciary discharged by Unanimous Consent.",
    "Submitted in the Senate. Referred to the Committee on Rules and Administration.",
    "Considered by Senate.",
    "Confirmed by the Senate by Yea-Nay Vote. 50 - 47. Record Vote Number: 331",
    "Nomination disapproved by the Senate by Yea-Nay Vote. 44 - 54.",
    "Message on Senate action sent to the House.",
    "Placed on Senate Legislative Calendar under General Orders.",
    "On motion to adjourn Agreed to by voice vote.",
    "The title of the measure was amended. Agreed to without objection.",
    "Mr. Westerman moved to suspend the rules and pass the bill. S. 2933",
    "The House received a message from the Senate. The Senate passed S. 5985.",
    "",
  ];
  for (const text of notDecisions) {
    void test(`not a decision: ${text || "(empty)"}`, () => {
      assert.equal(classifyChamberDecision(text), null);
    });
  }
});

void describe("billTextOrigin and billTextProvenance", () => {
  void test("each version code maps to its origin", () => {
    assert.equal(billTextOrigin("crec"), "congressional-record");
    assert.equal(billTextOrigin("draft"), "draft");
    assert.equal(billTextOrigin("stored"), "state");
    assert.equal(billTextOrigin("enr"), "official");
  });

  void test("provenance carries the origin with the version's label, url and date", () => {
    assert.deepEqual(
      billTextProvenance({
        code: "crec",
        label: "Congressional Record, December 19, 2026, page S6823",
        url: "https://www.govinfo.gov/example",
        versionDate: "2026-12-19",
      }),
      {
        origin: "congressional-record",
        label: "Congressional Record, December 19, 2026, page S6823",
        url: "https://www.govinfo.gov/example",
        date: "2026-12-19",
      },
    );
  });
});

void describe("billExplanation", () => {
  const floorAction: BillAction = {
    date: "2026-12-19",
    text: "Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.",
    source: "floor-log",
  };
  const introduced: BillAction = {
    date: "2026-12-10",
    text: "Introduced in the Senate",
  };
  const base = {
    hasBrief: false,
    hasArticle: false,
    description: "A plain description.",
    actions: [introduced],
    text: null,
  };

  void test("a bill with a brief or article is ready, even when floor-touched", () => {
    assert.deepEqual(
      billExplanation({ ...base, hasBrief: true, actions: [floorAction] }),
      { state: "ready" },
    );
    assert.deepEqual(billExplanation({ ...base, hasArticle: true }), {
      state: "ready",
    });
  });

  void test("a legacy described bill with no floor-log action is ready", () => {
    assert.deepEqual(billExplanation(base), { state: "ready" });
  });

  void test("a floor-touched bill without a brief awaits its text", () => {
    assert.deepEqual(
      billExplanation({ ...base, actions: [introduced, floorAction] }),
      {
        state: "pending",
        awaiting: "text",
        passage: {
          chamber: "Senate",
          result: "passed",
          method: "unanimous-consent",
          tally: null,
          suspension: false,
          date: "2026-12-19",
          reportedBy: "floor-log",
        },
      },
    );
  });

  void test("a floor-touched bill whose text is stored awaits its explanation", () => {
    const result = billExplanation({
      ...base,
      actions: [floorAction],
      text: "Resolved, That the Senate...",
    });
    assert.equal(result.state === "pending" && result.awaiting, "explanation");
  });

  void test("an undescribed bill is pending, and credits Congress.gov for its own passage", () => {
    const result = billExplanation({
      ...base,
      description: null,
      actions: [
        introduced,
        {
          date: "2026-12-20",
          text: "Passed Senate without amendment by Unanimous Consent.",
        },
      ],
    });
    assert.equal(result.state, "pending");
    assert.equal(result.passage?.reportedBy, "congress.gov");
  });

  void test("an undescribed bill with no passage has no passage fact", () => {
    const result = billExplanation({
      ...base,
      description: "  ",
      actions: [introduced],
    });
    assert.deepEqual(result, {
      state: "pending",
      passage: null,
      awaiting: "text",
    });
  });

  void test("the newest decision is the passage", () => {
    const result = billExplanation({
      ...base,
      description: null,
      actions: [
        {
          date: "2026-12-16",
          text: "On motion to suspend the rules and pass the bill Failed by the Yeas and Nays: (2/3 required): 217 - 206 (Roll no. 374).",
        },
        {
          date: "2026-12-18",
          text: "On motion to suspend the rules and pass the bill Agreed to by voice vote.",
        },
      ],
    });
    assert.equal(
      result.state === "pending" && result.passage?.result,
      "passed",
    );
  });
});

void describe("pendingPlainText", () => {
  const pending = (
    actions: BillAction[],
    text: string | null = null,
  ): Extract<ReturnType<typeof billExplanation>, { state: "pending" }> => {
    const result = billExplanation({
      hasBrief: false,
      hasArticle: false,
      description: null,
      actions,
      text,
    });
    assert.equal(result.state, "pending");
    return result;
  };

  void test("tells the floor facts in plain sentences with the link", () => {
    const copy = pendingPlainText(
      pending([
        {
          date: "2026-12-19",
          text: "Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.",
          source: "floor-log",
        },
      ]),
      "https://www.congress.gov/bill/119th-congress/senate-resolution/1011",
      "S.Res. 1011",
    );
    assert.equal(
      copy,
      [
        "The Senate agreed to this on Saturday, December 19. It was approved by unanimous consent. That means no one objected, so there was no recorded vote. This comes from the Senate floor log. The text is not published yet. Billion is writing a plain-language explanation. It will appear here once the text is printed.",
        "Official record: https://www.congress.gov/bill/119th-congress/senate-resolution/1011",
      ].join("\n\n"),
    );
  });

  void test("splits floor facts from what Billion is still doing", () => {
    const { facts, waiting } = pendingPlainLines(pending([]), "H.R. 5");
    assert.deepEqual(facts, ["H.R. 5 is new, and we have no details yet."]);
    assert.deepEqual(waiting, [
      "The text is not published yet.",
      "Billion is writing a plain-language explanation.",
      "It will appear here once the text is printed.",
    ]);
  });

  void test("states a recorded vote and a suspension in plain words", () => {
    const copy = pendingPlainText(
      pending(
        [
          {
            date: "2026-12-16",
            text: "On motion to suspend the rules and pass the bill, as amended Agreed to by the Yeas and Nays: (2/3 required): 413 - 10 (Roll no. 377).",
            source: "floor-log",
          },
        ],
        "text",
      ),
      null,
      "H.R. 1",
    );
    assert.match(copy, /^The House passed this on Wednesday, December 16\./);
    assert.match(copy, /The vote was 413 yes to 10 no\./);
    assert.match(copy, /needs two thirds/);
    assert.match(copy, /The text is out\./);
    assert.doesNotMatch(copy, /Official record/);
  });

  void test("keeps every sentence short and never says an AI wrote it", () => {
    const copy = pendingPlainText(
      pending([
        {
          date: "2026-12-19",
          text: "Passed Senate with an amendment by Yea-Nay Vote. 71 - 27. Record Vote Number: 333",
        },
      ]),
      "https://example.gov/x",
      "S. 4668",
    );
    for (const sentence of copy.split(/(?<=\.)\s+/)) {
      assert.ok(sentence.split(/\s+/).length <= 20, sentence);
    }
    assert.doesNotMatch(copy, /\b(?:AI|artificial|model|generated|robot)\b/i);
    assert.match(copy, /This comes from Congress\.gov\./);
  });

  void test("with no passage fact it states only that Billion has the measure", () => {
    const copy = pendingPlainText(pending([]), null, "H.R. 5");
    assert.match(copy, /^H\.R\. 5 is new, and we have no details yet\./);
  });
});

void test("a Record label gives its date and page without repeating the name", () => {
  assert.equal(
    recordCitation("Congressional Record, December 19, 2026, page S6823"),
    "December 19, 2026, page S6823",
  );
  assert.equal(recordCitation("Congressional Record"), "");
  assert.equal(recordCitation("Introduced in Senate"), "Introduced in Senate");
});
