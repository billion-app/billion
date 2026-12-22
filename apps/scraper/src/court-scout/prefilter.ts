import type { CaseCandidate } from "./candidates.js";

/**
 * What the model never has to read. A case reaches it only if it has taken a
 * major step or its caption names a party readers care about, and no routine
 * category claims it first. Captions are the only evidence, so these are
 * patterns over the caption and the docket number.
 */

export type SignalKind =
  /** A federal department, agency or officeholder. */
  | "official"
  /**
   * A party that is almost never in a routine filing: the United States, a
   * state, a city or county, an advocacy group, a university, a union or a
   * press organization. A routine immigration category never claims its case.
   */
  | "public"
  /** A state officer such as an attorney general, named in many prisoner and immigration petitions. */
  | "state-officer";

interface InterestSignal {
  id: string;
  kind: SignalKind;
  pattern: RegExp;
  /** The signal counts only when the caption also matches this. */
  onlyWith?: RegExp;
}

/** Matches when one of `names` appears before the " v. " that ends the first party. */
const firstParty = (names: string) =>
  new RegExp(`^(?:(?!\\bv\\.?\\s).)*?\\b(?:${names})\\b`, "i");

/** Matches when the first or second party is exactly one of `names`. */
const wholeParty = (names: string) =>
  new RegExp(
    `(?:^|\\bv\\.?\\s+)(?:the\\s+)?(?:${names})(?:,?\\s+et\\s+al\\.?)?(?=\\s*(?:,|\\(|$|\\bv\\.?\\s))`,
    "i",
  );

// "Washington" alone is more often a person than the state.
const STATE_NAMES =
  "alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawai.?i|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington state|west virginia|wisconsin|wyoming|puerto rico|guam";

// Cities that are rarely a person's surname.
const CITY_NAMES =
  "los angeles|san francisco|san diego|san jose|oakland|sacramento|santa clara|chicago|evanston|boston|new york city|portland|seattle|denver|philadelphia|pittsburgh|baltimore|san antonio|minneapolis|st\\.? paul|detroit|atlanta|newark|providence|albuquerque|milwaukee|nashville|new orleans|miami|cleveland|tucson|las vegas";

/** A state, city or county named as a whole party, or a city or county suing. */
const STATE_OR_LOCAL = new RegExp(
  [
    wholeParty(`(?:state of )?(?:${STATE_NAMES})`).source,
    firstParty(
      "(?:city|county|town|village|borough|township|parish)(?: and county)? of",
    ).source,
    `^(?:the )?(?:city (?:and county )?of )?(?:${CITY_NAMES})(?:,? et al\\.?)?\\s+v\\.?\\s`,
    `^(?:the )?[a-z. ]+ (?:county|city)\\b(?:,[a-z ]+)?(?:,? et al\\.?)?\\s+v\\.?\\s`,
  ].join("|"),
  "i",
);

// Cabinet-level officers sued in their own names. Each appears in the feeds
// as the whole defendant, as in "State of Oregon v. Bessent et al". Captions
// keep the officer named when the suit was filed, hence Becerra.
const OFFICERS =
  "noem|mullin|bondi|blanche|rubio|bessent|hegseth|burgum|rollins|lutnick|kennedy|turner|duffy|wright|mcmahon|zeldin|vought|oz|becerra";
// The officer is the whole party, so "Wright National Flood Insurance" and
// "Kennedy Mart" are not the government.
const OFFICER_PARTY = `(?:secretary\\s+)?(?:[a-z.]+\\s+){0,2}(?:${OFFICERS})(?:,?\\s+jr\\.?)?(?:,?\\s+et\\s+al\\.?)?`;

// Cities, universities, unions and the press sue each other and private
// companies every day; such a suit is news when the other side is federal.
const FEDERAL_OPPONENT = new RegExp(
  `\\bv\\.?\\s.*\\b(?:united states|u\\.s|usa|federal|department|dept|agency|administration|bureau|commission|secretary|attorney general|trump|president|noem|mullin|bondi|dhs|ice|uscis|homeland|immigration|customs)\\b|\\bv\\.?\\s+${OFFICER_PARTY}\\s*$`,
  "i",
);

