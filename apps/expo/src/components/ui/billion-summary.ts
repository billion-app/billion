/**
 * Where Billion's summary of a bill's two sides lives. With a lens that
 * argues either side, it opens the bill's debate as Billion's posts, so the
 * older article's own "The Debate" section leaves the reader. Without one,
 * that section stays in the article.
 */
import type { LensData } from "./DualLens";
import type { LegacyBillLayout } from "./legacy-bill-sections";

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

/** True when the lens argues either side, so Billion's posts open the debate. */
export function lensArgues(lens: LensData | null | undefined): boolean {
  return (
    !!lens && (lens.left.points.length > 0 || lens.right.points.length > 0)
  );
}

/** The legacy layout without the section that Billion's posts replace. */
export function withoutDebateSection(
  layout: LegacyBillLayout,
  index: number,
): LegacyBillLayout {
  return index < 0
    ? layout
    : { ...layout, rest: layout.rest.filter((_, i) => i !== index) };
}
