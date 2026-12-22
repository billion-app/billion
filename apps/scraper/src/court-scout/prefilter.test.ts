import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import type { CaseCandidate, FeedNoticeGroup } from "./candidates.js";
import { parseCourtFeed } from "../scrapers/federal-courts-feed.js";
import { federalCourt } from "../scrapers/federal-courts-registry.js";
import { aggregateCandidates } from "./candidates.js";
import { prefilterCandidates, prefilterVerdict } from "./prefilter.js";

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
  assert.deepEqual(verdict("26-1232"), { keep: true, via: ["named-agency"] });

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
    "Chaabane v. U.S. Citizenship and Immigration Services et al",
    "Juan Cuevas Arroyo et al v. U.S. Department of Homeland Security et al",
    "(HC) Padilla v. Estime ICE Detention",
  ])
    assert.deepEqual(verdict(caption, "2:26-cv-00200", ["Complaint"]), {
      keep: false,
      because: "individual-immigration-case",
    });
  for (const caption of [
    "Texas v. U.S. Department of Homeland Security",
    "Make the Road New York v. DHS",
    "CITY OF CHICAGO v. IMMIGRATION AND CUSTOMS ENFORCEMENT",
    "Texas Civil Rights Project v. DHS",
  ])
    assert.equal(
      verdict(caption, "1:26-cv-00201", ["Complaint"]).keep,
      true,
      caption,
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
      candidate("1:26-cv-00002", "STATE OF OHIO v. ACME", false),
      candidate("1:26-cv-00003", "C v. U.S. DEPARTMENT OF ENERGY", true),
      candidate("1:26-cv-00004", "D v. E", false),
      candidate("1:26-cv-00005", "F v. U.S. DEPARTMENT OF ENERGY", false),
    ],
    3,
  );
  assert.deepEqual(
    kept.map((c) => c.caseNumber),
    ["1:26-cv-00003", "1:26-cv-00005", "1:26-cv-00002"],
  );
  assert.equal(cut, 1);
  assert.equal(dropped.get("no-signal"), 1);
});
