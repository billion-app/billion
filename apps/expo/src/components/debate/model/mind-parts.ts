/**
 * The parts of a post a reader can say changed their mind: each sentence, and
 * the quoted source. Indexes come from `mindSentences`, the same split the
 * server stores, so a part names the same words for everyone.
 */
import type { MindPart } from "@acme/validators";
import { mindSentences } from "@acme/validators";

export interface MindChoice {
  key: string;
  part: MindPart;
  text: string;
  /** Where a quoted source came from. */
  label: string | null;
}

export function mindChoices(
  body: string,
  source: { text: string; label: string } | null,
  byBillion = false,
): MindChoice[] {
  const sentences = mindSentences(body, byBillion).map(
    (text, index): MindChoice => ({
      key: `s${index}`,
      part: { type: "sentence", index },
      text,
      label: null,
    }),
  );
  return source
    ? [
        ...sentences,
        {
          key: "source",
          part: { type: "source" },
          text: source.text,
          label: source.label,
        },
      ]
    : sentences;
}

/** The chosen parts, in the post's order whatever order they were tapped. */
export function chosenParts(
  choices: readonly MindChoice[],
  chosen: ReadonlySet<string>,
): MindPart[] {
  return choices.filter((c) => chosen.has(c.key)).map((c) => c.part);
}

export function toggleChoice(
  chosen: ReadonlySet<string>,
  key: string,
): Set<string> {
  const next = new Set(chosen);
  if (!next.delete(key)) next.add(key);
  return next;
}
