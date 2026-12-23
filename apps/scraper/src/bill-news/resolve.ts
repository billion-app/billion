import type { BillRecord, StateCode } from "./bill.js";
import type { BillMention } from "./extract.js";
import type { BillSources } from "./sources.js";

/**
 * The congress a date falls in. A congress starts on January 3 of each
 * odd-numbered year: the 119th began in 2025 and the 120th begins in 2027.
 */
export function currentCongress(now: Date): number {
  const year = now.getUTCFullYear();
  const started =
    year % 2 === 1 && (now.getUTCMonth() > 0 || now.getUTCDate() >= 3)
      ? year
      : year % 2 === 1
        ? year - 2
        : year - 1;
  return (started - 1789) / 2 + 1;
}

const COMMON_WORDS = new Set([
  "a",
  "an",
  "the",
  "of",
  "to",
  "in",
  "on",
  "for",
  "and",
  "or",
  "by",
  "with",
  "would",
  "will",
  "bill",
  "bills",
  "act",
  "resolution",
  "law",
  "new",
  "that",
  "from",
  "as",
  "at",
  "is",
  "be",
  "it",
  "its",
  "this",
  "says",
  "after",
  "over",
  "amend",
  "establish",
  "state",
  "states",
  "united",
  "congress",
  "senate",
  "house",
  "legislature",
  "lawmakers",
  "senator",
  "introduces",
  "introduced",
  "passes",
  "file",
  "files",
  "filed",
]);

function distinctiveWords(text: string): string[] {
  return [
    ...new Set(
      text
        .toLowerCase()
        .replace(/[’']s\b/g, "")
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length > 1 && !COMMON_WORDS.has(word))
        .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word)),
    ),
  ];
}

/** At least this many of the story's words must be in a bill's title. */
const MIN_SHARED_WORDS = 2;
export const MAX_CANDIDATES = 8;

/** The bills whose titles share the most distinctive words with the story. */
export function rankCandidates(
  storyText: string,
  records: readonly BillRecord[],
  limit = MAX_CANDIDATES,
): BillRecord[] {
  const wanted = new Set(distinctiveWords(storyText));
  return records
    .map((record) => ({
      record,
      shared: distinctiveWords(record.title).filter((word) => wanted.has(word))
        .length,
    }))
    .filter(({ shared }) => shared >= MIN_SHARED_WORDS)
    .sort(
      (a, b) =>
        b.shared - a.shared ||
        a.record.title.length - b.record.title.length ||
        a.record.billNumber.localeCompare(b.record.billNumber),
    )
    .slice(0, limit)
    .map(({ record }) => record);
}

/** A short query for the state search: the bill's name, else the headline's longest words. */
export function searchQuery(mention: BillMention): string {
  if (mention.billName) return mention.billName;
  return distinctiveWords(mention.story.headline)
    .sort((a, b) => b.length - a.length)
    .slice(0, 3)
    .join(" ");
}

export interface ResolveDeps {
  sources: BillSources;
  /** The model's pick among candidates, null for none. Throws when no model can answer. */
  confirm: (
    mention: BillMention,
    candidates: readonly BillRecord[],
  ) => Promise<BillRecord | null>;
  now: Date;
}

const storyText = (mention: BillMention) =>
  `${mention.billName} ${mention.story.headline} ${mention.about}`;

/**
 * Find the real bill a mention is about. A written identifier is looked up
 * directly. Without one, a search builds candidates and a model chooses; a
 * story that fits no candidate, or two equally, resolves to nothing.
 */
export async function resolveMention(
  mention: BillMention,
  deps: ResolveDeps,
): Promise<BillRecord | null> {
  const { sources, now } = deps;
  if (mention.jurisdiction === "other") return null;
  const written = mention.identifier;

  if (mention.jurisdiction === "us") {
    const congress = currentCongress(now);
    if (written?.kind === "federal")
      return sources.federalBill(congress, written.billType, written.number);
    const recent = await sources.federalRecent(congress, now);
    const candidates = rankCandidates(storyText(mention), recent);
    return candidates.length ? deps.confirm(mention, candidates) : null;
  }

  const state: StateCode = mention.jurisdiction;
  const session = await sources.latestSession(state);
  if (written?.kind === "state")
    return sources.stateBill(state, session, written.identifier);
  const found = await sources.stateSearch(state, session, searchQuery(mention));
  const candidates = rankCandidates(storyText(mention), found);
  return candidates.length ? deps.confirm(mention, candidates) : null;
}
