import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import type { CaseCandidate, FeedNoticeGroup } from "./candidates.js";
import { parseCourtFeed } from "../scrapers/federal-courts-feed.js";
import { federalCourt } from "../scrapers/federal-courts-registry.js";
import { aggregateCandidates } from "./candidates.js";
import {
  caseParties,
  prefilterCandidates,
  prefilterVerdict,
} from "./prefilter.js";

// The same trimmed feeds the federal-courts tests read.
async function fixtureCandidates(): Promise<Map<string, CaseCandidate>> {
  const groups: FeedNoticeGroup[] = [];
  for (const code of ["dcd", "cadc", "nysd"]) {
    const xml = await readFile(
      new URL(
        `../scrapers/__fixtures__/federal-courts/${code}.xml`,
        import.meta.url,
      ),
      "latin1",
    );
    for (const item of parseCourtFeed(xml, federalCourt(code)!).items)
      groups.push({
        courtCode: item.courtCode,
        caseNumber: item.caseNumber,
        caption: item.caption,
        entryType: item.entryType,
        count: 1,
        latestAt: item.publishedAt,
      });
  }
  return new Map(
    aggregateCandidates(groups).map((candidate) => [
      candidate.caseNumber,
      candidate,
    ]),
  );
}

void test("real captions: federal parties stay, routine categories go", async () => {
  const cases = await fixtureCandidates();
  const verdict = (caseNumber: string) =>
    prefilterVerdict(cases.get(caseNumber)!);

  // A suit against a department needs no major step to be worth a look.
  assert.deepEqual(verdict("1:26-cv-02101"), {
    keep: true,
    via: ["us-department"],
  });
  assert.equal(verdict("1:26-cv-03856").keep, true);
  assert.equal(verdict("1:25-cv-04084").keep, true);
  assert.deepEqual(verdict("26-1232"), {
    keep: true,
    via: ["named-agency", "organization-v-federal"],
  });

  // A new lawsuit is a major step, yet a pension fund collecting from a
  // contractor is routine.
  assert.deepEqual(verdict("1:26-cv-04490"), {
    keep: false,
    because: "pension-fund-collection",
  });
  // Criminal dockets name the United States in every case.
  assert.deepEqual(verdict("1:12-cr-00945"), {
    keep: false,
    because: "criminal-prosecution",
  });
  // Neither a major step nor a party readers follow.
  assert.deepEqual(verdict("1:26-cv-03302"), {
    keep: false,
    because: "no-signal",
  });
  assert.deepEqual(verdict("1:23-cv-11195"), {
    keep: false,
    because: "no-signal",
  });
});

void test("routine categories yield to a federal official but not to the United States", () => {
  const verdict = (
    caption: string,
    caseNumber: string,
    hasMajorStep = true,
    entryTypes: string[] = [],
  ) =>
    prefilterVerdict({
      courtCode: "dcd",
      caption,
      caseNumber,
      hasMajorStep,
      entryTypes: entryTypes.map((name) => ({ name, count: 1 })),
    });

  assert.equal(verdict("USA v. SMITH", "1:25-cr-00012").keep, false);
  assert.equal(
    verdict("USA v. U.S. DEPARTMENT OF STATE", "1:25-cr-00012").keep,
    true,
  );
  assert.equal(
    verdict(
      "CARPENTERS PENSION FUND v. U.S. DEPARTMENT OF LABOR",
      "1:26-cv-00100",
    ).keep,
    true,
  );
  // An individual's habeas petition and a benefits appeal stay out even when
  // the court's own order is a major step.
  assert.deepEqual(verdict("JONES v. WARDEN, FCI EXAMPLE", "1:26-cv-00200"), {
    keep: false,
    because: "prisoner-habeas",
  });
  assert.deepEqual(
    verdict("DOE v. COMMISSIONER OF SOCIAL SECURITY", "1:26-cv-00300"),
    { keep: false, because: "benefits-appeal" },
  );
  // "United States of America" is the federal government, not a state, and a
  // city's Department of Education is not a federal department.
  assert.deepEqual(
    verdict("GOEL v. UNITED STATES OF AMERICA", "1:25-cv-01987", false),
    { keep: true, via: ["united-states"] },
  );
  assert.deepEqual(
    verdict(
      "J.W. v. New York City Department Of Education",
      "1:26-cv-11266",
      false,
    ),
    { keep: false, because: "no-signal" },
  );
  assert.equal(
    verdict("RAPAPORT USA, INC. v. NIVODA USA LLC", "1:25-cv-00171", false)
      .keep,
    false,
  );
  // "U.S. Bank" is a bank, not the government.
  assert.deepEqual(
    verdict("U.S. BANK NATIONAL ASSOCIATION v. ROE", "1:26-cv-00400", false),
    {
      keep: false,
      because: "no-signal",
    },
  );
  assert.equal(
    verdict("STATE OF WASHINGTON v. TRUMP", "2:26-cv-00500", false).keep,
    true,
  );
  assert.equal(
    verdict("STATE OF OHIO v. ACME CORP", "2:26-cv-00600", false).keep,
    true,
  );
});

