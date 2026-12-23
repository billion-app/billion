/**
 * Billion's summary of a bill's two sides, as posts in the bill's debate: one
 * for the bill, one against it, both written by Billion. They are built from
 * the `content_lens` row on every read and never stored, so they follow the
 * reader's language and a regenerated lens, and no count or vote sees them.
 */
import type { Side } from "@acme/validators";

import type { BillionSummary } from "~/components/ui/billion-summary";
import type { LensPoint, LensSource } from "~/components/ui/DualLens";

export interface BillionPoint {
  text: string;
  /** A real-world case of the point, with why it matters when given. */
  example: { fact: string; relevance: string | null } | null;
  /** Numbers into the post's `sources`. */
  sourceIds: number[];
}

export interface BillionPost {
  id: `billion-${Side | "both"}`;
  /** Null for an older article's summary, which speaks for neither side. */
  side: Side | null;
  points: BillionPoint[];
  /** The sources these points cite, numbered as the lens numbers them. */
  sources: LensSource[];
  /** False when the summary lists no sources at all. */
  cited: boolean;
}

const toPoint = (point: LensPoint | string): BillionPoint => {
  if (typeof point === "string")
    return { text: point, example: null, sourceIds: [] };
  const example =
    typeof point.example === "string"
      ? { fact: point.example, relevance: null }
      : point.example
        ? { fact: point.example.fact, relevance: point.example.relevance }
        : null;
  return { text: point.text, example, sourceIds: point.sourceIds };
};

/** Billion's posts, Yes before No; a side with no points has none. */
export function billionPosts(summary: BillionSummary | null): BillionPost[] {
  if (!summary) return [];
  if (summary.kind === "article")
    return [
      {
        id: "billion-both",
        side: null,
        points: summary.paragraphs.map((text) => ({
          text,
          example: null,
          sourceIds: [],
        })),
        sources: [],
        cited: false,
      },
    ];
  const all = summary.lens.sources ?? [];
  // The lens lists proponents on the left and opponents on the right.
  const sides = [
    ["yes", summary.lens.left],
    ["no", summary.lens.right],
  ] as const;
  return sides.flatMap(([side, lens]) => {
    const points = lens.points.map(toPoint);
    if (!points.length) return [];
    const cites = new Set(points.flatMap((p) => p.sourceIds));
    return [
      {
        id: `billion-${side}` as const,
        side,
        points,
        sources: all.filter((s) => cites.has(s.id)),
        cited: all.length > 0,
      },
    ];
  });
}
