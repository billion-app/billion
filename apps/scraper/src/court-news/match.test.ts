import assert from "node:assert/strict";
import test from "node:test";

import type { CourtNewsLeadParty } from "@acme/db/schema";

import type { CaseCandidate } from "../court-scout/candidates.js";
import {
  canMatchACaption,
  captionSides,
  comparableName,
  declineKey,
  FeedCaseIndex,
  matchCaption,
} from "./match.js";

const party = (
  side: CourtNewsLeadParty["side"],
  name: string,
  captionNames: string[],
  federal = false,
): CourtNewsLeadParty => ({ side, name, captionNames, federal });

// Captions as the court feeds carried them on Dec 22, 2026.
const CAPTIONS = {
  californiaOz: "State of California v. Oz et al",
  californiaKennedy: "State of California et al v. Kennedy et al",
  californiaEducation:
    "State of California v. U.S. Department of Education et al",
  chiquita:
    "The People of the State of California et al v. Chiquita Canyon, LLC et al",
  prisoner: "Ridgeway v. State of California et al",
  draftKings: "Zhicheng Zhen et al v. DraftKings, Inc.",
  plannedParenthood:
    "PLANNED PARENTHOOD FEDERATION OF AMERICA, INC. v. U.S. DEPARTMENT OF HEALTH AND HUMAN SERVICES et al",
  plannedParenthoodSued:
    "Mitchell, Jr. v. Planned Parenthood of Greater New York, Inc. et al",
  harvardDhs:
    "President and Fellows of Harvard College v. United States Department of Homeland Security et al",
  harvardUnion:
    "President and Fellows of Harvard College v. Harvard Graduate Students Union - United Autoworkers, Local 5118",
  harvardSued: "Pellegrini v. President and Fellows of Harvard College",
  trucking: "Colt & Joe Trucking v. United States Department of Labor, et al",
} as const;

// "California sues CMS over $2.26B Medicaid funding freeze"
const californiaVsCms = [
  party("challenger", "California", ["State of California"]),
  party(
    "defendant",
    "CMS",
    [
      "Centers for Medicare & Medicaid Services",
      "Department of Health and Human Services",
    ],
    true,
  ),
];
// "California sues DraftKings, alleging it is operating an illegal sports gambling platform"
const californiaVsDraftKings = [
  party("challenger", "California", ["State of California"]),
  party("defendant", "DraftKings", ["DraftKings, Inc."]),
];
const plannedParenthoodVsHhs = [
  party("challenger", "Planned Parenthood", [
    "Planned Parenthood Federation of America",
  ]),
  party("defendant", "HHS", ["Department of Health and Human Services"], true),
];
const harvardVsDhs = [
  party("challenger", "Harvard", ["President and Fellows of Harvard College"]),
  party("defendant", "DHS", ["Department of Homeland Security"], true),
];

void test("a caption with a named party from each side of the story on opposite sides is the surest match", () => {
  assert.deepEqual(
    matchCaption(plannedParenthoodVsHhs, CAPTIONS.plannedParenthood),
    { strength: "both-sides" },
  );
  assert.deepEqual(matchCaption(harvardVsDhs, CAPTIONS.harvardDhs), {
    strength: "both-sides",
  });
  // The model knew who runs the agency, and the caption names him.
  assert.deepEqual(
    matchCaption(
      [californiaVsCms[0]!, { ...californiaVsCms[1]!, captionNames: ["Oz"] }],
      CAPTIONS.californiaOz,
    ),
    { strength: "both-sides" },
  );
  // A headline that has the sides backwards still finds the case.
  assert.deepEqual(
    matchCaption(
      [
        party("challenger", "DHS", ["Department of Homeland Security"], true),
        party("defendant", "Harvard", [
          "President and Fellows of Harvard College",
        ]),
      ],
      CAPTIONS.harvardDhs,
    ),
    { strength: "both-sides" },
  );
});