void test("high-volume filings are routine: immigration habeas, forfeitures, appeals petitions", () => {
  const verdict = (
    caption: string,
    caseNumber: string,
    entryTypes: string[] = [],
  ) =>
    prefilterVerdict({
      courtCode: "dcd",
      caption,
      caseNumber,
      hasMajorStep: true,
      entryTypes: entryTypes.map((name) => ({ name, count: 1 })),
    });
  const habeas = ["Petition for Writ of Habeas Corpus"];

  for (const caption of [
    "Medrano v. U.S. Immigration and Customs Enforcement et al",
    "Polanco Reyes v. DHS et al",
    "v. MULLIN, Secretary of U.S. Department of Homeland Security et al",
  ])
    assert.deepEqual(verdict(caption, "5:26-cv-07654", habeas), {
      keep: false,
      because: "immigration-habeas",
    });
  for (const caption of [
    "(HC) Padilla v. Estime ICE Detention",
    "(HC) Padilla v. Warden",
  ])
    assert.deepEqual(verdict(caption, "2:26-cv-00200", ["Complaint"]), {
      keep: false,
      because: "prisoner-habeas",
    });
  assert.deepEqual(
    verdict(
      "Hernandez v. U.S. Immigration and Customs Enforcement",
      "1:26-cv-00202",
      habeas,
    ),
    { keep: false, because: "immigration-habeas" },
  );
  assert.deepEqual(
    verdict(
      "Chaabane v. U.S. Citizenship and Immigration Services et al",
      "2:26-cv-00203",
      ["Petition for Writ of Mandamus"],
    ),
    { keep: false, because: "immigration-mandamus" },
  );
  // The same agencies sued over policy, or a habeas case about something else.
  assert.equal(
    verdict("STATE OF OREGON v. DHS", "3:26-cv-00100", ["Complaint"]).keep,
    true,
  );
  assert.equal(
    verdict("CREW v. U.S. DEPARTMENT OF DEFENSE", "1:26-cv-00101", habeas).keep,
    true,
  );

  for (const caption of [
    "United States of America v. $45,000 in U.S. Currency",
    "United States of America v. One 2019 Ford F-150",
    "UNITED STATES OF AMERICA v. REAL PROPERTY AT 12 OAK ST",
    "United States of America v. 99 Acres of Land, More or Less",
  ])
    assert.deepEqual(verdict(caption, "4:26-cv-00124"), {
      keep: false,
      because: "forfeiture-or-condemnation",
    });
  assert.equal(
    verdict(
      "United States of America v. State of Louisiana et al",
      "3:24-cv-01041",
    ).keep,
    true,
  );

  assert.deepEqual(
    verdict("United States Fire Insurance Company v. Roe", "1:26-cv-00300"),
    { keep: true, via: ["major-step"] },
  );
  assert.deepEqual(
    verdict("Doe v. Attorney General United States of America", "25-1234"),
    { keep: false, because: "immigration-petition-for-review" },
  );
  assert.equal(
    verdict("Doe v. Attorney General New Jersey", "25-1235").keep,
    true,
  );
});

