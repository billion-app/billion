import { useQuery } from "@tanstack/react-query";

import type { VisualKey } from "@acme/validators";
import { matchVisual } from "@acme/validators";

import { trpc } from "~/utils/api";

/**
 * The drawing for a ballot measure's debate, so the feed and the debate show
 * the same one. It comes from the measure's own words, so it names the subject
 * and never takes a side.
 */
export function useMeasureSubject(
  number: string | undefined,
  question: string,
): VisualKey {
  const guide = useQuery({
    ...trpc.civic.getCaliforniaGuide.queryOptions(),
    enabled: number !== undefined,
  });
  const record = guide.data?.measures.find((m) => String(m.number) === number);
  return (
    matchVisual(
      record?.title ?? question,
      record?.officialSummary ?? question,
    ) ?? "voting"
  );
}
