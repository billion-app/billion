import type { NewsStory } from "../court-news/news-feed.js";
import { formatBillNumber, parseBillIdentifier } from "../scrapers/congress.js";
import {
  buildBillNumber,
  normalizeIdentifier,
  OPEN_STATES_SOURCE,
  parseIdentifier,
} from "../scrapers/open-states-normalize.js";

/**
 * Where Billion stores bills from: the U.S. Congress and four state
 * legislatures. The state codes match `OPEN_STATES_STATES` and the supervisor's
 * per-state Open States jobs; a headline about any other state is dropped.
 * Adding a state is one row here plus those jobs.
 */
export const JURISDICTIONS = {
  us: { kind: "federal", name: "U.S. Congress", sourceWebsite: "congress.gov" },
  ca: { kind: "state", name: "California", sourceWebsite: OPEN_STATES_SOURCE },
  ma: {
    kind: "state",
    name: "Massachusetts",
    sourceWebsite: OPEN_STATES_SOURCE,
  },
  nc: {
    kind: "state",
    name: "North Carolina",
    sourceWebsite: OPEN_STATES_SOURCE,
  },
  tx: { kind: "state", name: "Texas", sourceWebsite: OPEN_STATES_SOURCE },
} as const;

export type JurisdictionCode = keyof typeof JURISDICTIONS;
/** Every jurisdiction but the one federal row. */
export type StateCode = Exclude<JurisdictionCode, "us">;

export const JURISDICTION_CODES = Object.keys(
  JURISDICTIONS,
) as JurisdictionCode[];

/** A bill as its source describes it, before any story is attached. */
export type BillRecord =
  | {
      kind: "federal";
      jurisdiction: "us";
      /** Billion's `bill.bill_number`: "H.R. 1234", "S. 56", "H.Res. 1694". */
      billNumber: string;
      title: string;
      congress: number;
    }
  | {
      kind: "state";
      jurisdiction: StateCode;
      /** Billion's `bill.bill_number`: "TX HB 271 (90R)". */
      billNumber: string;
      title: string;
      /** Open States' session id, as the scraper's targeted path takes it. */
      session: string;
      /** "HB 271" */
      identifier: string;
    };

/** A bill the news is talking about, with the stories that mention it. */
export type ScoutedBill = BillRecord & { stories: NewsStory[] };

export const federalRecord = (args: {
  congress: number;
  billType: string;
  number: string;
  title: string;
}): BillRecord => ({
  kind: "federal",
  jurisdiction: "us",
  billNumber: formatBillNumber(args.billType, args.number),
  title: args.title,
  congress: args.congress,
});

export function stateRecord(args: {
  state: StateCode;
  session: string;
  identifier: string;
  title: string;
}): BillRecord | undefined {
  const identifier = normalizeIdentifier(args.identifier);
  const billNumber =
    identifier &&
    buildBillNumber({
      stateCode: args.state,
      identifier,
      session: args.session,
    });
  if (!identifier || !billNumber) return undefined;
  return {
    kind: "state",
    jurisdiction: args.state,
    billNumber,
    title: args.title,
    session: args.session,
    identifier,
  };
}

export type ParsedIdentifier =
  | { kind: "federal"; billType: string; number: string; pattern: RegExp }
  | { kind: "state"; identifier: string; pattern: RegExp };

const spaced = (letters: string) =>
  letters.toLowerCase().split("").join("\\s*");

/**
 * Parse a bill identifier the way the jurisdiction writes it. The pattern
 * finds the identifier in a headline, with the dots and spaces writers vary.
 */
export function parseIdentifierFor(
  jurisdiction: JurisdictionCode,
  text: string,
): ParsedIdentifier | undefined {
  if (JURISDICTIONS[jurisdiction].kind === "federal") {
    const parsed = parseBillIdentifier(text);
    return (
      parsed && {
        kind: "federal",
        billType: parsed.billType,
        number: parsed.billNumber,
        pattern: identifierPattern(parsed.billType, parsed.billNumber),
      }
    );
  }
  const parsed = parseIdentifier(text);
  const identifier = normalizeIdentifier(text);
  if (!parsed || !identifier) return undefined;
  return {
    kind: "state",
    identifier,
    pattern: identifierPattern(parsed.prefix, parsed.number),
  };
}

function identifierPattern(letters: string, number: string): RegExp {
  return new RegExp(`(?<![a-z0-9])${spaced(letters)}\\s*${number}(?![0-9a-z])`);
}

/** True when the headline itself writes the identifier. */
export function headlineWrites(
  identifier: ParsedIdentifier,
  headline: string,
): boolean {
  return identifier.pattern.test(headline.toLowerCase().replace(/\./g, ""));
}
