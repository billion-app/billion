/**
 * Count the notices in saved feeds that read as a whole case ending, by the
 * kind of docket and whether the case names several parties, and list every
 * case that reads as ending twice on one day. A whole case ends once, so each
 * listed case is a step the event registry reads as an ending when it is not.
 *
 *   pnpm --filter @acme/scraper exec tsx src/scrapers/federal-courts-endings.ts feeds.tsv
 *   pnpm --filter @acme/scraper exec tsx src/scrapers/federal-courts-endings.ts saved-feeds/*.xml
 *
 * A `.tsv` file is read as `federal-courts-event-table.ts` reads it; it has no
 * docket links, so only the caption can show that a criminal case has several
 * defendants. An `.xml` file is a saved feed named after its court code.
 */
import { readFile } from "node:fs/promises";
import { basename } from "node:path";

import type { CourtFeedItem } from "./federal-courts-feed.js";
import {
  caseContext,
  classifyEntryType,
} from "./federal-courts-entry-types.js";
import { parseCourtFeed } from "./federal-courts-feed.js";
import { federalCourt } from "./federal-courts-registry.js";

const ENDINGS = new Set([
  "The court ended the case.",
  "The side that sued dropped the case.",
  "The court gave its final decision.",
]);

type Notice = Pick<
  CourtFeedItem,
  | "guid"
  | "courtCode"
  | "caseNumber"
  | "caption"
  | "entryType"
  | "docketUrl"
  | "defendant"
> & { day: string };

async function notices(file: string): Promise<Notice[]> {
  if (file.endsWith(".tsv"))
    return (await readFile(file, "utf8"))
      .split("\n")
      .map((line) => line.split("\t"))
      .filter((columns) => columns.length >= 5)
      .map(([courtCode, caseNumber, caption, entryType, publishedAt]) => ({
        // A docket entry's event names share its time to the second.
        guid: `${courtCode} ${caseNumber} ${publishedAt}`,
        courtCode: courtCode!,
        caseNumber: caseNumber!,
        caption: caption!,
        entryType: entryType!,
        docketUrl: "",
        defendant: null,
        day: publishedAt!.slice(0, 10),
      }));
  const code = basename(file, ".xml");
  const court = federalCourt(code);
  if (!court) throw new Error(`${file}: no court with code ${code}`);
  return parseCourtFeed(await readFile(file, "latin1"), court).items.map(
    (item) => ({ ...item, day: item.publishedAt.toISOString().slice(0, 10) }),
  );
}

const files = process.argv.slice(2);
if (!files.length)
  throw new Error("Usage: federal-courts-endings <feeds.tsv|court.xml>...");

const byCase = new Map<string, Notice[]>();
for (const file of files)
  for (const notice of await notices(file)) {
    const key = `${notice.courtCode} ${notice.caseNumber}`;
    byCase.set(key, [...(byCase.get(key) ?? []), notice]);
  }

const counts = new Map<string, number>();
const repeats: string[] = [];
for (const [key, caseNotices] of byCase) {
  const context = caseContext(caseNotices[0]!.caseNumber, caseNotices);
  const group = `${context.docket}\t${context.severalParties ? "several parties" : "one party"}`;
  const perDay = new Map<string, Map<string, string>>();
  for (const notice of caseNotices) {
    const { plain } = classifyEntryType(notice.entryType, context);
    if (!ENDINGS.has(plain)) continue;
    const row = `${group}\t${plain}`;
    counts.set(row, (counts.get(row) ?? 0) + 1);
    const entries = perDay.get(notice.day) ?? new Map<string, string>();
    perDay.set(notice.day, entries.set(notice.guid, notice.entryType));
  }
  for (const [day, entries] of perDay)
    if (entries.size > 1)
      repeats.push(
        [
          key,
          day,
          caseNotices[0]!.caption,
          [...entries.values()].join("; "),
        ].join("\t"),
      );
}

console.log(["docket", "parties", "ending", "notices"].join("\t"));
for (const [row, count] of [...counts].sort(([left], [right]) =>
  left.localeCompare(right),
))
  console.log(`${row}\t${count}`);
console.log(`\nCases that end more than once on one day: ${repeats.length}`);
for (const repeat of repeats.sort()) console.log(repeat);