// Immigration agencies are sued by people one at a time, by the thousand, so
// naming one counts only when an organization or government brings the suit.
const IMMIGRATION_AGENCY =
  /\bhomeland\s+security\b|\bdhs\b|\bv\.?\s+(the\s+)?(u\.?s\.?\s+)?ice(?=\s*(,|\(|$|et al))|\bnoem\b|\bmullin\b|\bexecutive office for immigration review\b|\beoir\b|\bimmigration court\b|\bimmigration\s+(and|&)\s+customs?\s+enforcement\b|\bcustoms\s+(and|&)\s+border\s+protection\b|\bcbp\b|\bcitizenship\s+(and|&)\s+immigration\b|\buscis\b|\b(u\.?s\.?|united states)\s+customs\b/i;
const ORGANIZATION_WORDS =
  "inc|llc|l\\.l\\.c|corp|corporation|company|ltd|l\\.?p|foundation|project|coalition|alliance|institute|initiative|association|council|network|society|league|union|church|committee|club|federation|organization|fund|trust|partners|group|university|college|school|board|tribe|nation|watch|oversight|center|legal (?:services|aid)|co|party|authority|advocacy|[a-z]+s (?:united )?for";
const ORGANIZATION_PARTY = new RegExp(
  `${firstParty(`${ORGANIZATION_WORDS}|state|commonwealth`).source}|${STATE_OR_LOCAL.source}`,
  "i",
);
const NOT_IMMIGRATION = "(?!\\s+of\\s+homeland)";

const ADVOCACY_GROUPS =
  "aclu|american civil liberties|sierra club|planned parenthood|public citizen|earthjustice|natural resources defense council|nrdc|naacp|citizens for responsibility|crew|raices|make the road|league of women voters|southern poverty law center|lawyers'? committee|democracy forward|american oversight|judicial watch|protect democracy|center for biological diversity|environmental defense fund|electronic frontier foundation|brennan center|knight first amendment|national immigration (?:law center|project)|american immigration council|tps alliance|haitian bridge alliance|immigrant defenders|al otro lado|project on government oversight|human rights (?:watch|first)|amnesty international";
const UNIVERSITIES =
  "university|college|harvard|aaup|american association of university professors";
const UNIONS =
  "afl-cio|united farm workers|seiu|afscme|afge|nteu|teamsters|united auto workers|service employees|federation of (?:teachers|government employees|labor)|(?:labor|workers'?|employees'?|teachers'?|nurses'?) union|national education association|aaup";
const PRESS =
  "(?:press|headline) club|reporters committee|journalists|new york times|associated press|washington post|news media|press (?:association|freedom)|national public radio|npr|dow jones|news(?:paper)? guild";

export const INTEREST_SIGNALS: readonly InterestSignal[] = [
  {
    id: "president",
    kind: "official",
    pattern:
      /\btrump\b|\bbiden\b|\bwhite house\b|president of the united states|executive office of the president/i,
  },
  {
    id: "us-department",
    kind: "official",
    // "Department of Education" or "of Labor" also names a city or state
    // agency, so those need "U.S." in front.
    pattern: new RegExp(
      `\\bu\\.?s\\.? (department|dept)\\b${NOT_IMMIGRATION}|\\bdepartment of (defense|war|the interior|the treasury|veterans affairs|housing and urban development|health and human services)\\b`,
      "i",
    ),
  },
  {
    id: "cabinet-secretary",
    kind: "official",
    pattern:
      /\bsecretary of (defense|war|the (treasury|interior|army|navy|air force)|veterans|health|energy|commerce|transportation|agriculture)\b/i,
  },
  {
    id: "us-agency",
    kind: "official",
    pattern: new RegExp(
      `\\bu\\.?s\\.? (attorney|forest|army|navy|air force|postal|patent|fish|marshals?|secret service|coast guard|trade)\\b|\\bunited states (postal|army|navy|air force|marshals|secret service|coast guard|patent|department\\b${NOT_IMMIGRATION})`,
      "i",
    ),
  },
  {
    id: "named-agency",
    kind: "official",
    pattern:
      /\b(ferc|fcc|ftc|epa|fda|nlrb|cfpb|fema|fbi|doj)\b|\bfederal (energy|communications|trade|election|reserve|aviation|emergency|deposit|bureau)\b|\b(environmental protection agency|national security agency|central intelligence agency|securities and exchange commission|national labor relations board|consumer financial protection bureau|nuclear regulatory commission|food and drug administration|internal revenue service|bureau of (prisons|land management))\b/i,
  },
  {
    id: "immigration-agency",
    kind: "official",
    pattern: IMMIGRATION_AGENCY,
    onlyWith: ORGANIZATION_PARTY,
  },
  {
    id: "congress",
    kind: "official",
    pattern:
      /\b(house of representatives|united states senate|u\.s\. senate|library of congress)\b/i,
  },
  {
    id: "united-states",
    kind: "public",
    // The whole party name, so "United States Fire Insurance Company" is not
    // the government.
    pattern:
      /(^|\bv\.? )(the )?united states( of america)?(?= *(,|\(|$|et al|ex rel|v\b|and\b|for\b|government\b))|^usa v\b|\bv\.? usa$/i,
  },
  {
    id: "state",
    kind: "public",
    pattern:
      /(?<!united )\bstates? of (?!america)[a-z]|\bcommonwealth of\b|\bpeople of the state\b/i,
  },
  {
    id: "state-or-local-government",
    kind: "public",
    pattern: STATE_OR_LOCAL,
    onlyWith: FEDERAL_OPPONENT,
  },
  {
    id: "advocacy-group",
    kind: "public",
    pattern: new RegExp(`\\b(?:${ADVOCACY_GROUPS})\\b|^casa\\b`, "i"),
  },
  {
    id: "university",
    kind: "public",
    pattern: firstParty(UNIVERSITIES),
    onlyWith: FEDERAL_OPPONENT,
  },
  {
    id: "union",
    kind: "public",
    pattern: firstParty(UNIONS),
    onlyWith: FEDERAL_OPPONENT,
  },
  {
    id: "press",
    kind: "public",
    pattern: firstParty(PRESS),
    onlyWith: FEDERAL_OPPONENT,
  },
  {
    id: "attorney-general",
    kind: "state-officer",
    pattern: /\battorney general\b/i,
  },
];

/** Who one side of a case is, as far as its name in the caption tells. */
export type PartyKind = "federal" | "public" | "organization" | "person";

const FEDERAL_NAME = new RegExp(
  [
    ...INTEREST_SIGNALS.filter(({ kind }) => kind === "official").map(
      ({ pattern }) => pattern.source,
    ),
    // "U.S. Bank" and "United States Fire Insurance Company" are companies.
    "^(?:the\\s+)?(?:united\\s+states|u\\.?s\\.?a?\\.?)(?=[\\s,]|$)(?!.*\\b(?:inc|llc|corp|corporation|co|company|ltd|bank|insurance|association|l\\.?p)\\b)",
    `^${OFFICER_PARTY}$`,
  ].join("|"),
  "i",
);
const PUBLIC_NAME = new RegExp(
  [
    "^(?:the\\s+)?(?:state|commonwealth|people)\\s+of\\b",
    `^(?:the\\s+)?(?:${STATE_NAMES}|${CITY_NAMES})(?:,?\\s+et\\s+al\\.?)?$`,
    "\\b(?:city|county|town|village|borough|township|parish)(?:\\s+and\\s+county)?\\s+of\\b",
    "^(?:the\\s+)?[a-z. ]+\\s(?:county|city)\\b(?:,[a-z ]+)?(?:,?\\s+et\\s+al\\.?)?$",
    `\\b(?:${ADVOCACY_GROUPS}|${UNIVERSITIES}|${UNIONS}|${PRESS})\\b`,
    // Tribal governments.
    "\\b(?:tribes?|band of [a-z ]+ indians|indian community|pueblo of)\\b",
    "^casa\\b",
  ].join("|"),
  "i",
);
const ORGANIZATION_NAME = new RegExp(`\\b(?:${ORGANIZATION_WORDS})\\b`, "i");

function partyKind(name: string): PartyKind {
  if (FEDERAL_NAME.test(name)) return "federal";
  if (PUBLIC_NAME.test(name)) return "public";
  if (ORGANIZATION_NAME.test(name)) return "organization";
  return "person";
}

/** The two sides of "A v. B", or nothing for "In re: A". */
export function caseParties(
  caption: string,
): readonly [PartyKind, PartyKind] | undefined {
  const [first, second] = caption.trim().split(/\s+vs?\.?\s+/i, 2);
  return first && second ? [partyKind(first), partyKind(second)] : undefined;
}

type ExclusionField =
  | "caption"
  | "caseNumber"
  | "courtCode"
  | "entryTypes"
  /** Each side's kind, as in "federal v. person". */
  | "parties";

interface RoutineExclusion {
  id: string;
  /** Every pattern must match the case for the rule to claim it. */
  matches: Partial<Record<ExclusionField, RegExp>>;
  /** A case naming a party of one of these kinds stays in. */
  yieldsTo: readonly SignalKind[];
}

// The DHS secretary and the immigration agencies, as habeas petitions and
// visa-delay suits name them. Not the Attorney General: every kind of case
// names the AG.
const IMMIGRATION_RESPONDENT =
  /\b(ice|dhs|immigration|customs enforcement|homeland security|field office director|uscis|noem|mullin)\b/i;

export const ROUTINE_EXCLUSIONS: readonly RoutineExclusion[] = [
  {
    id: "criminal-prosecution",
    matches: { caseNumber: /-(cr|mj)-/i },
    yieldsTo: ["official"],
  },
  {
    // Appeals dockets carry no "-cr-", so a criminal appeal shows only as the
    // United States against a person at a court of appeals.
    id: "criminal-appeal",
    matches: {
      courtCode: /^ca(\d+|dc|fc)$/i,
      caption:
        /^(the\s+)?(united\s+states|u\.?s\.?a?\.?)(\s+of\s+america)?\s+v\.?\s/i,
      parties: /^federal v\. person$/,
    },
    yieldsTo: [],
  },
  {
    id: "pension-fund-collection",
    matches: {
      caption:
        /\b(pension|welfare|annuity|vacation|apprentice\w*|training|benefit|health) (and \w+ )?(trust )?funds?\b|\btrustees of\b/i,
    },
    yieldsTo: ["official"],
  },
  {
    id: "prisoner-habeas",
    matches: {
      caption:
        /^\s*\(\s*(ps\s*)?hc\s*\)|\bv\.? (warden|superintendent|sheriff)\b|\bdepartment of corrections\b|\bbureau of prisons\b/i,
    },
    yieldsTo: [],
  },
  {
    id: "habeas-docket",
    matches: { caseNumber: /-hc-/i },
    yieldsTo: [],
  },
  {
    id: "immigration-habeas",
    matches: {
      entryTypes: /habeas|\b2241\b/i,
      caption: IMMIGRATION_RESPONDENT,
    },
    yieldsTo: ["public"],
  },
  {
    id: "immigration-mandamus",
    matches: {
      entryTypes: /mandamus/i,
      caption: IMMIGRATION_RESPONDENT,
    },
    yieldsTo: ["public"],
  },
  {
    id: "immigration-petition-for-review",
    matches: {
      caseNumber: /^\d{2}-\d+$/,
      caption:
        /\bv\.? (the )?(acting )?attorney general( of the)?( united states( of america)?| usa| u\.s\.a?\.?)?[\s,]*(et al\.?)?$/i,
    },
    yieldsTo: ["public"],
  },
  {
    id: "forfeiture-or-condemnation",
    matches: {
      caption:
        /^(the )?united states( of america)? v\.? .*(\$\d|\bcurrency\b|\bacres of land\b|\busdt\b|\breal property\b)|^(the )?united states( of america)? v\.? (one|two|three|approximately|\d)\b/i,
    },
    yieldsTo: [],
  },
  {
    id: "benefits-appeal",
    matches: {
      caption:
        /commissioner of social security|social security administration/i,
    },
    yieldsTo: [],
  },
];

export type PrefilterVerdict =
  | { keep: true; via: readonly string[] }
  | { keep: false; because: string };

type PrefilterInput = Pick<
  CaseCandidate,
  "caption" | "caseNumber" | "courtCode" | "entryTypes" | "hasMajorStep"
>;

function exclusionText(
  candidate: PrefilterInput,
  field: ExclusionField,
): string {
  switch (field) {
    case "entryTypes":
      return candidate.entryTypes.map(({ name }) => name).join("\n");
    case "parties":
      return caseParties(candidate.caption)?.join(" v. ") ?? "";
    default:
      return candidate[field];
  }
}

export function matchedSignals(caption: string): InterestSignal[] {
  return INTEREST_SIGNALS.filter(
    ({ pattern, onlyWith }) =>
      pattern.test(caption) && (!onlyWith || onlyWith.test(caption)),
  );
}

export function prefilterVerdict(candidate: PrefilterInput): PrefilterVerdict {
  const signals = matchedSignals(candidate.caption);
  const kinds = new Set(signals.map(({ kind }) => kind));
  const exclusion = ROUTINE_EXCLUSIONS.find(
    (rule) =>
      Object.entries(rule.matches).every(([field, pattern]) =>
        pattern.test(exclusionText(candidate, field as ExclusionField)),
      ) && !rule.yieldsTo.some((kind) => kinds.has(kind)),
  );
  if (exclusion) return { keep: false, because: exclusion.id };
  const via = [
    ...(candidate.hasMajorStep ? ["major-step"] : []),
    ...signals.map(({ id }) => id),
  ];
  return via.length
    ? { keep: true, via }
    : { keep: false, because: "no-signal" };
}

/**
 * Who is suing whom, most newsworthy first, in either order. A state, city,
 * group, university, union or newsroom against the federal government is the
 * fight readers follow; a person against an agency is the most common
 * federal case and the least often news.
 */
const MATCHUPS: readonly (readonly [PartyKind, PartyKind])[] = [
  ["public", "federal"],
  ["organization", "federal"],
  ["public", "public"],
  ["public", "organization"],
  ["person", "federal"],
];

/** Higher is more likely to matter; every other matchup ranks 0. */
function matchupRank(caption: string): number {
  const parties = caseParties(caption);
  if (!parties) return 0;
  const [first, second] = parties;
  const index = MATCHUPS.findIndex(
    ([a, b]) => (first === a && second === b) || (first === b && second === a),
  );
  return index === -1 ? 0 : MATCHUPS.length - index;
}

export const MAX_MODEL_CANDIDATES = 300;

/** The cases worth a model's time, best first, at most `limit`. */
export function prefilterCandidates(
  candidates: readonly CaseCandidate[],
  limit = MAX_MODEL_CANDIDATES,
): { kept: CaseCandidate[]; dropped: Map<string, number>; cut: number } {
  const dropped = new Map<string, number>();
  const passing: CaseCandidate[] = [];
  for (const candidate of candidates) {
    const verdict = prefilterVerdict(candidate);
    if (verdict.keep) passing.push(candidate);
    else dropped.set(verdict.because, (dropped.get(verdict.because) ?? 0) + 1);
  }
  passing.sort(
    (a, b) =>
      matchupRank(b.caption) - matchupRank(a.caption) ||
      Number(b.hasMajorStep) - Number(a.hasMajorStep) ||
      b.latestAt.valueOf() - a.latestAt.valueOf() ||
      a.caseNumber.localeCompare(b.caseNumber),
  );
  return {
    kept: passing.slice(0, limit),
    dropped,
    cut: Math.max(0, passing.length - limit),
  };
}
