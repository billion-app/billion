import type { CourtParties } from "@acme/validators";

const ET_AL = /(?:^|[\s,]+)et\.?\s+al\.?[\s,]*$/i;
const VERSUS = /\s+(?:v\.?|vs\.?)\s+/i;
const IN_RE = /^in\s+re:?\s+/i;

function side(raw: string): { name: string; hasOthers: boolean } {
  const hasOthers = ET_AL.test(raw);
  const name = raw
    .replace(ET_AL, "")
    .replace(/[\s,;]+$/, "")
    .trim();
  return { name, hasOthers };
}

/**
 * Reads "A v. B" or "In re: X" from a case caption. Returns null for anything
 * else, so a reader sees no parties line rather than a wrong one. Expects the
 * caption as the scraper stores it, already in readable case.
 */
export function parseCourtCaption(caption: string): CourtParties | null {
  const text = caption.trim();
  if (IN_RE.test(text)) {
    const { name } = side(text.replace(IN_RE, ""));
    return name ? { kind: "in_re", subject: name } : null;
  }
  const match = VERSUS.exec(text);
  if (!match) return null;
  const first = side(text.slice(0, match.index));
  const second = side(text.slice(match.index + match[0].length));
  if (!first.name || !second.name) return null;
  return {
    kind: "versus",
    first: first.name,
    firstHasOthers: first.hasOthers,
    second: second.name,
    secondHasOthers: second.hasOthers,
  };
}

/** Appeals have appellants, not plaintiffs, so the reader line stays neutral. */
export function isAppealsCourt(courtName: string): boolean {
  return /court of appeals/i.test(courtName);
}
