import { classifyEntryType } from "../scrapers/federal-courts-entry-types.js";

/** One row of stored notices for a case: how often an event name appeared. */
export interface FeedNoticeGroup {
  courtCode: string;
  caseNumber: string;
  caption: string;
  entryType: string;
  count: number;
  latestAt: Date;
}

/** A case with recent stored activity, summed over its notices. */
export interface CaseCandidate {
  courtCode: string;
  caseNumber: string;
  /** From the group with the newest notice; usually in capitals. */
  caption: string;
  /** Most frequent first. */
  entryTypes: readonly { name: string; count: number }[];
  latestAt: Date;
  hasMajorStep: boolean;
}

export function caseKey(courtCode: string, caseNumber: string): string {
  return `${courtCode}\n${caseNumber}`;
}

export function aggregateCandidates(
  groups: readonly FeedNoticeGroup[],
): CaseCandidate[] {
  const byCase = new Map<
    string,
    { newest: FeedNoticeGroup; counts: Map<string, number> }
  >();
  for (const group of groups) {
    const key = caseKey(group.courtCode, group.caseNumber);
    const entry = byCase.get(key) ?? { newest: group, counts: new Map() };
    if (group.latestAt > entry.newest.latestAt) entry.newest = group;
    entry.counts.set(
      group.entryType,
      (entry.counts.get(group.entryType) ?? 0) + group.count,
    );
    byCase.set(key, entry);
  }
  return [...byCase.values()].map(({ newest, counts }) => {
    const entryTypes = [...counts]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    return {
      courtCode: newest.courtCode,
      caseNumber: newest.caseNumber,
      caption: newest.caption,
      entryTypes,
      latestAt: newest.latestAt,
      hasMajorStep: entryTypes.some(
        ({ name }) => classifyEntryType(name).significance === "major",
      ),
    };
  });
}
