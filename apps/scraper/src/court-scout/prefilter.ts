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
   * state or an advocacy group. A routine immigration category never claims
   * its case.
   */
  | "public"
  /** A state officer such as an attorney general, named in many prisoner and immigration petitions. */
  | "state-officer"
  /**
   * A government, group or company on one side and the federal government on
   * the other, read from the same parties that rank the case.
   */
  | FederalFight;

type FederalFight = "public-v-federal" | "organization-v-federal";

interface InterestSignal {
  id: string;
  kind: SignalKind;
  pattern: RegExp;
}

// "Washington" alone is more often a person than the state.
const STATE_NAMES =
  "alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawai.?i|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington state|west virginia|wisconsin|wyoming|puerto rico|guam";

// Cities that are rarely a person's surname.
const CITY_NAMES =
  "los angeles|san francisco|san diego|san jose|oakland|sacramento|santa clara|chicago|evanston|boston|new york city|portland|seattle|denver|philadelphia|pittsburgh|baltimore|san antonio|minneapolis|st\\.? paul|detroit|atlanta|newark|providence|albuquerque|milwaukee|nashville|new orleans|miami|cleveland|tucson|las vegas";

// Cabinet-level officers sued in their own names. Each appears in the feeds
// as the whole defendant, as in "State of Oregon v. Bessent et al". Captions
// keep the officer named when the suit was filed, hence Becerra.
const OFFICERS =
  "noem|mullin|bondi|blanche|rubio|bessent|hegseth|burgum|rollins|lutnick|kennedy|turner|duffy|wright|mcmahon|zeldin|vought|oz|becerra";
// The officer is the whole party, so "Wright National Flood Insurance" and
// "Kennedy Mart" are not the government.
const OFFICER_PARTY = new RegExp(
  `^(?:secretary\\s+)?(?:[a-z.]+\\s+){0,2}(?:${OFFICERS})(?:,?\\s+jr\\.?)?(?:,?\\s+et,?\\s*al\\.?)?(?:\\s*\\([^)]*\\))?$`,
  "i",
);

// Immigration agencies are federal parties but not interest signals: people
// sue them one at a time, by the thousand, so a person's suit needs a court
// ruling while a group's or a government's is a fight with the government.
// Their secretaries, Noem and Mullin, are federal only as the whole defendant.
const IMMIGRATION_AGENCY =
  /\bhomeland\s+security\b|\bdhs\b|\bv\.?\s+(the\s+)?(u\.?s\.?\s+)?ice(?=\s*(,|\(|$|et al))|\bexecutive office for immigration review\b|\beoir\b|\bimmigration court\b|\bimmigration\s+(and|&)\s+customs?\s+enforcement\b|\bcustoms\s+(and|&)\s+border\s+protection\b|\bcbp\b|\bcitizenship\s+(and|&)\s+immigration\b|\buscis\b|\b(u\.?s\.?|united states)\s+customs\b/i;
// Words a business is rarely named with, so a group keeps its rank even when
// it is incorporated, as in "Catholic Legal Immigration Network, Inc.".
const GROUP_WORDS =
  "foundation|project|coalition|alliance|institute|initiative|association|council|network|society|league|union|church|committee|federation|organization|university|college|tribe|nation|watch|oversight|legal (?:services|aid)|party|advocacy|equality|cause|\\w+ lives matter|matters|\\w+keeper|[a-z]+s (?:united )?for";
const COMPANY_WORDS =
  "llc|l\\.l\\.c|corp|corporation|company|companies|co|ltd|limited|l\\.?p|l\\.?l\\.?p|p\\.?l\\.?l\\.?c|plc|hospital|medical center|pharma(?:ceuticals?)?|insurance";
// Either a group or a business; the name alone does not say which. Groups
// incorporate too, as in "Gun Owners of America, Inc.", so a bare "Inc." is
// one of these.
const ORGANIZATION_WORDS =
  "inc|incorporated|partnership|firm|club|fund|trust|partners|group|school|board|center|authority";
const NOT_IMMIGRATION = "(?!\\s+of\\s+homeland)";

const ADVOCACY_GROUPS =
  "aclu|american civil liberties|sierra club|planned parenthood|public citizen|earthjustice|natural resources defense council|nrdc|naacp|citizens for responsibility|crew|raices|make the road|league of women voters|southern poverty law center|lawyers'? committee|democracy forward|american oversight|judicial watch|protect democracy|center for biological diversity|environmental defense fund|electronic frontier foundation|brennan center|knight first amendment|national immigration (?:law center|project)|american immigration council|tps alliance|haitian bridge alliance|immigrant defenders|al otro lado|project on government oversight|human rights (?:watch|first)|amnesty international";
const UNIVERSITIES =
  "university|college|harvard|aaup|american association of university professors";
const UNIONS =
  "afl-cio|united farm workers|seiu|afscme|afge|nteu|teamsters|united auto workers|service employees|federation of (?:teachers|government employees|labor)|(?:labor|workers'?|employees'?|teachers'?|nurses'?) union|national education association|aaup";
// Newsrooms, including the companies that own them, as in "WP Company LLC"
// for the Washington Post.
const PRESS =
  "(?:press|headline) club|reporters committee|journalists|new york times|associated press|washington post|wp company|bloomberg l\\.?p|american broadcasting companies|guardian news|national review|insider, inc|news media|press (?:association|freedom)|national public radio|npr|dow jones|news(?:paper)? guild";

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
      /\b(ferc|fcc|ftc|epa|fda|nlrb|cfpb|fema|fbi|doj)\b|\bfederal (energy|communications|trade|election|reserve|aviation|emergency|deposit|bureau)\b|\b(environmental protection agency|national security agency|central intelligence agency|securities and exchange commission|national labor relations board|consumer financial protection bureau|nuclear regulatory commission|food and drug administration|internal revenue service|bureau of (prisons|land management)|small business administration|national marine fisheries service)\b/i,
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
    id: "advocacy-group",
    kind: "public",
    pattern: new RegExp(`\\b(?:${ADVOCACY_GROUPS})\\b|^casa\\b`, "i"),
  },
  {
    id: "attorney-general",
    kind: "state-officer",
    pattern: /\battorney general\b/i,
  },
];

