import { useQuery } from "@tanstack/react-query";

import type { VisualKey } from "@acme/validators";
import { matchVisual } from "@acme/validators";

import { trpc } from "~/utils/api";

/** The official guide's record of a ballot measure, once it has loaded. */
export function useMeasureRecord(number: string | undefined) {
  const guide = useQuery({
    ...trpc.civic.getCaliforniaGuide.queryOptions(),
    enabled: number !== undefined,
  });
  return guide.data?.measures.find((m) => String(m.number) === number);
}

/**
 * The drawing for a measure's subject. It comes from the measure's own words,
 * so it names the subject and never takes a side.
 */
export const measureSubject = (
  record: { title: string; officialSummary?: string } | undefined,
  question: string,
): VisualKey =>
  matchVisual(record?.title ?? question, record?.officialSummary ?? question) ??
  "voting";

/** The guide marks up its titles with asterisks. */
export const plainTitle = (title: string) => title.replaceAll("**", "");
