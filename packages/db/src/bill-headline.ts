/** Lists read best at 60–70 characters; the column allows a little slack. */
export const BILL_HEADLINE_TARGET_CHARS = 70;
export const BILL_HEADLINE_MAX_CHARS = 80;

export type BillHeadlineResult =
  | { ok: true; headline: string }
  | { ok: false; reason: string };

/**
 * Normalize a generated headline, or say why it cannot be one. A headline that
 * is too long is rejected rather than cut, because a clipped line is exactly
 * what headlines exist to replace.
 */
export function parseBillHeadline(value: string): BillHeadlineResult {
  const headline = value
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:headline:\s*)/i, "")
    .replace(/^["'“‘*]+|["'”’*]+$/gu, "")
    .replace(/(?<![.\s][\p{L}])\.$/u, "")
    .trim();
  if (!headline) return { ok: false, reason: "is empty" };
  if (headline.length > BILL_HEADLINE_MAX_CHARS) {
    return {
      ok: false,
      reason: `is ${headline.length} characters, over the ${BILL_HEADLINE_MAX_CHARS}-character limit`,
    };
  }
  if (/(?:…|\.\.\.)$/u.test(headline)) {
    return { ok: false, reason: "ends mid-thought with an ellipsis" };
  }
  if (isTitleCase(headline)) {
    return {
      ok: false,
      reason: "is in Title Case; capitalize only the first word and names",
    };
  }
  return { ok: true, headline };
}

/** "Communities With Dirty Water Would Get Upgrades" reads as a label, not news. */
function isTitleCase(headline: string): boolean {
  const words = headline
    .split(" ")
    .slice(1)
    .filter((w) => /^\p{L}{4,}/u.test(w));
  const capitalized = words.filter((w) => /^\p{Lu}/u.test(w));
  return capitalized.length >= 3 && capitalized.length / words.length > 0.5;
}
