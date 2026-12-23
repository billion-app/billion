/**
 * The words of Billion's post for one side of a bill. The post itself is
 * stored like any other, so it has replies, Agree and Disagree; its words
 * are read from the bill's `content_lens` row in the reader's language, so
 * a translated or regenerated lens changes what it says.
 */
import type { Side } from "@acme/validators";
import { BILLION_LENS, billionPostBody } from "@acme/validators";

import type { LensData, LensPoint, LensSource } from "~/components/ui/DualLens";

export interface BillionPoint {
  text: string;
  /** A real-world case of the point, with why it matters when given. */
  example: { fact: string; relevance: string | null } | null;
  /** Numbers into the post's `sources`. */
  sourceIds: number[];
}

export interface BillionText {
  points: BillionPoint[];
  /** The sources these points cite, numbered as the lens numbers them. */
  sources: LensSource[];
  /** False when the summary lists no sources at all. */
  cited: boolean;
  /**
   * The points as one text, built as the server builds it, so quoted words
   * and picked sentences point at the same places.
   */
  body: string;
}

// Stored JSON from older generators may lack a side, hold bare strings, or
// leave out a point's text or sources; the server reads it the same way.
const toPoint = (point: LensPoint | string): BillionPoint[] => {
  if (typeof point === "string")
    return [{ text: point, example: null, sourceIds: [] }];
  if (typeof point.text !== "string") return [];
  const example =
    typeof point.example === "string"
      ? { fact: point.example, relevance: null }
      : point.example
        ? { fact: point.example.fact, relevance: point.example.relevance }
        : null;
  const sourceIds = Array.isArray(point.sourceIds) ? point.sourceIds : [];
  return [{ text: point.text, example, sourceIds }];
};

/** Billion's words for `side`; null when the lens argues nothing for it. */
export function billionText(
  lens: LensData | null | undefined,
  side: Side,
): BillionText | null {
  const half: { points?: unknown } | undefined = lens?.[BILLION_LENS[side]];
  const points = Array.isArray(half?.points)
    ? (half.points as unknown[]).flatMap((p) =>
        typeof p === "string" || (typeof p === "object" && p !== null)
          ? toPoint(p as LensPoint | string)
          : [],
      )
    : [];
  if (!lens || !points.length) return null;
  const cites = new Set(points.flatMap((p) => p.sourceIds));
  const all = lens.sources ?? [];
  return {
    points,
    sources: all.filter((s) => cites.has(s.id)),
    cited: all.length > 0,
    body: billionPostBody(points),
  };
}

/** The server's English words, before the lens has loaded here. */
export function billionTextFromBody(body: string): BillionText {
  return {
    points: body
      .split("\n\n")
      .filter(Boolean)
      .map((text) => ({ text, example: null, sourceIds: [] })),
    sources: [],
    cited: true,
    body,
  };
}
