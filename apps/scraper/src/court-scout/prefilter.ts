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
  /** The United States or a state as a party. */
  | "public";

interface InterestSignal {
  id: string;
  kind: SignalKind;
  pattern: RegExp;
}

// Names only a federal department carries. "Department of Education" or
// "of Labor" also names a city or state agency, so those need "U.S." or
// "United States" in front, which the next signal already looks for.
const FEDERAL_DEPARTMENTS =
  "defense|war|homeland security|the interior|the treasury|veterans affairs|housing and urban development|health and human services";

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
    pattern: new RegExp(
      `\\bu\\.?s\\.? (department|dept)\\b|\\bdepartment of (${FEDERAL_DEPARTMENTS})\\b`,
      "i",
    ),
  },
  {
    id: "cabinet-secretary",
    kind: "official",
    pattern:
      /\bsecretary of (homeland|defense|war|the (treasury|interior|army|navy|air force)|veterans|health|energy|commerce|transportation|agriculture)\b/i,
  },
  {
    id: "us-agency",
    kind: "official",
    pattern:
      /\bu\.?s\.? (attorney|customs|citizenship|forest|army|navy|air force|postal|patent|fish|marshals?|secret service|coast guard|trade)\b|\bunited states (postal|army|navy|air force|marshals|secret service|coast guard|department|citizenship|customs|patent)\b/i,
  },
  {
    id: "named-agency",
    kind: "official",
    pattern:
      /\b(ferc|fcc|ftc|epa|fda|nlrb|cfpb|fema|fbi|doj|dhs)\b|\bfederal (energy|communications|trade|election|reserve|aviation|emergency|deposit|bureau)\b|\b(environmental protection agency|securities and exchange commission|national labor relations board|consumer financial protection bureau|nuclear regulatory commission|food and drug administration|immigration and customs enforcement|customs and border protection|internal revenue service|bureau of (prisons|land management))\b/i,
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
      /(?<!united )\bstates? of (?!america)[a-z]|\bcommonwealth of\b|\bpeople of the state\b|\battorney general\b/i,
  },
  {
    id: "advocacy-group",
    kind: "public",
    pattern:
      /\b(aclu|american civil liberties|sierra club|planned parenthood|public citizen|earthjustice|natural resources defense council|naacp|citizens for responsibility)\b/i,
  },
];

type ExclusionField = "caption" | "caseNumber" | "entryTypes";

interface RoutineExclusion {
  id: string;
  /** Every pattern must match the case for the rule to claim it. */
  matches: Partial<Record<ExclusionField, RegExp>>;
  /** A suit that names a federal official stays in. */
  exceptWhenOfficial: boolean;
}

// Individual immigration petitions are filed by the thousand against the same
// agencies, so the agency's name alone says nothing about public interest.
const IMMIGRATION_RESPONDENT =
  /\b(ice|dhs|immigration|customs enforcement|homeland security|field office director|uscis|noem|mullin|bondi)\b/i;

// Words that mark a plaintiff as an organization, a government or a place
// rather than a person, so a suit by one of them against DHS stays in.
const STATE_NAMES =
  "alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|hampshire|jersey|mexico|york|carolina|dakota|ohio|oklahoma|oregon|pennsylvania|rhode|island|tennessee|texas|utah|vermont|virginia|washington|wisconsin|wyoming|columbia";
const NOT_A_PERSON = `the|of|for|and|inc|llc|corp|co|state|states|city|county|town|village|union|center|centre|project|coalition|league|alliance|council|association|institute|foundation|fund|network|society|action|justice|rights|civil|legal|services|american|national|united|people|workers|immigrants|immigrant|church|university|college|school|district|board|${STATE_NAMES}`;
const INDIVIDUAL_PLAINTIFF = new RegExp(
  `^(?:\\(\\w+\\)\\s*)?(?:(?!(?:${NOT_A_PERSON})\\b)[\\p{L}'.\\-,]+\\s+){1,4}?(?:\\(\\w+\\)\\s+)?(?:et al\\.?\\s+)?v\\.?\\s+(?=.*${IMMIGRATION_RESPONDENT.source})`,
  "iu",
);

