/**
 * Classify every distinct court event name in saved feeds and print one
 * tab-separated row per name, so a change to the event registry can be
 * reviewed as a diff of two runs.
 *
 *   pnpm --filter @acme/scraper exec tsx src/scrapers/federal-courts-event-table.ts feeds.tsv
 *   pnpm --filter @acme/scraper exec tsx src/scrapers/federal-courts-event-table.ts src/scrapers/__fixtures__/federal-courts/*.xml
 *
 * A `.tsv` file holds one feed item per line with the event name in its fourth
 * column (court, docket number, caption, event name, published at). An `.xml`
 * file is a saved feed named after its court code, such as `dcd.xml`.
 */
import { readFile } from "node:fs/promises";
import { basename } from "node:path";

import { classifyEntryType } from "./federal-courts-entry-types.js";
import { parseCourtFeed } from "./federal-courts-feed.js";
import { federalCourt } from "./federal-courts-registry.js";

async function eventNames(file: string): Promise<string[]> {
  if (file.endsWith(".tsv"))
    return (await readFile(file, "utf8"))
      .split("\n")
      .map((line) => line.split("\t")[3])
      .filter((name): name is string => Boolean(name));
  const code = basename(file, ".xml");
  const court = federalCourt(code);
  if (!court) throw new Error(`${file}: no court with code ${code}`);
  return parseCourtFeed(await readFile(file, "latin1"), court).items.map(
    (item) => item.entryType,
  );
}

const files = process.argv.slice(2);
if (!files.length)
  throw new Error("Usage: federal-courts-event-table <feeds.tsv|court.xml>...");

const counts = new Map<string, number>();
for (const file of files)
  for (const name of await eventNames(file))
    counts.set(name, (counts.get(name) ?? 0) + 1);

console.log(["event", "count", "significance", "plain"].join("\t"));
for (const [name, count] of [...counts].sort(([left], [right]) =>
  left.localeCompare(right),
)) {
  const { significance, plain } = classifyEntryType(name);
  console.log([name, count, significance, plain].join("\t"));
}
