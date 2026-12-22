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
    pattern: /\bunited states\b|^usa v\b|\bv\.? usa$/i,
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

interface RoutineExclusion {
  id: string;
  field: "caption" | "caseNumber";
  pattern: RegExp;
  /** A suit that names a federal official stays in. */
  exceptWhenOfficial: boolean;
}

export const ROUTINE_EXCLUSIONS: readonly RoutineExclusion[] = [
  {
    id: "criminal-prosecution",
    field: "caseNumber",
    pattern: /-(cr|mj)-/i,
    exceptWhenOfficial: true,
  },
  {
    id: "pension-fund-collection",
    field: "caption",
    pattern:
      /\b(pension|welfare|annuity|vacation|apprentice\w*|training|benefit|health) (and \w+ )?(trust )?funds?\b|\btrustees of\b/i,
    exceptWhenOfficial: true,
  },
  {
    id: "prisoner-habeas",
    field: "caption",
    pattern:
      /\bv\.? (warden|superintendent|sheriff)\b|\bdepartment of corrections\b|\bbureau of prisons\b/i,
    exceptWhenOfficial: false,
  },
  {
    id: "benefits-appeal",
    field: "caption",
    pattern: /commissioner of social security|social security administration/i,
    exceptWhenOfficial: false,
  },
];

export type PrefilterVerdict =
  | { keep: true; via: readonly string[] }
  | { keep: false; because: string };

type PrefilterInput = Pick<
  CaseCandidate,
  "caption" | "caseNumber" | "hasMajorStep"
>;

export function matchedSignals(caption: string): InterestSignal[] {
  return INTEREST_SIGNALS.filter(({ pattern }) => pattern.test(caption));
}

export function prefilterVerdict(candidate: PrefilterInput): PrefilterVerdict {
  const signals = matchedSignals(candidate.caption);
  const official = signals.some(({ kind }) => kind === "official");
  const exclusion = ROUTINE_EXCLUSIONS.find(
    (rule) =>
      rule.pattern.test(candidate[rule.field]) &&
      !(rule.exceptWhenOfficial && official),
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