void test("an appeal by the United States against a person is a criminal appeal", () => {
  const verdict = (courtCode: string, caseNumber: string, caption: string) =>
    prefilterVerdict({
      courtCode,
      caseNumber,
      caption,
      hasMajorStep: true,
      entryTypes: [],
    });
  // Appeals dockets have no "-cr-" to tell a criminal case apart.
  for (const [courtCode, caseNumber, caption] of [
    ["cadc", "25-3079", "USA v. Michael Old"],
    ["ca4", "25-4597", "US v. Rodney Williams"],
    ["ca6", "26-3143", "USA v. Harold Shuler, Jr."],
    ["ca10", "26-6012", "United States v. Minor"],
  ])
    assert.deepEqual(
      verdict(courtCode!, caseNumber!, caption!),
      { keep: false, because: "criminal-appeal" },
      caption,
    );
  // The United States against a county or a company, or a person appealing
  // against the United States, is not a prosecution.
  assert.equal(
    verdict("ca4", "24-1412", "US v. Arlington County, Virginia").keep,
    true,
  );
  assert.equal(
    verdict("ca4", "26-7278", "US v. Synergy Marine Private LTD").keep,
    true,
  );
  assert.equal(verdict("cadc", "26-5258", "Darryl Kinney v. USA").keep, true);
  // A district court's civil docket says what it is.
  assert.equal(
    verdict("dcd", "1:26-cv-00700", "UNITED STATES OF AMERICA v. SMITH").keep,
    true,
  );
});

void test("a person suing an immigration agency reaches the model only with a court ruling", () => {
  const verdict = (caption: string, hasMajorStep: boolean) =>
    prefilterVerdict({
      courtCode: "dcd",
      caption,
      caseNumber: "2:26-cv-00300",
      hasMajorStep,
      entryTypes: [
        {
          name: hasMajorStep ? "Order on Motion to Dismiss" : "Status Report",
          count: 1,
        },
      ],
    });

  for (const caption of [
    "Juan Cuevas Arroyo et al v. U.S. Department of Homeland Security et al",
    "Aloum v. United States Citizenship and Immigration Services et al",
    "Martinez Mier v. Mullin et al",
  ]) {
    assert.deepEqual(
      verdict(caption, false),
      { keep: false, because: "no-signal" },
      caption,
    );
    assert.deepEqual(
      verdict(caption, true),
      { keep: true, via: ["major-step"] },
      caption,
    );
  }
  for (const caption of [
    "Vasquez Perdomo v. Noem",
    "Abrego Garcia v. Noem",
    "Range v. Bondi",
  ])
    assert.deepEqual(
      verdict(caption, true),
      { keep: true, via: ["major-step"] },
      caption,
    );
});

void test("a state, city, group, university, union or newsroom suing the immigration agencies always reaches the model", () => {
  const verdict = (
    caption: string,
    hasMajorStep: boolean,
    entryTypes: string[],
    caseNumber = "1:26-cv-00400",
  ) =>
    prefilterVerdict({
      courtCode: "dcd",
      caption,
      caseNumber,
      hasMajorStep,
      entryTypes: entryTypes.map((name) => ({ name, count: 1 })),
    });
  const routineFilings = [
    ["Status Report"],
    ["Petition for Writ of Habeas Corpus"],
    ["Petition for Writ of Mandamus"],
  ];

  for (const caption of [
    "NAACP v. U.S. Department of Homeland Security",
    "ACLU v. ICE",
    "Sierra Club v. DHS",
    "Public Citizen v. Noem",
    "Earthjustice v. Noem",
    "CREW v. U.S. Department of Homeland Security",
    "Planned Parenthood v. Bondi",
    "CASA v. Noem",
    "RAICES v. Noem",
    "AAUP v. Noem",
    "L.A. Press Club v. Noem",
    "Chicago Headline Club v. Noem",
    "Los Angeles v. Noem",
    "Chicago v. Department of Homeland Security",
    "Portland v. Noem",
    "Boston v. Noem",
    "San Diego v. DHS",
    "Oakland v. ICE",
    "Harvard v. DHS",
    "Illinois v. Noem",
    "Minnesota v. Noem",
    "Texas v. Bondi",
    "Hennepin County v. Noem",
  ])
    for (const entryTypes of routineFilings)
      for (const hasMajorStep of [false, true])
        assert.equal(
          verdict(caption, hasMajorStep, entryTypes).keep,
          true,
          `${caption} with ${entryTypes[0]}${hasMajorStep ? " and a ruling" : ""}`,
        );
});