/** Who one side of a case is, as far as its name in the caption tells. */
export type PartyKind =
  | "federal"
  | "public"
  /** A group, or a name that could be a group or a business. */
  | "organization"
  /** A business, ranked below groups when it fights the government. */
  | "company"
  | "person";

const AND = "(?:and|&)";
// Federal bodies captions name without "United States" in front. Each must be
// the whole party, so "California Department of Justice" and "Department of
// State Hospitals" stay a state's.
const FEDERAL_BODIES = [
  `(?:department|dept\\.?) of (?:the )?(?:justice|state|commerce|homeland security|defense|war|labor|education|energy|interior|agriculture|treasury|transportation|veterans'? (?:affairs|administration)|health ${AND} human services|housing ${AND} urban development|army|navy|air force)`,
  `health ${AND} human services`,
  `national archives(?: ${AND} records administration)?`,
  `office of (?:management ${AND} budget|personnel management|(?:the )?director of national intelligence|(?:the )?inspector general)`,
  "executive office (?:of the president|for (?:united states|u\\.?s\\.?) attorneys|for immigration review)",
  "(?:transportation security|social security|drug enforcement|national nuclear security|small business|general services|federal (?:highway|transit|railroad|motor carrier safety|aviation)) administration",
  "social security",
  `occupational safety ${AND} health (?:review commission|administration)`,
  "merit systems protection board",
  "equal employment opportunity commission",
  "commodity futures trading commission",
  "national (?:park service|capital planning commission|mediation board|institutes of health)",
  `(?:fish ${AND} wildlife|forest|postal) service`,
  "federal (?:emergency management|housing finance) agency",
  "defense (?:intelligence|health|logistics) agency",
  `centers for (?:medicare ${AND} medicaid services|disease control(?: ${AND} prevention)?)`,
  // Acronyms, vowelless ones included, so "MSPB" is not read as a group.
  "hhs|dhhs|dhs|doj|dod|dol|hud|usda|ssa|opm|omb|odni|tsa|fema|osha|oshrc|mspb|eeoc|dea|irs|nara|gsa|nih|cms|usps|usaid",
].join("|");
const FEDERAL_BODY = `^(?:the )?(?:(?:acting )?(?:commissioner|secretary|director|administrator),? (?:of )?(?:the )?)?(?:(?:united states|u\\.?s\\.?) )?(?:${FEDERAL_BODIES})(?:,? (?:${FEDERAL_BODIES}))?(?: \\([a-z]+\\))?(?:,? et al\\.?)?$`;

