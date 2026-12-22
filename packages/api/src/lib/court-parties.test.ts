import assert from "node:assert/strict";
import test from "node:test";

import type { CourtParties } from "@acme/validators";

import { isAppealsCourt, parseCourtCaption } from "./court-parties";

const versus = (
  first: string,
  second: string,
  firstHasOthers = false,
  secondHasOthers = false,
): CourtParties => ({
  kind: "versus",
  first,
  firstHasOthers,
  second,
  secondHasOthers,
});

void test("captions from the court feeds name both sides, with 'et al' kept as a flag", () => {
  const cases: [string, CourtParties | null][] = [
    [
      "Wishnick et al v. U.S. Department of Commerce et al",
      versus("Wishnick", "U.S. Department of Commerce", true, true),
    ],
    [
      "State of California et al v. United States Department of Education et al",
      versus(
        "State of California",
        "United States Department of Education",
        true,
        true,
      ),
    ],
    ["Sierra Club v. FERC", versus("Sierra Club", "FERC")],
    [
      "Tri-State Generation and Transmission Association, v. FERC",
      versus("Tri-State Generation and Transmission Association", "FERC"),
    ],
    [
      "Securities and Exchange Commission v. Asudani",
      versus("Securities and Exchange Commission", "Asudani"),
    ],
    ["USA v. Flake et al", versus("USA", "Flake", false, true)],
    [
      "Bricklayers & Trowel Trades International Pension Fund v. G&H Masonry LLC",
      versus(
        "Bricklayers & Trowel Trades International Pension Fund",
        "G&H Masonry LLC",
      ),
    ],
    [
      "Ziff Davis, Inc. et al v. OpenAI, Inc. et al",
      versus("Ziff Davis, Inc.", "OpenAI, Inc.", true, true),
    ],
    [
      "Love-Pettis v. District of Columbia",
      versus("Love-Pettis", "District of Columbia"),
    ],
    [
      "In re: Children's Health Defense, et al",
      { kind: "in_re", subject: "Children's Health Defense" },
    ],
    [
      "In re Grand Jury Subpoena",
      { kind: "in_re", subject: "Grand Jury Subpoena" },
    ],
    ["Smith vs. Jones", versus("Smith", "Jones")],
  ];
  for (const [caption, expected] of cases)
    assert.deepEqual(parseCourtCaption(caption), expected, caption);
});

void test("a caption that names no two sides yields nothing instead of a wrong line", () => {
  for (const caption of [
    "",
    "Sealed Case",
    "In re:",
    "In re: et al",
    "v. FERC",
    "Smith v.",
    "Evans, Inc.",
  ])
    assert.equal(parseCourtCaption(caption), null, caption);
});

void test("only one separator between parties is read, and a middle initial is not one", () => {
  assert.equal(parseCourtCaption("Doe v. Roe v. Wade"), null);
  assert.equal(parseCourtCaption("Doe vs. Roe v. Wade"), null);
  assert.deepEqual(
    parseCourtCaption("John V Smith v. Acme"),
    versus("John V Smith", "Acme"),
  );
  assert.deepEqual(
    parseCourtCaption("John V. Smith v. Acme"),
    versus("John V. Smith", "Acme"),
  );
  assert.deepEqual(parseCourtCaption("Doe v Roe"), versus("Doe", "Roe"));
  assert.equal(parseCourtCaption("Mavis Dev. Co. v. Roe")?.kind, "versus");
  assert.equal(parseCourtCaption("Devon.v.Roe"), null);
});

void test("et al, et alia and trailing parentheticals are read off each side", () => {
  assert.deepEqual(
    parseCourtCaption("Doe, et al. v. Roe et alia"),
    versus("Doe", "Roe", true, true),
  );
  assert.deepEqual(
    parseCourtCaption("Doe et. al. v. Roe (Official Capacity)"),
    versus("Doe", "Roe", true, false),
  );
  assert.deepEqual(
    parseCourtCaption("Doe (A Minor) v. Roe, et al. (Trustee)"),
    versus("Doe", "Roe", false, true),
  );
  assert.deepEqual(parseCourtCaption("In re: Acme Holdings (Debtor)"), {
    kind: "in_re",
    subject: "Acme Holdings",
  });
});

void test("a court's case-type code before the caption is not part of a party's name", () => {
  // From the Eastern District of California feed: habeas, prisoner civil
  // rights, Social Security, pro se, bankruptcy and death penalty codes.
  const cases: [string, CourtParties | null][] = [
    ["(HC) Abonjua v. Chestnut", versus("Abonjua", "Chestnut")],
    [
      "(HC) A.M. et al v. Chestnut et al",
      versus("A.M.", "Chestnut", true, true),
    ],
    ["(PC) Doe v. Smith", versus("Doe", "Smith")],
    [
      "(SS)(PS) Taghzout v. Commissioner of Social Security",
      versus("Taghzout", "Commissioner of Social Security"),
    ],
    ["(HC) (DP) Stanley v. Calderon", versus("Stanley", "Calderon")],
    [
      "(DP) Whalen v. Warden of San Quentin",
      versus("Whalen", "Warden of San Quentin"),
    ],
    [
      "(BK) In Re: Bula Developments, Inc",
      { kind: "in_re", subject: "Bula Developments, Inc" },
    ],
  ];
  for (const [caption, expected] of cases) {
    assert.deepEqual(parseCourtCaption(caption), expected, caption);
    // Rows stored before the scraper dropped the codes hold them in title case.
    const stored = caption.replace(
      /\(([A-Z])([A-Z]+)\)/g,
      (_, a: string, b: string) => `(${a}${b.toLowerCase()})`,
    );
    assert.deepEqual(parseCourtCaption(stored), expected, stored);
  }
});

void test("a criminal docket with the United States first reads as a prosecution", () => {
  for (const first of ["USA", "United States", "United States of America"])
    assert.deepEqual(
      parseCourtCaption(`${first} v. Flake et al`, "1:26-cr-00123"),
      {
        kind: "criminal",
        defendant: "Flake",
        defendantHasOthers: true,
      },
    );
  assert.equal(
    parseCourtCaption("USA v. Flake", "1:26-cv-00123")?.kind,
    "versus",
  );
  assert.equal(
    parseCourtCaption("Doe v. Flake", "1:26-cr-00123")?.kind,
    "versus",
  );
});

void test("only a court of appeals counts as an appeal", () => {
  assert.equal(
    isAppealsCourt("U.S. Court of Appeals for the D.C. Circuit"),
    true,
  );
  assert.equal(
    isAppealsCourt("U.S. District Court for the District of Columbia"),
    false,
  );
});