void test("a city, university or union in a private dispute needs a court ruling", () => {
  for (const caption of [
    "City of Providence v. AIP CF IV, LLC et al",
    // A cabinet officer's surname counts only as the whole defendant.
    "County of Kern v. Wright National Flood Insurance Company",
    "Cornell University et al v. AT&T Inc. et al",
    "Teamsters Local Union 332 v. Henry Ford Health Genesys Hospital",
    "WASHINGTON v. DAVE et al",
    "Austin v. Sandoval",
    "Runbuk, Inc. v. ICE CAP ADVENTURES LTD et al",
  ])
    assert.deepEqual(
      prefilterVerdict({
        courtCode: "dcd",
        caption,
        caseNumber: "1:26-cv-00500",
        hasMajorStep: false,
        entryTypes: [],
      }),
      { keep: false, because: "no-signal" },
      caption,
    );
});

void test("the model sees the likeliest cases first and never more than the limit", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 11, n));
  const candidate = (
    caseNumber: string,
    caption: string,
    hasMajorStep: boolean,
    latestAt = day(20),
  ): CaseCandidate => ({
    courtCode: "dcd",
    caseNumber,
    caption,
    entryTypes: [],
    latestAt,
    hasMajorStep,
  });
  const { kept, dropped, cut } = prefilterCandidates(
    [
      candidate("1:26-cv-00001", "A v. B", true),
      candidate("1:26-cv-00002", "STATE OF OHIO v. ACME CORP", false),
      candidate("1:26-cv-00003", "C v. U.S. DEPARTMENT OF ENERGY", true),
      candidate("1:26-cv-00004", "D v. E", false),
      candidate("1:26-cv-00005", "F v. U.S. DEPARTMENT OF ENERGY", false),
    ],
    3,
  );
  assert.deepEqual(
    kept.map((c) => c.caseNumber),
    ["1:26-cv-00002", "1:26-cv-00003", "1:26-cv-00005"],
  );
  assert.equal(cut, 1);
  assert.equal(dropped.get("no-signal"), 1);
});