void test("a suit against the federal government matches on the challenger alone, since the caption may name any official", () => {
  // Oz runs CMS, and the prefilter knows him as a federal officer.
  assert.deepEqual(matchCaption(californiaVsCms, CAPTIONS.californiaOz), {
    strength: "one-side",
    side: "challenger",
    otherSideLooksFederal: true,
  });
  assert.deepEqual(
    matchCaption(californiaVsCms, CAPTIONS.californiaEducation),
    { strength: "one-side", side: "challenger", otherSideLooksFederal: true },
  );
});

void test("a party on the wrong side, or one shared name in a private dispute, is not a match", () => {
  // California is the one being sued here.
  assert.equal(matchCaption(californiaVsCms, CAPTIONS.prisoner), null);
  // Somebody else is suing DraftKings.
  assert.equal(matchCaption(californiaVsDraftKings, CAPTIONS.draftKings), null);
  // California against a company, when the story's company is another one.
  assert.equal(matchCaption(californiaVsDraftKings, CAPTIONS.chiquita), null);
  // Planned Parenthood and Harvard are the ones being sued.
  assert.equal(
    matchCaption(plannedParenthoodVsHhs, CAPTIONS.plannedParenthoodSued),
    null,
  );
  assert.equal(matchCaption(harvardVsDhs, CAPTIONS.harvardSued), null);
  assert.equal(matchCaption(harvardVsDhs, "In re: Harvard College"), null);
});

void test("words every caption shares never make a match on their own", () => {
  const statesVsTrump = [
    party("challenger", "States", ["United States"]),
    party(
      "defendant",
      "Trump administration",
      ["Trump", "United States"],
      true,
    ),
  ];
  assert.equal(matchCaption(statesVsTrump, CAPTIONS.trucking), null);
  assert.equal(
    matchCaption(statesVsTrump, "STATE OF OHIO et al v. TRUMP et al"),
    null,
  );
});

// Pairs the Dec 22, 2026 run offered a model before the rules were tightened.
void test("a short name must be a whole side of the caption, not a word inside a longer name", () => {
  for (const caption of [
    "California Coalition for Women Prisoners et al v. United States of America Federal Bureau of Prisons et al",
    "Sheet Metal Workers Pension Plan of Northern California et al v. J. H. Simpson Company, Inc.",
    "Doe v. Regents of the University of California et al",
  ])
    assert.equal(matchCaption(californiaVsCms, caption), null, caption);

  // "Upstate New York governments sue Trump over renaming Lake Ontario"
  const newYorkVsTrump = [
    party("challenger", "Upstate New York governments", ["State of New York"]),
    party("defendant", "Trump", ["Trump", "United States"], true),
  ];
  assert.equal(
    matchCaption(
      newYorkVsTrump,
      "The New York Times Company et al v. U.S. Immigration and Customs Enforcement",
    ),
    null,
  );
  assert.deepEqual(
    matchCaption(
      newYorkVsTrump,
      "State of New York et al v. US Department of Homeland Security et al",
    ),
    { strength: "one-side", side: "challenger", otherSideLooksFederal: true },
  );

  // "USCIS Benefits Hold Appeal: 20 States Urge First Circuit to Affirm"
  assert.equal(
    matchCaption(
      [
        party("challenger", "20 States", []),
        party("defendant", "USCIS", ["Department of Homeland Security"], true),
      ],
      "United States of America v. 20,855.90 Acres of Land et al",
    ),
    null,
  );
});

void test("a federal official's name alone never makes a match", () => {
  // "Federal Judge Orders Pentagon to Restore Civilian Union Contracts
  // Terminated by Pete Hegseth": the unions that sued are not named.
  const pentagonAndHegseth = [
    party("challenger", "Pentagon", ["Department of Defense"], true),
    party("defendant", "Pete Hegseth", ["Hegseth"], true),
  ];
  assert.equal(
    matchCaption(pentagonAndHegseth, "STORCH et al v. HEGSETH et al"),
    null,
  );
  // "Alaska man sues Federal Communications Commission over ham radio rules"
  assert.equal(
    matchCaption(
      [
        party("challenger", "Alaska man", ["Plaintiff"]),
        party("defendant", "FCC", ["Federal Communications Commission"], true),
      ],
      "Plaintiff v. Defendant",
    ),
    null,
  );
});