const FEDERAL_NAME = new RegExp(
  [
    ...INTEREST_SIGNALS.filter(({ kind }) => kind === "official").map(
      ({ pattern }) => pattern.source,
    ),
    IMMIGRATION_AGENCY.source,
    FEDERAL_BODY,
    "^(?:the\\s+)?(?:u\\.?s\\.?\\s+)?ice(?:,?\\s+et\\s+al\\.?)?$",
    // "U.S. Bank" and "United States Fire Insurance Company" are companies.
    "^(?:the\\s+)?(?:united\\s+states|u\\.?s\\.?a?\\.?)(?=[\\s,]|$)(?!.*\\b(?:inc|llc|corp|corporation|co|company|ltd|bank|insurance|association|l\\.?p)\\b)",
  ].join("|"),
  "i",
);
const PUBLIC_NAME = new RegExp(
  [
    "^(?:the\\s+)?(?:state|commonwealth|people)\\s+of\\b",
    // "Kansas, State of" or "Department of Education, State of Hawaii".
    ",\\s*(?:state|commonwealth)\\s+of\\b",
    `^(?:the\\s+)?(?:${STATE_NAMES}|${CITY_NAMES})(?:,?\\s+et\\s+al\\.?)?$`,
    "\\b(?:city|county|town|village|borough|township|parish)(?:\\s+and\\s+county)?\\s+of\\b",
    "\\b(?:transit|transportation)\\s+authority|\\bboard\\s+of\\s+education|\\bschool\\s+(?:district|board)|\\bpublic\\s+schools\\b",
    "^(?:the\\s+)?[a-z. ]+\\s(?:county|city)\\b(?:,[a-z ]+)?(?:,?\\s+et\\s+al\\.?)?$",
    `\\b(?:${ADVOCACY_GROUPS}|${UNIVERSITIES}|${UNIONS}|${PRESS})\\b`,
    // Tribal governments.
    "\\b(?:tribes?|band of [a-z ]+ indians|indian community|pueblo of)\\b",
    "^casa\\b",
  ].join("|"),
  "i",
);
const GROUP_NAME = new RegExp(`\\b(?:${GROUP_WORDS})\\b`, "i");
const COMPANY_NAME = new RegExp(
  // A professional corporation's "P.C." only at the end: "(PC)" in front
  // marks a prisoner's civil rights suit.
  `\\b(?:${COMPANY_WORDS})\\b|,\\s*p\\.?c\\.?(?:,?\\s+et\\s+al\\.?)?$`,
  "i",
);
const ORGANIZATION_NAME = new RegExp(
  [
    `\\b(?:${ORGANIZATION_WORDS})\\b`,
    // Firms joined by "&", as in "Deloitte & Touche".
    "\\w\\s*&\\s*\\w",
    // An acronym no name could be, as in "DSCC".
    "^[b-df-hj-np-tv-xz]{3,}(?:,?\\s+et\\s+al\\.?)?$",
    // A group named for its state, as in "CLEANAIRE NC".
    "[a-z]\\s+(?:ak|az|ar|ca|co|ct|de|fl|ga|hi|id|il|ia|ks|ky|mi|mn|ms|mo|mt|ne|nv|nh|nj|nm|ny|nc|nd|oh|ok|ri|sc|sd|tn|tx|ut|vt|va|wa|wv|wi|wy|dc|d\\.c\\.)(?:,?\\s+et\\s+al\\.?)?$",
  ].join("|"),
  "i",
);

function partyKind(party: string): PartyKind {
  const name = party.trim().replace(/\s+/g, " ");
  if (FEDERAL_NAME.test(name)) return "federal";
  if (PUBLIC_NAME.test(name)) return "public";
  if (GROUP_NAME.test(name)) return "organization";
  if (COMPANY_NAME.test(name)) return "company";
  if (ORGANIZATION_NAME.test(name)) return "organization";
  return "person";
}

/** The two sides of "A v. B", or nothing for "In re: A". */
export function caseParties(
  caption: string,
): readonly [PartyKind, PartyKind] | undefined {
  // "In re: Motions ... Pursuant to Barrett v. USA" cites a case; it is not one.
  if (/^(?:\([^)]*\)\s*)*in\s+re\b/i.test(caption.trim())) return undefined;
  const [first, second] = caption.trim().split(/\s+vs?\.?\s+/i, 2);
  if (!first || !second) return undefined;
  const plaintiff = partyKind(first);
  // A cabinet officer is sued, not suing, and "USA v. Turner" is a
  // prosecution of a person named Turner.
  const defendant =
    plaintiff !== "federal" && OFFICER_PARTY.test(second)
      ? "federal"
      : partyKind(second);
  return [plaintiff, defendant];
}

/** Which side of a suit against the federal government the other party is on. */
function federalFight(caption: string): FederalFight | undefined {
  const parties = caseParties(caption);
  if (!parties?.includes("federal")) return undefined;
  const other = parties[0] === "federal" ? parties[1] : parties[0];
  if (other === "public") return "public-v-federal";
  if (other === "organization" || other === "company")
    return "organization-v-federal";
  return undefined;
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
    yieldsTo: ["public-v-federal", "organization-v-federal"],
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
    yieldsTo: ["public", "public-v-federal"],
  },
  {
    id: "immigration-mandamus",
    matches: {
      entryTypes: /mandamus/i,
      caption: IMMIGRATION_RESPONDENT,
    },
    yieldsTo: ["public", "public-v-federal"],
  },
  {
    id: "immigration-petition-for-review",
    matches: {
      caseNumber: /^\d{2}-\d+$/,
      caption:
        /\bv\.? (the )?(acting )?attorney general( of the)?( united states( of america)?| usa| u\.s\.a?\.?)?[\s,]*(et al\.?)?$/i,
    },
    yieldsTo: ["public", "public-v-federal"],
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
    yieldsTo: ["public-v-federal", "organization-v-federal"],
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

function matchedSignals(caption: string): { id: string; kind: SignalKind }[] {
  const fight = federalFight(caption);
  return [
    ...INTEREST_SIGNALS.filter(({ pattern }) => pattern.test(caption)),
    ...(fight ? [{ id: fight, kind: fight }] : []),
  ];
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
  ["company", "federal"],
  ["public", "public"],
  ["public", "organization"],
  ["public", "company"],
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