void test("governments and groups suing the federal government fill the model's slots before individual suits", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 11, n));
  let docket = 0;
  const candidate = (
    caption: string,
    { latestAt = day(15), hasMajorStep = false } = {},
  ): CaseCandidate => ({
    courtCode: "dcd",
    caseNumber: `1:26-cv-${String(++docket).padStart(5, "0")}`,
    caption,
    entryTypes: [],
    latestAt,
    hasMajorStep,
  });
  // From one week of real feeds. The cabinet officers are named without
  // their department, and none of these took a major step that week.
  const publicSuits = [
    "State of California et al v. Kennedy et al",
    "State of California v. Oz et al",
    "State of California et al v. Wright et al",
    "State of Oregon et al v. Bessent et al",
    "State of Oregon et al v. Oz et al",
    "State of Nevada et al v. Burgum et al",
    "State of Missouri et al v. Becerra et al",
    "State of California v. United States National Archives and Records Administration et al",
    "State of New Jersey et al v. U.S. Office of Management and Budget et al",
    "Commonwealth of Massachusetts et al v. United States Fish And Wildlife Service et al",
    "Make the Road New York et al v. United States Department of Homeland Security et al",
    "American Civil Liberties Union et al v. National Security Agency et al",
    "American Civil Liberties Union of Connecticut v. Blanche et al",
    "State of New Jersey et al v. Trump et al",
    "State of Colorado, The v. U.S. Department of Homeland Security et al",
    "County of Mora v. Federal Emergency Management Agency et al",
  ].map((caption) => candidate(caption));
  // Newer, and some with a court ruling, but brought by or against one person.
  const individualSuits = [
    "Rutledge v. Trump et al",
    "Gil v. Federal Bureau of Investigation",
    "Abreu et al v. Federal Emergency Management Agency",
    "Anaya v. Federal Emergency Management Agency",
    "Chavez et al v. Federal Emergency Management Agency",
    "Baca et al v. Federal Emergency Management Agency et al",
    "Securities and Exchange Commission v. Ahmed et al",
    "Afram v. United States Postal Service",
    "DUNN v. UNITED STATES DEPARTMENT OF VETERANS AFFAIRS et al",
    "Celestine v. Trump",
    "Lochmaier v. Federal Bureau of Investigation (FBI) et al",
  ].flatMap((caption) => [
    candidate(caption, { latestAt: day(21) }),
    candidate(caption, { latestAt: day(21), hasMajorStep: true }),
  ]);

  const { kept, cut } = prefilterCandidates(
    [...individualSuits, ...publicSuits],
    publicSuits.length,
  );
  assert.deepEqual(
    kept.map(({ caption }) => caption).sort(),
    publicSuits.map(({ caption }) => caption).sort(),
  );
  assert.equal(cut, individualSuits.length);
});

void test("a group or government suing the federal government reaches the model's slots, whatever else its caption resembles", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 11, n));
  let docket = 0;
  const candidate = (
    caption: string,
    { latestAt = day(15), hasMajorStep = false } = {},
  ): CaseCandidate => ({
    courtCode: "dcd",
    caseNumber: `1:26-cv-${String(++docket).padStart(5, "0")}`,
    caption,
    entryTypes: [],
    latestAt,
    hasMajorStep,
  });
  // From one day of real feeds.
  const fights = [
    // A cabinet officer named alone, without the department.
    "Metropolitan Transportation Authority et al v. Duffy et al",
    "NATIONAL ASSOCIATION FOR THE ADVANCEMENT OF COLORED PEOPLE v. BLANCHE et al",
    "Catholic Legal Immigration Network, Inc. et al v. Rubio et al",
    "ANIMAL LEGAL DEFENSE FUND et al v. ROLLINS et al",
    "JEFFERSON COUNTY BOARD OF EDUCATION v. MCMAHON et al",
    "IRANIAN AMERICAN LEGAL DEFENSE FUND v. RUBIO et al",
    "Our Children's Earth Foundation v. Zeldin",
    "TOWN AND COUNTY OF NANTUCKET, MASSACHUSETTS vs. DOUGLAS BURGUM, et al",
    // An agency named without "United States" or "Department".
    "FUNCTIONAL GOVERNMENT INITIATIVE  v. SMALL BUSINESS ADMINISTRATION",
    "Willamette Riverkeeper et al v. National Marine Fisheries Service et al",
    "Arab American Civil Rights League et al v. US Secretary of State et al",
    // A state named after its name, suing or sued.
    "U.S. Equal Employment Opportunity Commission v. Kansas, State of, Department of Health and Environment",
    // Captions a benefits appeal or a prisoner's suit would also match.
    "AMERICAN CIVIL LIBERTIES UNION v. UNITED STATES SOCIAL SECURITY ADMINISTRATION et al",
    "California Coalition for Women Prisoners et al v. United States of America Federal Bureau of Prisons et al",
    "HUMAN RIGHTS DEFENSE CENTER v. FEDERAL BUREAU OF PRISONS",
    // Groups and firms whose names carry no word like "association".
    "IMMIGRATION EQUALITY et al v. MULLIN et al",
    "BLACK LIVES MATTER D.C. et al v. TRUMP et al",
    "DSCC et al v. TRUMP et al",
    "CLEANAIRE NC et al v. TRUMP et al",
    "Emery Celli Brinckerhoff Abady Ward & Maazel LLP v. United States Customs and Border Protection",
  ].map((caption) => candidate(caption));
  // Newer, and some with a court ruling, but brought by one person.
  const individualSuits = [
    "Rutledge v. Trump et al",
    "Gil v. Federal Bureau of Investigation",
    "Afram v. United States Postal Service",
  ].flatMap((caption) => [
    candidate(caption, { latestAt: day(21) }),
    candidate(caption, { latestAt: day(21), hasMajorStep: true }),
  ]);
  // A person's benefits appeal or prison suit stays out even with a ruling,
  // and a bundle of motions that cites a case is not a suit.
  const routine = [
    "AGiza v. Social Security Administration et al",
    "Grovo v. Federal Bureau of Prisons et al",
  ].map((caption) => candidate(caption, { hasMajorStep: true }));
  const citation = candidate(
    "In Re: Motions for Relief Under 28 USC § 2255 Pursuant to Barrett v. USA States, 607 U.S. 128 (2026)",
  );

  const { kept, dropped, cut } = prefilterCandidates(
    [citation, ...routine, ...individualSuits, ...fights],
    fights.length,
  );
  assert.deepEqual(
    kept.map(({ caption }) => caption).sort(),
    fights.map(({ caption }) => caption).sort(),
  );
  assert.equal(cut, individualSuits.length);
  assert.deepEqual(
    Object.fromEntries(dropped),
    Object.fromEntries([
      ["benefits-appeal", 1],
      ["prisoner-habeas", 1],
      ["no-signal", 1],
    ]),
  );
});