void test("the federal government suing someone is found by the one it sued", () => {
  // "FTC Sues Roblox Over Child Safety And Privacy"
  const ftcVsRoblox = [
    party("challenger", "FTC", ["Federal Trade Commission"], true),
    party("defendant", "Roblox", ["Roblox Corporation"]),
  ];
  assert.deepEqual(
    matchCaption(
      ftcVsRoblox,
      "Federal Trade Commission et al v. Roblox Corporation et al",
    ),
    { strength: "both-sides" },
  );
  assert.deepEqual(
    matchCaption(ftcVsRoblox, "Wayman v. Roblox Corporation et al"),
    { strength: "one-side", side: "defendant", otherSideLooksFederal: false },
  );
  assert.equal(matchCaption(ftcVsRoblox, "Roblox Corporation v. Wayman"), null);
});

void test("a story is worth keeping only when some caption could match it", () => {
  assert.equal(canMatchACaption(californiaVsCms), true);
  assert.equal(canMatchACaption(californiaVsDraftKings), true);
  // "Judge Dismisses PS5 Buyers Lawsuit Against Sony Over Tariffs"
  assert.equal(
    canMatchACaption([party("defendant", "Sony", ["Sony Group Corporation"])]),
    false,
  );
  // "US judge blocks Trump asylum restrictions"
  assert.equal(
    canMatchACaption([
      party("defendant", "Trump", ["Trump", "United States"], true),
    ]),
    false,
  );
  // "Unions Sue EEOC Over Federal Worker Complaint Process Change"
  assert.equal(
    canMatchACaption([
      party("challenger", "States", ["United States"]),
      party(
        "defendant",
        "EEOC",
        ["Equal Employment Opportunity Commission"],
        true,
      ),
    ]),
    false,
  );
});

void test("a caption splits at its first v.", () => {
  assert.deepEqual(
    captionSides("WISHNICK et al v. U.S. DEPARTMENT OF COMMERCE"),
    ["WISHNICK et al", "U.S. DEPARTMENT OF COMMERCE"],
  );
  assert.deepEqual(captionSides("Doe vs. Roe"), ["Doe", "Roe"]);
  assert.equal(captionSides("In re: Eaves"), null);
});

const feedCase = (
  caseNumber: string,
  caption: string,
  latest = "2026-12-21T12:00:00Z",
): CaseCandidate => ({
  courtCode: "cand",
  caseNumber,
  caption,
  entryTypes: [{ name: "Complaint", count: 1 }],
  latestAt: new Date(latest),
  hasMajorStep: false,
});

void test("the cases offered for a story are the possible ones only, surest first, without criminal dockets", () => {
  const cases = [
    feedCase("3:26-cv-16227", CAPTIONS.californiaOz, "2026-12-21T12:00:00Z"),
    feedCase(
      "3:26-cv-07991",
      CAPTIONS.californiaKennedy,
      "2026-12-20T12:00:00Z",
    ),
    feedCase(
      "3:26-cv-01259",
      CAPTIONS.californiaEducation,
      "2026-12-19T12:00:00Z",
    ),
    feedCase("2:24-cv-10819", CAPTIONS.chiquita, "2026-12-22T12:00:00Z"),
    feedCase("2:25-cv-02164", CAPTIONS.prisoner),
    feedCase("3:25-cv-04618", CAPTIONS.draftKings),
    feedCase(
      "3:26-cr-00077",
      "State of California v. Department of Health and Human Services",
    ),
  ];
  const index = new FeedCaseIndex(cases);
  const offered = (limit?: number) =>
    index
      .candidatesFor(californiaVsCms, limit)
      .map(({ feedCase }) => feedCase.caseNumber);

  assert.deepEqual(offered(), [
    // The other side reads as federal, newest first.
    "3:26-cv-16227",
    "3:26-cv-07991",
    "3:26-cv-01259",
    // A company, though its notice is the newest.
    "2:24-cv-10819",
  ]);
  assert.deepEqual(offered(2), ["3:26-cv-16227", "3:26-cv-07991"]);
  assert.deepEqual(
    index
      .candidatesFor(californiaVsDraftKings)
      .map(({ feedCase }) => feedCase.caseNumber),
    [],
  );
});

