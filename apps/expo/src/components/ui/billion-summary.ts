/**
 * Billion's summary of what each side of a bill says. It opens the bill's
 * debate and is never a reader's argument: it has no author, votes or
 * replies, and no argument count includes it.
 */
import type { LensData } from "./DualLens";
import type { LegacyBillLayout } from "./legacy-bill-sections";
import { splitLegacyBillArticle } from "./legacy-bill-sections";

export type BillionSummary =
  /** The cited both-sides summary from `content_lens`. */
  | { kind: "lens"; lens: LensData }
  /** The older article's own "The Debate" section: generated, with no sources. */
  | { kind: "article"; paragraphs: string[] };

const DEBATE_HEADING = /^the debate$/i;

const headingIndex = (layout: LegacyBillLayout | null) =>
  layout?.rest.findIndex((s) => DEBATE_HEADING.test(s.title)) ?? -1;

/**
 * Where the older article's "The Debate" section sits in `shown`. A
 * translation renames its headings, so the section is found in the English
 * article and read at the same place in the translation.
 */
export function debateSectionIndex(
  shown: LegacyBillLayout | null,
  original: LegacyBillLayout | null,
): number {
  const index = headingIndex(original);
  if (index < 0 || !shown) return -1;
  return shown.rest.length === original?.rest.length
    ? index
    : headingIndex(shown);
}

const hasPoints = (lens: LensData) =>
  lens.left.points.length > 0 || lens.right.points.length > 0;

/**
 * The lens wins because it cites its sources. Without one, the article's
 * debate section stands in. Neither present means no summary.
 */
export function billionSummary({
  lens,
  article,
  translatedArticle,
}: {
  lens: LensData | null | undefined;
  article: string | null | undefined;
  translatedArticle?: string | null;
}): BillionSummary | null {
  if (lens && hasPoints(lens)) return { kind: "lens", lens };
  const original = splitLegacyBillArticle(article ?? "");
  const shown = translatedArticle
    ? splitLegacyBillArticle(translatedArticle)
    : original;
  const section = shown?.rest[debateSectionIndex(shown, original)];
  return section?.paragraphs.length
    ? { kind: "article", paragraphs: section.paragraphs }
    : null;
}

/** The legacy layout without the section that now opens the debate. */
export function withoutDebateSection(
  layout: LegacyBillLayout,
  index: number,
): LegacyBillLayout {
  return index < 0
    ? layout
    : { ...layout, rest: layout.rest.filter((_, i) => i !== index) };
}