export const ROUTINE_EXCLUSIONS: readonly RoutineExclusion[] = [
  {
    id: "criminal-prosecution",
    matches: { caseNumber: /-(cr|mj)-/i },
    exceptWhenOfficial: true,
  },
  {
    id: "pension-fund-collection",
    matches: {
      caption:
        /\b(pension|welfare|annuity|vacation|apprentice\w*|training|benefit|health) (and \w+ )?(trust )?funds?\b|\btrustees of\b/i,
    },
    exceptWhenOfficial: true,
  },
  {
    id: "prisoner-habeas",
    matches: {
      caption:
        /\bv\.? (warden|superintendent|sheriff)\b|\bdepartment of corrections\b|\bbureau of prisons\b/i,
    },
    exceptWhenOfficial: false,
  },
  {
    id: "immigration-habeas",
    matches: {
      entryTypes: /habeas|\b2241\b/i,
      caption: IMMIGRATION_RESPONDENT,
    },
    exceptWhenOfficial: false,
  },
  {
    id: "individual-immigration-case",
    matches: { caption: INDIVIDUAL_PLAINTIFF },
    exceptWhenOfficial: false,
  },
  {
    id: "immigration-petition-for-review",
    matches: {
      caseNumber: /^\d{2}-\d+$/,
      caption:
        /\bv\.? (the )?(acting )?attorney general( of the)?( united states( of america)?| usa| u\.s\.a?\.?)?[\s,]*(et al\.?)?$/i,
    },
    exceptWhenOfficial: false,
  },
  {
    id: "forfeiture-or-condemnation",
    matches: {
      caption:
        /^(the )?united states( of america)? v\.? .*(\$\d|\bcurrency\b|\bacres of land\b|\busdt\b|\breal property\b)|^(the )?united states( of america)? v\.? (one|two|three|approximately|\d)\b/i,
    },
    exceptWhenOfficial: false,
  },
  {
    id: "benefits-appeal",
    matches: {
      caption:
        /commissioner of social security|social security administration/i,
    },
    exceptWhenOfficial: false,
  },
];

export type PrefilterVerdict =
  | { keep: true; via: readonly string[] }
  | { keep: false; because: string };

type PrefilterInput = Pick<
  CaseCandidate,
  "caption" | "caseNumber" | "entryTypes" | "hasMajorStep"
>;

function exclusionText(
  candidate: PrefilterInput,
  field: ExclusionField,
): string {
  return field === "entryTypes"
    ? candidate.entryTypes.map(({ name }) => name).join("\n")
    : candidate[field];
}

export function matchedSignals(caption: string): InterestSignal[] {
  return INTEREST_SIGNALS.filter(({ pattern }) => pattern.test(caption));
}

export function prefilterVerdict(candidate: PrefilterInput): PrefilterVerdict {
  const signals = matchedSignals(candidate.caption);
  const official = signals.some(({ kind }) => kind === "official");
  const exclusion = ROUTINE_EXCLUSIONS.find(
    (rule) =>
      Object.entries(rule.matches).every(([field, pattern]) =>
        pattern.test(exclusionText(candidate, field as ExclusionField)),
      ) && !(rule.exceptWhenOfficial && official),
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

/** Higher is more likely to matter; the model sees the top of this order first. */
function rank(candidate: CaseCandidate): number {
  const kinds = new Set(
    matchedSignals(candidate.caption).map(({ kind }) => kind),
  );
  const signal = kinds.has("official") ? 2 : kinds.has("public") ? 1 : 0;
  return signal * 2 + (candidate.hasMajorStep ? 1 : 0);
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
      rank(b) - rank(a) ||
      b.latestAt.valueOf() - a.latestAt.valueOf() ||
      a.caseNumber.localeCompare(b.caseNumber),
  );
  return {
    kept: passing.slice(0, limit),
    dropped,
    cut: Math.max(0, passing.length - limit),
  };
}
