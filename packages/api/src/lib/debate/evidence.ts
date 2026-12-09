import type { Debate } from "@acme/db/schema";
import type { SourceQuote, SourceQuoteInput } from "@acme/validators";

import { capturedSourceQuote, linkSourceQuote } from "./official";
import { loadMeasureGraph } from "./store";

/**
 * The one place a post's quoted source becomes what readers see. A source
 * never blocks a post: words Billion can't find are stored unchecked.
 *
 * A captured passage (picked from `sourcePassages`) is checked against the
 * measure's captured document; a link is stored as given, unchecked.
 */
export async function resolveSourceQuote(
  input: SourceQuoteInput,
  debate: typeof Debate.$inferSelect,
): Promise<SourceQuote> {
  if (input.type === "link") return linkSourceQuote(input.url, input.text);
  const loaded = debate.measureNumber
    ? await loadMeasureGraph(debate.electionDate, debate.measureNumber)
    : null;
  const source = loaded?.graph.sources.find((s) => s.id === input.sourceId);
  if (!loaded || !source)
    return { text: input.text, label: "a source", url: null, checked: false };
  return (
    capturedSourceQuote(loaded.graph, input.sourceId, input.text) ?? {
      text: input.text,
      label: `Prop ${source.number}'s ${source.role === "legal-text" ? "text" : "documents"}`,
      url: source.url,
      checked: false,
    }
  );
}
