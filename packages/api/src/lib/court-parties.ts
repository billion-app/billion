import type { CourtParties } from "@acme/validators";
import { withoutCaseTypeCodes } from "@acme/validators";

const ET_AL = /(?:^|[\s,]+)et\.?\s+(?:al\.?|alia)[\s,]*$/i;
const TRAILING_PARENTHETICAL = /\s*\([^()]*\)[\s,]*$/;
// Only a lowercase "v" or an all-caps "VS" stands between parties: a capital
// "V" is a middle initial ("John V Smith v. Acme").
const VERSUS = /(?<=\s)(?:v|vs|VS)\.?(?=\s)/g;
const IN_RE = /^in\s+re:?\s+/i;
const UNITED_STATES = /^(?:united states(?: of america)?|u\.?s\.?a?\.?)$/i;
const CRIMINAL_CASE_NUMBER = /-cr-/i;

function side(raw: string): { name: string; hasOthers: boolean } {
  let name = raw;
  let hasOthers = false;
  for (let previous = ""; previous !== name; ) {
    previous = name;
    name = name.replace(TRAILING_PARENTHETICAL, "");
    if (ET_AL.test(name)) {
      hasOthers = true;
      name = name.replace(ET_AL, "");
    }
  }
  return { name: name.replace(/[\s,;]+$/, "").trim(), hasOthers };
}

/**
 * Reads "A v. B" or "In re: X" from a case caption. Returns null for anything
 * else, so a reader sees no parties line rather than a wrong one, including a
 * caption with more than one "v." in it. Expects the caption as the scraper
 * stores it, already in readable case.
 *
 * A criminal docket number (`-cr-`) with the United States as the first side
 * reads as a prosecution, not a lawsuit.
 */
export function parseCourtCaption(
  caption: string,
  caseNumber = "",
): CourtParties | null {
  const text = withoutCaseTypeCodes(caption);
  if (IN_RE.test(text)) {
    const { name } = side(text.replace(IN_RE, ""));
    return name ? { kind: "in_re", subject: name } : null;
  }
  const separators = [...text.matchAll(VERSUS)];
  const [match] = separators;
  if (separators.length !== 1 || !match) return null;
  const first = side(text.slice(0, match.index));
  const second = side(text.slice(match.index + match[0].length));
  if (!first.name || !second.name) return null;
  if (CRIMINAL_CASE_NUMBER.test(caseNumber) && UNITED_STATES.test(first.name))
    return {
      kind: "criminal",
      defendant: second.name,
      defendantHasOthers: second.hasOthers,
    };
  return {
    kind: "versus",
    first: first.name,
    firstHasOthers: first.hasOthers,
    second: second.name,
    secondHasOthers: second.hasOthers,
  };
}

/** Appeals have appellants, not plaintiffs, so the reader line stays neutral. */
export function isAppealsCourt(courtName: string): boolean {
  return /court of appeals/i.test(courtName);
}
