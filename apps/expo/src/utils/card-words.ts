/**
 * What a card says at a glance. The large line is the plain explanation, and
 * the official title is returned apart from it, so the two are never confused:
 * the record's page always names it, and a list shows it when two records share
 * a plain line.
 */

/** A title as a heading: official titles often end in a stray full stop. */
export function headingTitle(title: string): string {
  return title.trim().replace(/(?<![.\s][\p{L}])[.。]$/u, "");
}

/** Longer than this and a "plain line" is no longer read at a glance. */
const LONGEST = 140;

export function cardWords({
  title,
  description,
  enacted,
}: {
  title: string;
  description?: string | null;
  /** The record is already law. */
  enacted: boolean;
}): { headline: string; official?: string } {
  const official = headingTitle(title);
  const plain = description?.trim().replace(/\*\*/g, "");
  const usable =
    !!plain &&
    plain.length <= LONGEST &&
    headingTitle(plain).toLocaleLowerCase() !== official.toLocaleLowerCase() &&
    // A summary written before the law passed would now mislead.
    !(enacted && /\b(would|could)\b/i.test(plain));
  return usable ? { headline: plain, official } : { headline: official };
}

/**
 * Records whose plain line is word for word another's in the same list. Their
 * cards need the official title too, or two records read as one.
 */
export function sharedWords(
  items: readonly { id: string; description?: string | null }[],
): Set<string> {
  const first = new Map<string, string>();
  const shared = new Set<string>();
  for (const { id, description } of items) {
    const line = description?.trim().toLocaleLowerCase();
    if (!line) continue;
    const other = first.get(line);
    if (other === undefined) first.set(line, id);
    else if (other !== id) shared.add(other).add(id);
  }
  return shared;
}
