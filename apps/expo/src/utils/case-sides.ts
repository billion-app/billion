/**
 * The two names in a case caption. Returns null for captions that are not
 * one side against another, so nothing invents an opponent.
 */
export function caseSides(title: string): [string, string] | null {
  const match = /^(.+?)\s+vs?\.\s+(.+)$/iu.exec(title.trim());
  const first = match?.[1]?.trim();
  const second = match?.[2]?.trim();
  return first && second ? [first, second] : null;
}

/** The letter that stands for a party, skipping a leading article. */
export function sideInitial(name: string): string {
  const [letter] = Array.from(name.replace(/^the\s+/iu, "").trim());
  return (letter ?? "").toLocaleUpperCase();
}