void test("a cabinet officer's surname is the government only as the defendant facing someone else", () => {
  // People who share a surname with a cabinet officer, suing a company.
  for (const [caption, defendant] of [
    ["RUBIO v. FEDERAL EXPRESS CORPORATION", "company"],
    ["Wright v. Optimizely North America, Inc. et al", "organization"],
    ["Turner v. Innovis Data Solutions, Inc.", "organization"],
  ] as const) {
    assert.deepEqual(caseParties(caption), ["person", defendant], caption);
    assert.deepEqual(
      prefilterVerdict({
        courtCode: "flsd",
        caption,
        caseNumber: "9:26-cv-81216",
        hasMajorStep: false,
        entryTypes: [],
      }),
      { keep: false, because: "no-signal" },
      caption,
    );
  }
  // The United States prosecuting a person named Turner.
  assert.deepEqual(caseParties("USA v. Turner"), ["federal", "person"]);
  assert.deepEqual(caseParties("Lance v. Duffy & Associates Inc"), [
    "person",
    "organization",
  ]);
  assert.deepEqual(
    caseParties("Metropolitan Transportation Authority et al v. Duffy et al"),
    ["public", "federal"],
  );
});

void test("a federal department or agency named without “United States” is the government, and a state's is not", () => {
  // From one day of real feeds, each dropped or ranked last while its
  // defendant read as a person.
  const fights = [
    ["DEMOCRACY DEFENDERS FUND v. DEPARTMENT OF JUSTICE", "organization"],
    [
      "GOVERNMENT ACCOUNTABILITY & OVERSIGHT v. DEPARTMENT OF COMMERCE et al",
      "organization",
    ],
    [
      "PROTECT THE PUBLIC'S TRUST v. OFFICE OF MANAGEMENT AND BUDGET",
      "organization",
    ],
    [
      "Venezuelan Association of Massachusetts et al v. Transportation Security Administration et al",
      "organization",
    ],
    [
      "New York Legal Assistance Group v. Social Security Administration",
      "organization",
    ],
    [
      "R&L Carriers Shared Services, LLC v. Occupational Safety & Health Review Commission et al",
      "company",
    ],
    [
      "WP COMPANY LLC v. NATIONAL ARCHIVES AND RECORDS ADMINISTRATION",
      "public",
    ],
    [
      "JUDICIAL WATCH, INC. v. OFFICE OF THE DIRECTOR OF NATIONAL INTELLIGENCE",
      "public",
    ],
    ["PUBLIC CITIZEN v. OFFICE OF PERSONNEL MANAGEMENT", "public"],
    [
      "SOUTHERN POVERTY LAW CENTER v. OFFICE OF THE INSPECTOR GENERAL",
      "public",
    ],
  ] as const;
  for (const [caption, plaintiff] of fights) {
    assert.deepEqual(caseParties(caption), [plaintiff, "federal"], caption);
    assert.equal(
      prefilterVerdict({
        courtCode: "dcd",
        caption,
        caseNumber: "1:26-cv-03791",
        hasMajorStep: false,
        entryTypes: [{ name: "Status Report", count: 1 }],
      }).keep,
      true,
      caption,
    );
  }

  // Federal bodies a person sues, by name or by acronym.
  for (const caption of [
    "Christopher Conte v. MSPB",
    "Amir Bordbar v. TSA, et al",
    "Smith v. Department of Justice (DOJ) et al",
    "Jones v. Department of Veterans  Affairs et al",
  ])
    assert.deepEqual(caseParties(caption), ["person", "federal"], caption);

  // A state's department of the same name.
  for (const caption of [
    "Ruiz-Romero v. Puerto Rico Department of Labor",
    "James Plas Sams v. California Department of Corrections and Rehabilitation",
    "Penor v. State of Alaska, Department of Labor & Workforce Development, Workers' Compensation Division",
    "Doe v. Department of Education, State of Hawai'i",
    "Doe v. Department of State Hospitals et al",
  ])
    assert.notEqual(caseParties(caption)?.[1], "federal", caption);
});

