/**
 * Read court feeds and print what the scraper would keep, without a database.
 *
 *   pnpm --filter @acme/scraper exec tsx src/scrapers/federal-courts-preview.ts dcd cadc
 *   pnpm --filter @acme/scraper exec tsx src/scrapers/federal-courts-preview.ts --file saved.xml dcd
 */
import { readFile } from "node:fs/promises";

import type { ParsedCourtFeed } from "./federal-courts-feed.js";
import { classifyEntryType } from "./federal-courts-entry-types.js";
import { fetchCourtFeed, parseCourtFeed } from "./federal-courts-feed.js";
import { federalCourt } from "./federal-courts-registry.js";

const args = process.argv.slice(2);
const fileAt = args.indexOf("--file");
const file = fileAt >= 0 ? args.splice(fileAt, 2)[1] : undefined;
if (!args.length || (file && args.length !== 1))
  throw new Error("Usage: federal-courts-preview [--file feed.xml] <court>...");

for (const code of args) {
  const court = federalCourt(code);
  if (!court) throw new Error(`Unknown court code: ${code}`);
  const feed: ParsedCourtFeed = file
    ? parseCourtFeed(await readFile(file, "latin1"), court)
    : await fetchCourtFeed(court);
  const counts = { major: 0, minor: 0, noise: 0 };
  const unknown = new Map<string, number>();
  for (const item of feed.items) {
    const { significance, plain } = classifyEntryType(item.entryType);
    counts[significance]++;
    if (plain === item.entryType)
      unknown.set(plain, (unknown.get(plain) ?? 0) + 1);
  }
  console.log(
    JSON.stringify({
      court: court.code,
      name: court.name,
      items: feed.items.length,
      unreadable: feed.unreadable,
      cases: new Set(feed.items.map((item) => item.caseNumber)).size,
      ...counts,
      unknownTypes: unknown.size,
      topUnknown: [...unknown]
        .sort((left, right) => right[1] - left[1])
        .slice(0, 12),
      sample: feed.items.slice(0, 5).map((item) => ({
        ...item,
        ...classifyEntryType(item.entryType),
      })),
    }),
  );
}
