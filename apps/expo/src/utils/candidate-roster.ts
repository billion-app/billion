/**
 * The candidate roster as a reader meets it: every person, grouped by the kind
 * of job, then by the race they are in. The API pages the roster by name; the
 * screen needs all of it to put the people of one race side by side.
 */
import type { CaliforniaOfficeFamily } from "@acme/validators";

import type { RouterOutputs } from "./api";
import { statewideOfficeSlug } from "./candidate-explainer";

type CatalogPage = RouterOutputs["candidateBriefs"]["catalog"];
export type RosterPerson = CatalogPage["items"][number];

/** Fewest requests the API allows for the whole roster. */
export const ROSTER_PAGE = 100;

export async function readWholeRoster(
  readPage: (cursor?: string) => Promise<CatalogPage>,
): Promise<CatalogPage> {
  const first = await readPage();
  const items = [...first.items];
  const seen = new Set<string>();
  let cursor = first.nextCursor;
  while (cursor) {
    if (seen.has(cursor)) throw new Error("Candidate roster did not advance");
    seen.add(cursor);
    const next = await readPage(cursor);
    // A new snapshot between pages would mix two rosters; read it again.
    if (next.snapshotId !== first.snapshotId)
      throw new Error("Candidate roster changed while loading");
    items.push(...next.items);
    cursor = next.nextCursor;
  }
  return { ...first, items, nextCursor: null };
}

/** Widest electorate first; judges last, since nobody runs against them. */
export const ROSTER_KINDS = [
  "statewide",
  "us_house",
  "state_senate",
  "state_assembly",
  "board_of_equalization",
  "local",
  "judicial_retention",
] as const satisfies readonly CaliforniaOfficeFamily[];

export interface RosterGroup {
  id: string;
  /** The office as the roster prints it. */
  office: string;
  /** District number, for offices the state numbers. */
  district?: string;
  /** For judges: the court, without the state's name. */
  court?: string;
  people: RosterPerson[];
}

export interface RosterKind {
  kind: CaliforniaOfficeFamily;
  groups: RosterGroup[];
}

const STATEWIDE_ORDER = [
  "governor",
  "lt-governor",
  "sos",
  "controller",
  "treasurer",
  "attorney-general",
  "insurance-commissioner",
  "superintendent",
];

const ORDINALS = [
  "First",
  "Second",
  "Third",
  "Fourth",
  "Fifth",
  "Sixth",
  "Seventh",
  "Eighth",
];
const CARDINALS = [
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
];

/** Supreme Court, then each appeals district and division in number order. */
function courtRank(label: string) {
  const district = /(\w+) Appellate District/.exec(label)?.[1];
  if (!district) return 0;
  const division = /Division (\w+)/.exec(label)?.[1];
  return (
    (ORDINALS.indexOf(district) + 1) * 100 +
    (division ? CARDINALS.indexOf(division) + 1 : 0)
  );
}

function groupOrder(kind: CaliforniaOfficeFamily) {
  return (a: RosterGroup, b: RosterGroup) => {
    if (kind === "statewide") {
      const rank = (group: RosterGroup) => {
        const slug = statewideOfficeSlug(group.office);
        return slug ? STATEWIDE_ORDER.indexOf(slug) : STATEWIDE_ORDER.length;
      };
      return rank(a) - rank(b);
    }
    if (kind === "judicial_retention")
      return courtRank(a.court ?? "") - courtRank(b.court ?? "");
    return a.office.localeCompare(b.office, "en", { numeric: true });
  };
}

/** The state's district number. A city's district is part of its name. */
export function districtNumber(person: RosterPerson): string | undefined {
  if (
    person.officeFamily === "local" ||
    person.officeFamily === "judicial_retention"
  )
    return undefined;
  return /\bDistrict (\d+)$/.exec(person.office)?.[1];
}

export function rosterKinds(people: readonly RosterPerson[]): RosterKind[] {
  return ROSTER_KINDS.flatMap((kind) => {
    const groups = new Map<string, RosterGroup>();
    for (const person of people) {
      if (person.officeFamily !== kind) continue;
      const judge = kind === "judicial_retention";
      // Each judge is a separate vote, but a court is named only once.
      const id = judge ? person.jurisdictionLabel : person.identity.contestId;
      const group = groups.get(id);
      if (group) group.people.push(person);
      else
        groups.set(id, {
          id,
          office: person.office,
          district: districtNumber(person),
          court: judge
            ? person.jurisdictionLabel.replace(/^California( · )?/, "")
            : undefined,
          people: [person],
        });
    }
    return groups.size
      ? [{ kind, groups: [...groups.values()].sort(groupOrder(kind)) }]
      : [];
  });
}

/** "Presiding Justice", without the court that the heading already names. */
export function judgeRole(office: string): string {
  return (office.split(",")[0] ?? office).replace(/ of the Supreme Court$/, "");
}

const fold = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("en-US")
    .trim();

/**
 * Every word typed must appear, ignoring accents. A number matches only that
 * number, so "district 1" does not also find districts 10 to 19.
 */
export function matchesSearch(text: string, query: string): boolean {
  const haystack = fold(text);
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) =>
      /^\d+$/.test(word)
        ? new RegExp(`(^|\\D)${word}(\\D|$)`).test(haystack)
        : haystack.includes(word),
    );
}
