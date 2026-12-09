import type { Debate } from "@acme/db/schema";
import type { SourceQuote, SourceQuoteInput } from "@acme/validators";

import { capturedSourceQuote } from "./official";
import { loadMeasureGraph } from "./store";

/**
 * The one place a post's quoted source becomes what readers see. A source
 * never blocks a post: words Billion can't establish are stored with the
 * state it reached.
 *
 * Words from one of the measure's captured documents are matched against the
 * captured copy; anything else is stored unchecked until link fetching lands.
 */
export async function resolveSourceQuote(
  input: SourceQuoteInput,
  debate: typeof Debate.$inferSelect,
): Promise<SourceQuote> {
  const unchecked: SourceQuote = {
    text: input.text,
    label: input.url ? new URL(input.url).hostname.replace(/^www\./, "") : "",
    url: input.url ?? null,
    check: "unchecked",
    via: input.via,
    snapshotId: null,
    screenshotId: input.screenshotId ?? null,
  };
  if (!input.url || !debate.measureNumber) return unchecked;
  const loaded = await loadMeasureGraph(
    debate.electionDate,
    debate.measureNumber,
  );
  const source = loaded?.graph.sources.find((s) => s.url === input.url);
  if (!loaded || !source) return unchecked;
  const captured = capturedSourceQuote(loaded.graph, source.id, input.text);
  return captured
    ? { ...captured, via: input.via, screenshotId: unchecked.screenshotId }
    : { ...unchecked, check: "not_found" };
}