void test("groups suing the federal government reach the model's slots ahead of companies", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 11, n));
  let docket = 0;
  const candidate = (
    caption: string,
    { latestAt = day(15), hasMajorStep = false } = {},
  ): CaseCandidate => ({
    courtCode: "dcd",
    caseNumber: `1:26-cv-${String(++docket).padStart(5, "0")}`,
    caption,
    entryTypes: [],
    latestAt,
    hasMajorStep,
  });
  // From one day of real feeds. A newsroom's company counts as the press.
  const groups = [
    "AMERICAN BAR ASSOCIATION v. EXECUTIVE OFFICE OF THE PRESIDENT et al",
    "Greater Boston Legal Services et al v. Mullin et al",
    "PUBLIC EMPLOYEES FOR ENVIRONMENTAL RESPONSIBILITY v. U.S. FISH AND WILDLIFE SERVICE",
    "Catholic Legal Immigration Network, Inc. et al v. Rubio et al",
    "WP COMPANY LLC v. CENTRAL INTELLIGENCE AGENCY",
    "Bloomberg L.P. v. The United States Immigration and Customs Enforcement et al",
  ].map((caption) => candidate(caption));
  // Newer, and some with a court ruling, but brought by or against a business.
  const companies = [
    "CENTERS LAB NJ LLC v. DEPARTMENT OF HEALTH AND HUMAN SERVICES et al",
    "Southeastern Advanced Wound Care, LLC v. Kennedy et al",
    "PAMPA REGIONAL MEDICAL CENTER et al v. KENNEDY",
    "ENORAMA PHARMA INC. v. U.S. FOOD AND DRUG ADMINISTRATION et al",
    "State Farm Mutual Automobile Insurance Company v. United States of America",
    "Securities and Exchange Commission v. Markman Biologics Corp. et al",
  ].flatMap((caption) => [
    candidate(caption, { latestAt: day(21) }),
    candidate(caption, { latestAt: day(21), hasMajorStep: true }),
  ]);

  const { kept, cut } = prefilterCandidates(
    [...companies, ...groups],
    groups.length,
  );
  assert.deepEqual(
    kept.map(({ caption }) => caption).sort(),
    groups.map(({ caption }) => caption).sort(),
  );
  assert.equal(cut, companies.length);
});

