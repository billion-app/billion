/**
 * Splits a legacy bill article (markdown with `# Heading` sections) into
 * pieces a reader can scan.
 *
 * Bills without a structured brief used to render as one markdown blob. The
 * rule now: a bill never renders as a wall of text. The first section is the
 * lead (shown), every other section is a collapsed row with its first
 * paragraph as a preview. Pure and dependency-free so it can be unit tested.
 */
export interface LegacyBillSection {
  title: string;
  /** Paragraphs in order, markdown markers stripped. */
  paragraphs: string[];
}

export interface LegacyBillLayout {
  lead: LegacyBillSection | null;
  rest: LegacyBillSection[];
}

const clean = (text: string) =>
  text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^[-*+]\s+/gm, "• ")
    .trim();

/**
 * Live articles vary: `#`–`######` headings, bold-only lines used as headings,
 * text before the first heading, or no structure at all. Every shape yields a
 * lead plus collapsed rest. An empty `title` means "untitled"; the component
 * supplies a translated label. Returns null only when there is no text.
 */
export function splitLegacyBillArticle(
  markdown: string,
): LegacyBillLayout | null {
  const sections: LegacyBillSection[] = [];
  let current: { title: string; lines: string[] } = { title: "", lines: [] };
  let sawHeading = false;

  for (const line of markdown.split("\n")) {
    const heading =
      /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line) ??
      /^\*\*([^*]+?):?\*\*:?\s*$/.exec(line.trim());
    if (heading?.[1]) {
      sections.push(finish(current));
      current = { title: clean(heading[1]), lines: [] };
      sawHeading = true;
    } else {
      current.lines.push(line);
    }
  }
  sections.push(finish(current));

  const usable = sections.filter((section) => section.paragraphs.length > 0);
  const [first, ...others] = usable;
  if (!first) return null;

  if (!sawHeading) {
    const [lead, ...remaining] = first.paragraphs;
    return {
      lead: { title: "", paragraphs: lead ? [lead] : [] },
      rest: remaining.length ? [{ title: "", paragraphs: remaining }] : [],
    };
  }
  return { lead: first, rest: others };
}

function finish(section: { title: string; lines: string[] }) {
  return {
    title: section.title,
    paragraphs: section.lines
      .join("\n")
      .split(/\n\s*\n/)
      .map(clean)
      .filter(Boolean),
  };
}
