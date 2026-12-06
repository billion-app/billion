import type { Grounding } from "../../bill-text/index.js";
import { createContentHash } from "../hash.js";

/** How much of a court opinion or government document research and the lens read. */
const EXCERPT_CHARS = 24_000;

/**
 * The opening of a court or government document, as research and the lens
 * read it. Those documents have no sectioned source yet, so a long one is cut
 * here, and only here, with the cut stated in the text the model reads.
 *
 * Bills never pass through this: they are read whole or as a digest, through
 * `groundingFor`.
 */
export function windowedExcerpt(fullText: string): Grounding {
  const text =
    fullText.length > EXCERPT_CHARS
      ? `${fullText.slice(0, EXCERPT_CHARS)}\n\n[Excerpt: the first ${EXCERPT_CHARS} of ${fullText.length} characters. The document continues past this point.]`
      : fullText;
  return { kind: "excerpt", text, key: createContentHash(fullText) };
}
