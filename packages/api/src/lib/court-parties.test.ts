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
