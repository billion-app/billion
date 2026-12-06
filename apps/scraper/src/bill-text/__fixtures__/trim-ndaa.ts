/**
 * Cuts hr_8800.excerpt.xml out of the full H.R. 8800 (119th, engrossed in House)
 * bill XML, which is too large to commit. Whole elements are removed by byte
 * range, so every byte that remains is the official text.
 *
 *   pnpm --filter @acme/scraper exec tsx src/bill-text/__fixtures__/trim-ndaa.ts <full hr_8800.xml> [output]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { load } from "cheerio";

type TitleRule = "all" | readonly string[];

// Sec. 1 to 3 at the top (Sec. 2 is the table of contents) and sections placed
// directly under a kept division are always kept.
const KEEP: Record<string, Record<string, TitleRule>> = {
  A: {
    II: ["201", "219"],
    // Quoted blocks that insert whole sections and chapters into the U.S. Code.
    III: ["301", "323", "351", "354", "366"],
    // Sec. 415 holds a table.
    IV: "all",
    // Has a <toc> directly under the title, outside any section.
    XIV: "all",
  },
  B: {
    XXI: ["2101", "2102"],
    XXVIII: ["2807", "2831"],
  },
  // Sec. 4401 is the smallest of the funding tables; Sec. 4201 alone is 698 KB.
  D: { XLIV: "all" },
};

const CONTAINERS = "division,title,subtitle,part,subpart,chapter,subchapter";

const [
  input,
  output = new URL("hr_8800.excerpt.xml", import.meta.url).pathname,
] = process.argv.slice(2);
if (!input) throw new Error("usage: trim-ndaa.ts <full hr_8800.xml> [output]");

const xml = readFileSync(input, "utf8");
const $ = load(xml, { xml: { withStartIndices: true, withEndIndices: true } });
const body = $("legis-body").first();
const enumOf = (el: Parameters<typeof $>[0]) =>
  $(el).children("enum").text().trim().replace(/\.$/, "");

const dropped: [start: number, end: number][] = [];
const drop = (el: { startIndex: number | null; endIndex: number | null }) => {
  if (el.startIndex === null || el.endIndex === null) {
    throw new Error("element has no source range");
  }
  dropped.push([el.startIndex, el.endIndex + 1]);
};

function prune(container: ReturnType<typeof $>, rule: TitleRule) {
  if (rule === "all") return;
  container.children("section").each((_, section) => {
    if (!rule.includes(enumOf(section))) drop(section);
  });
  container.children(CONTAINERS).each((_, child) => {
    const sections = $(child)
      .find("section")
      .toArray()
      .filter((s) => $(s).parents("quoted-block").length === 0);
    if (sections.some((s) => rule.includes(enumOf(s)))) prune($(child), rule);
    else drop(child);
  });
}

body.children("division").each((_, division) => {
  const titles = KEEP[enumOf(division)];
  if (!titles) return drop(division);
  $(division)
    .children("title")
    .each((_, title) => {
      const rule = titles[enumOf(title)];
      if (rule) prune($(title), rule);
      else drop(title);
    });
});

let excerpt = xml;
for (const [start, end] of dropped.sort((a, b) => b[0] - a[0])) {
  excerpt = excerpt.slice(0, start) + excerpt.slice(end);
}
excerpt = excerpt.replace(/\n[ \t]*(?=\n)/g, "");
writeFileSync(output, excerpt);
console.log(
  `${output}: ${Buffer.byteLength(excerpt)} bytes, ${dropped.length} elements removed`,
);