void test("an incorporated party could be a group, so it reaches the model's slots ahead of LLCs, corporations and hospitals", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 11, n));
  let docket = 0;
  const candidate = (
    caption: string,
    { latestAt = day(15), hasMajorStep = false } = {},
  ): CaseCandidate => ({
    courtCode: "dcd",
    caseNumber: `1:26-cv-${String(++docket).padStart(5, "0")}`,
    caption,
    entryTypes: [],
    latestAt,
    hasMajorStep,
  });
  // From one day of real feeds, each past the 300th slot while "Inc." read
  // as a business.
  const incorporated = [
    "GUN OWNERS OF AMERICA, INC. et al v. FEDERAL BUREAU OF INVESTIGATION",
    "TRUE THE VOTE, INC. v. INTERNAL REVENUE SERVICE et al",
    "EAGLE CREEK PRESERVATION INC. v. ENVIRONMENTAL PROTECTION AGENCY et al",
    "United States  Of America v. Visa Inc.",
    "Federal Trade Commission v. Klarna, Inc.",
  ];
  for (const caption of incorporated)
    assert.ok(caseParties(caption)?.includes("organization"), caption);
  // Newer, and some with a court ruling, but named as a business.
  const companies = [
    "CENTERS LAB NJ LLC v. DEPARTMENT OF HEALTH AND HUMAN SERVICES et al",
    "Securities and Exchange Commission v. Markman Biologics Corp. et al",
    "Commodity Futures Trading Commission v. Traders Domain FX LTD. et al",
    "PAMPA REGIONAL MEDICAL CENTER et al v. KENNEDY",
    "BRIDGEPORT HOSPITAL et al v. KENNEDY",
    "ENORAMA PHARMA INC. v. U.S. FOOD AND DRUG ADMINISTRATION et al",
    "State Farm Mutual Automobile Insurance Company v. United States of America",
  ];
  for (const caption of companies)
    assert.ok(caseParties(caption)?.includes("company"), caption);

  const { kept } = prefilterCandidates(
    [
      ...companies.flatMap((caption) => [
        candidate(caption, { latestAt: day(21) }),
        candidate(caption, { latestAt: day(21), hasMajorStep: true }),
      ]),
      ...incorporated.map((caption) => candidate(caption)),
    ],
    incorporated.length,
  );
  assert.deepEqual(
    kept.map(({ caption }) => caption).sort(),
    [...incorporated].sort(),
  );
});

void test("a sealed grand jury matter is not an organization", () => {
  for (const caption of [
    "USA v. GRAND JURY MATTER #1",
    "USA v. IN THE MATTER OF GRAND JURY CASE NUMBER USAO #2026R02120",
  ])
    assert.deepEqual(caseParties(caption), ["federal", "person"], caption);
  assert.deepEqual(
    caseParties("BLACK LIVES MATTER D.C. et al v. TRUMP et al"),
    ["organization", "federal"],
  );
});

void test("an immigration officer's surname is the government only as the defendant", () => {
  // Shaped like "RUBIO v. FEDERAL EXPRESS CORPORATION": a person who shares
  // the DHS secretary's surname, suing a company.
  for (const caption of [
    "Mullin v. Federal Express Corporation",
    "Noem v. Federal Express Corporation",
  ])
    assert.deepEqual(caseParties(caption), ["person", "company"], caption);
  for (const caption of [
    "Friends of the Ruidosa Church et al v. Mullin etal",
    "Martinez Mier v. Mullin et al",
  ])
    assert.equal(caseParties(caption)?.[1], "federal", caption);
});
