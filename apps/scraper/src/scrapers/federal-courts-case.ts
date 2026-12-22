import type { CourtTimelineEntry } from "@acme/validators";
import { withoutCaseTypeCodes } from "@acme/validators";

import type { CourtCaseData } from "../utils/types.js";
import type { EntryClass } from "./federal-courts-entry-types.js";
import type { CourtFeedItem } from "./federal-courts-feed.js";
import type { FederalCourt } from "./federal-courts-registry.js";
import {
  byStepRank,
  caseContext,
  classifyEntryType,
} from "./federal-courts-entry-types.js";

const LOWERCASE_WORDS = new Set([
  "a",
  "al",
  "an",
  "and",
  "as",
  "at",
  "by",
  "et",
  "for",
  "in",
  "of",
  "on",
  "or",
  "re",
  "the",
  "to",
  "v",
  "v.",
  "vs",
]);
const ACRONYMS = new Set([
  "USA",
  "US",
  "LLC",
  "LLP",
  "LP",
  "PLC",
  "PC",
  "II",
  "III",
  "IV",
  "DOJ",
  "FBI",
  "IRS",
  "ICE",
  "DHS",
  "EPA",
  "FCC",
  "FTC",
  "SEC",
  "FERC",
  "NLRB",
  "HHS",
  "FDA",
  "CIA",
  "NSA",
  "DOD",
  "ACLU",
]);

/**
 * District courts shout their captions ("WISHNICK et al v. U.S. DEPARTMENT OF
 * COMMERCE"). Only all-capital words are recased; a caption a court already
 * wrote in mixed case is left as the court wrote it.
 */
export function readableCaption(caption: string): string {
  return withoutCaseTypeCodes(caption)
    .split(/\s+/)
    .map((word, index) => {
      const letters = word.replace(/[^A-Za-z]/g, "");
      if (letters.length < 2 || letters !== letters.toUpperCase()) return word;
      if (/^([A-Z]\.)+,?$/.test(word) || ACRONYMS.has(letters)) return word;
      const lower = word.toLowerCase();
      if (index > 0 && LOWERCASE_WORDS.has(lower)) return lower;
      return lower.replace(
        /(^[^a-z]*|[-/(&])([a-z])/g,
        (_, lead: string, letter: string) => `${lead}${letter.toUpperCase()}`,
      );
    })
    .join(" ");
}

interface DocketEntry {
  guid: string;
  publishedAt: Date;
  /** Shown event names, the one that gives the step first. */
  entryTypes: string[];
  /** The highest-ranking event name, read in the context of its case. */
  step: EntryClass;
  /** Null when the notice names no document; the docket is linked instead. */
  documentUrl: string | null;
  docketUrl: string;
}

/** One line per docket entry: the feed repeats an entry for each of its event names. */
export function docketEntries(
  caseNumber: string,
  items: CourtFeedItem[],
): DocketEntry[] {
  const context = caseContext(caseNumber, items);
  const byGuid = new Map<string, CourtFeedItem[]>();
  for (const item of items) {
    if (classifyEntryType(item.entryType).significance === "noise") continue;
    byGuid.set(item.guid, [...(byGuid.get(item.guid) ?? []), item]);
  }
  return [...byGuid.entries()]
    .map(([guid, group]) => {
      const steps = [...new Set(group.map((item) => item.entryType))]
        .map((entryType) => ({
          entryType,
          step: classifyEntryType(entryType, context),
        }))
        .sort(
          (left, right) =>
            byStepRank(left.step, right.step) ||
            left.entryType.localeCompare(right.entryType),
        );
      return {
        guid,
        publishedAt: new Date(
          Math.max(...group.map((item) => item.publishedAt.valueOf())),
        ),
        entryTypes: steps.map(({ entryType }) => entryType),
        step: steps[0]!.step,
        documentUrl:
          group.map((item) => item.documentUrl).find((url) => url !== null) ??
          null,
        docketUrl: group[0]!.docketUrl,
      };
    })
    .sort(
      (left, right) =>
        right.publishedAt.valueOf() - left.publishedAt.valueOf() ||
        left.guid.localeCompare(right.guid),
    );
}

const day = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The stored form of a watched case: a timeline of the court's filing notices.
 * It is a pure function of the stored notices, so the same notices always give
 * the same text and an unchanged case is not rewritten.
 *
 * Returns undefined while the feed has shown nothing worth a line.
 */
export function buildWatchedCase(
  court: FederalCourt,
  caseNumber: string,
  items: CourtFeedItem[],
): CourtCaseData | undefined {
  const entries = docketEntries(caseNumber, items);
  const newest = entries[0];
  if (!newest) return undefined;
  const newestItem = items.find((item) => item.guid === newest.guid)!;
  const title = readableCaption(newestItem.caption);
  const latestMajor = entries.find(
    (entry) => entry.step.significance === "major",
  );
  const status = latestMajor?.step.plain;

  const timeline: CourtTimelineEntry[] = entries.map((entry) => {
    const { plain, significance, caseEffect } = entry.step;
    return {
      date: day(entry.publishedAt),
      plain,
      rawType: entry.entryTypes.join("; "),
      // Noise never reaches a docket entry.
      significance: significance === "major" ? "major" : "minor",
      documentUrl: entry.documentUrl,
      caseEffect: caseEffect ?? null,
    };
  });
  const description = `Latest: ${status ?? timeline[0]!.plain}`;

  const fullText = [
    // The marker court briefs and the reader use to cite a source document.
    `Source: ${newestItem.docketUrl}`,
    `${title} — ${caseNumber} — ${court.name}`,
    latestMajor
      ? `Latest major step (${day(latestMajor.publishedAt)}): ${status}`
      : "",
    "Court filings (newest first). Each line is the court's public notice that something was filed. The documents need a paid court account and were not read.",
    ...entries.map((entry) => {
      const { plain } = entry.step;
      const names = entry.entryTypes.join("; ");
      const what = plain === names ? names : `${plain} [${names}]`;
      return `- ${day(entry.publishedAt)}: ${what} (${entry.documentUrl ?? entry.docketUrl})`;
    }),
  ]
    .filter(Boolean)
    .join("\n");

  return {
    caseNumber,
    title,
    court: court.name,
    url: newestItem.docketUrl,
    status,
    // Plain words from the registry, so a list card is never empty and
    // nothing is generated.
    description,
    filedDate: newest.publishedAt,
    fullText,
    timeline,
    sourceKind: "docket_feed",
  };
}