void test("cases a story's names cannot tell apart share a comparable name", () => {
  assert.equal(
    comparableName("GARCIA v. NOEM et al"),
    comparableName("Garcia v. Noem, in her official capacity"),
  );
  assert.equal(
    comparableName(CAPTIONS.californiaOz),
    comparableName("STATE OF CALIFORNIA v. OZ"),
  );
  assert.notEqual(
    comparableName(CAPTIONS.californiaOz),
    comparableName(CAPTIONS.californiaKennedy),
  );
  assert.notEqual(comparableName("Doe v. Roe"), comparableName("Roe v. Doe"));
});

// "Garcia sues Homeland Security over detention": the story names the
// department, and the cases name its agency or its officers, spelt as each
// filer chose. These spellings are from the court feeds of Dec 22, 2026.
const garciaVsDhs = [
  party("challenger", "Garcia", []),
  party("defendant", "DHS", ["Department of Homeland Security"], true),
];
const GARCIA_V_GOVERNMENT = [
  "Garcia v. ICE",
  "GARCIA v. U.S. IMMIGRATION AND CUSTOMS ENFORCEMENT (ICE)",
  "Garcia v. Immigration Custom Enforcement et al",
  "Garcia v. Noem et al",
  "GARCIA v. LYONS",
  "Garcia v. Todd Lyons, Acting Director",
  "Garcia v. Pam Bondi",
];

void test("a decline covers every case the matcher found on the story's one named party, however the government is spelt", () => {
  const offered = new FeedCaseIndex(
    GARCIA_V_GOVERNMENT.map((caption, n) =>
      feedCase(`1:26-cv-0000${n}`, caption),
    ),
  ).candidatesFor(garciaVsDhs, GARCIA_V_GOVERNMENT.length);
  assert.equal(offered.length, GARCIA_V_GOVERNMENT.length);
  assert.equal(new Set(offered.map(declineKey)).size, 1);

  // The government's side, when it sues, is not compared either.
  const sued = [
    party("challenger", "DOJ", ["United States"], true),
    party("defendant", "Garcia", []),
  ];
  const [usVGarcia] = new FeedCaseIndex([
    feedCase("1:26-cv-00100", "United States v. Garcia"),
  ]).candidatesFor(sued);
  assert.ok(usVGarcia);
  assert.notEqual(declineKey(usVGarcia), declineKey(offered[0]!));
});

void test("a decline of a case matched on both sides names both, so a suit against another official stays open", () => {
  const californiaVsKennedy = [
    party("challenger", "California", ["State of California"]),
    party("defendant", "Kennedy", ["Robert F. Kennedy Jr."], true),
    party("defendant", "Oz", ["Mehmet Oz"], true),
  ];
  const offered = new FeedCaseIndex([
    feedCase("3:26-cv-16227", CAPTIONS.californiaOz),
    feedCase("3:26-cv-07991", CAPTIONS.californiaKennedy),
  ]).candidatesFor(californiaVsKennedy);
  assert.deepEqual(
    offered.map(({ match }) => match.strength),
    ["both-sides", "both-sides"],
  );
  assert.notEqual(declineKey(offered[0]!), declineKey(offered[1]!));
});
