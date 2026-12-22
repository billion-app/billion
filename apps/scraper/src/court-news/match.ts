import type { CourtNewsLeadParty } from "@acme/db/schema";

import type { CaseCandidate } from "../court-scout/candidates.js";
import { caseParties } from "../court-scout/prefilter.js";

/** Legal filler around a party's name. */
const FILLER_WORDS = [
  ...["the", "et", "al", "ex", "rel", "us"],
  ...["inc", "incorporated", "llc", "llp", "lp", "ltd", "co", "corp", "plc"],
  ...["corporation", "company", "na", "pc"],
];

/**
 * Words that say nothing about which party is meant. "STATE OF CALIFORNIA et
 * al" and "California" both come down to `california`. "trump" is here because
 * the President is a named defendant in hundreds of cases, so his name picks
 * none of them out; "plaintiff" because some courts file placeholder cases as
 * "Plaintiff v. Defendant".
 */
const GENERIC_WORDS = new Set([
  ...FILLER_WORDS,
  ...["a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or", "to"],
  ...["re", "his", "her", "its", "their", "official", "capacity"],
  ...["individually", "behalf", "others", "similarly", "situated", "all"],
  ...["other", "persons", "plaintiff", "plaintiffs", "defendant", "defendants"],
  ...["states", "state", "america", "commonwealth", "people"],
  ...["city", "county", "town", "village", "township", "borough"],
  ...["department", "dept", "administration", "government", "federal"],
  ...["agency", "office", "secretary", "president", "trump"],
]);
const FILLER = new Set(FILLER_WORDS);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\bunited states( of america)?\b|\bu\.s\.a?\.?|\busa\b/g, " us ")
    .replace(/&/g, " and ")
    .replace(/[’']s\b/g, "")
    .replace(/[’'.]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** A party name, or one side of a caption, in the two forms names are compared in. */
interface NameForm {
  /** Every word but legal filler: "state of california". */
  phrase: string[];
  /** Only the words that identify someone: "california". */
  distinctive: string[];
}

function nameForm(text: string): NameForm {
  const all = words(text);
  return {
    phrase: all.filter((word) => !FILLER.has(word)),
    distinctive: all.filter((word) => !GENERIC_WORDS.has(word)),
  };
}

/** The words of a party name or caption side that identify someone, in order. */
function distinctiveTokens(text: string): string[] {
  return nameForm(text).distinctive;
}

/**
 * A case name reduced to the words the matcher compares, as in "garcia v.
 * noem". Cases that share one look the same to the matcher and to the
 * confirming model, so a decline holds for every case with that name.
 */
export function comparableName(caption: string): string {
  const sides = captionSides(caption) ?? [caption];
  return sides.map((side) => distinctiveTokens(side).join(" ")).join(" v. ");
}

/**
 * The two sides of "A v. B". A case title keeps the order of the original
 * lawsuit, on appeal too, so the first side is whoever sued. Null for a title
 * with no "v.", such as "In re: Eaves".
 */
export function captionSides(caption: string): [string, string] | null {
  const split = /\s+v(?:s)?\.?\s+/i.exec(caption);
  if (!split) return null;
  const first = caption.slice(0, split.index).trim();
  const second = caption.slice(split.index + split[0].length).trim();
  return first && second ? [first, second] : null;
}

function containsRun(tokens: readonly string[], run: readonly string[]) {
  for (let start = 0; start <= tokens.length - run.length; start++) {
    if (run.every((word, offset) => tokens[start + offset] === word))
      return true;
  }
  return false;
}

/** A name this long is specific enough to be looked for inside a longer one. */
const MIN_PHRASE_WORDS = 3;

/**
 * Whether a caption side names this party. A short name must be the whole
 * side: "California" is "State of California et al" and is not "California
 * Coalition for Women Prisoners". A longer one may sit inside it: "State of
 * California" is in "The People of the State of California ex rel. Bonta".
 */
function sideNames(side: NameForm, name: NameForm): boolean {
  if (
    side.distinctive.length === name.distinctive.length &&
    containsRun(side.distinctive, name.distinctive)
  )
    return true;
  return (
    name.phrase.length >= MIN_PHRASE_WORDS &&
    containsRun(side.phrase, name.phrase)
  );
}

type Side = CourtNewsLeadParty["side"];

/** Every way a story's parties on one side might be written, that could pick out a case. */
function partyNames(
  parties: readonly CourtNewsLeadParty[],
  side: Side,
  only: "anyone" | "not-federal" = "anyone",
): NameForm[] {
  return parties
    .filter(
      (party) =>
        party.side === side && !(only === "not-federal" && party.federal),
    )
    .flatMap((party) => [party.name, ...party.captionNames])
    .map(nameForm)
    .filter((name) => name.distinctive.length > 0);
}

const isFederal = (parties: readonly CourtNewsLeadParty[], side: Side) =>
  parties.some((party) => party.side === side && party.federal);

const other = (side: Side): Side =>
  side === "challenger" ? "defendant" : "challenger";

const SIDES = ["challenger", "defendant"] as const satisfies readonly Side[];

/**
 * Whether any caption could match these parties. A story that names one side
 * only, or only sides too common to pick out a case, can never be matched and
 * is not worth keeping.
 */
export function canMatchACaption(
  parties: readonly CourtNewsLeadParty[],
): boolean {
  return (
    SIDES.every((side) => partyNames(parties, side).length > 0) ||
    SIDES.some(
      (side) =>
        partyNames(parties, side, "not-federal").length > 0 &&
        isFederal(parties, other(side)),
    )
  );
}

export type CaptionMatch =
  /** A named party from each side of the story is on opposite sides of the caption. */
  | { strength: "both-sides" }
  /**
   * The story is a dispute with the federal government, and the party that is
   * not the government is on its side of the caption. The government's side
   * can be written as any department or official, so it is not compared.
   */
  | {
      strength: "one-side";
      /** The side of the caption that names the story's party. */
      side: Side;
      otherSideLooksFederal: boolean;
    };

/** Whether a caption could be the case a story is about, and how surely. */
export function matchCaption(
  parties: readonly CourtNewsLeadParty[],
  caption: string,
): CaptionMatch | null {
  const sides = captionSides(caption);
  if (!sides) return null;
  const captionSide = {
    challenger: nameForm(sides[0]),
    defendant: nameForm(sides[1]),
  };
  const named = (names: NameForm[], side: Side) =>
    names.some((name) => sideNames(captionSide[side], name));

  // A headline can have who sued whom backwards, so a name from each side on
  // opposite sides counts in either order.
  const challengers = partyNames(parties, "challenger");
  const defendants = partyNames(parties, "defendant");
  if (
    (named(challengers, "challenger") && named(defendants, "defendant")) ||
    (named(challengers, "defendant") && named(defendants, "challenger"))
  )
    return { strength: "both-sides" };

  // One name alone must be on its own side of the caption.
  for (const side of SIDES) {
    if (
      isFederal(parties, other(side)) &&
      named(partyNames(parties, side, "not-federal"), side)
    )
      return {
        strength: "one-side",
        side,
        otherSideLooksFederal:
          caseParties(caption)?.[SIDES.indexOf(other(side))] === "federal",
      };
  }
  return null;
}

/**
 * The name a declined candidate is remembered by. A case matched on both sides
 * is remembered by its comparable name. A case matched on the story's one
 * named party is remembered by that party against the government, because the
 * matcher never compared the government's side: `Garcia v. ICE`, `Garcia v.
 * Immigration Custom Enforcement` and `Garcia v. Lyons` are all `garcia v.
 * <federal>`.
 */
export function declineKey({ feedCase, match }: MatchCandidate): string {
  if (match.strength === "both-sides") return comparableName(feedCase.caption);
  const side = captionSides(feedCase.caption)?.[SIDES.indexOf(match.side)];
  const named = distinctiveTokens(side ?? "").join(" ");
  return match.side === "challenger"
    ? `${named} v. <federal>`
    : `<federal> v. ${named}`;
}

const CRIMINAL_DOCKET = /-(cr|mj)-/i;

/** Most cases a model is asked to choose between for one story. */
export const MAX_CONFIRM_CANDIDATES = 8;

export interface MatchCandidate {
  feedCase: CaseCandidate;
  match: CaptionMatch;
}

function rank({ match }: MatchCandidate): number {
  if (match.strength === "both-sides") return 2;
  return match.otherSideLooksFederal ? 1 : 0;
}

/**
 * Feed cases indexed by the distinctive words of their captions, so a story
 * is compared only with the cases that share a word with one of its parties.
 */
export class FeedCaseIndex {
  private readonly byToken = new Map<string, CaseCandidate[]>();

  constructor(cases: readonly CaseCandidate[]) {
    for (const feedCase of cases) {
      // News leads are civil by construction.
      if (CRIMINAL_DOCKET.test(feedCase.caseNumber)) continue;
      for (const token of new Set(distinctiveTokens(feedCase.caption))) {
        const list = this.byToken.get(token);
        if (list) list.push(feedCase);
        else this.byToken.set(token, [feedCase]);
      }
    }
  }

  /** The cases a story could be about, surest and newest first. */
  candidatesFor(
    parties: readonly CourtNewsLeadParty[],
    limit = MAX_CONFIRM_CANDIDATES,
  ): MatchCandidate[] {
    const firstWords = new Set(
      SIDES.flatMap((side) => partyNames(parties, side)).flatMap((name) =>
        name.distinctive.slice(0, 1),
      ),
    );
    const seen = new Set<CaseCandidate>();
    const candidates: MatchCandidate[] = [];
    for (const word of firstWords) {
      for (const feedCase of this.byToken.get(word) ?? []) {
        if (seen.has(feedCase)) continue;
        seen.add(feedCase);
        const match = matchCaption(parties, feedCase.caption);
        if (match) candidates.push({ feedCase, match });
      }
    }
    return candidates
      .sort(
        (a, b) =>
          rank(b) - rank(a) ||
          b.feedCase.latestAt.valueOf() - a.feedCase.latestAt.valueOf() ||
          a.feedCase.caseNumber.localeCompare(b.feedCase.caseNumber),
      )
      .slice(0, limit);
  }
}
