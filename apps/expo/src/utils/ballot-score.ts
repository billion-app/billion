/** Which side is ahead on each ballot question, from reported counts only. */
import type { VisualKey } from "@acme/validators";
import { VISUAL_KEYS, VISUAL_LIBRARY } from "@acme/validators";

export type Side = "yes" | "no" | "tied";

interface MeasureStanding {
  kind: string;
  result?: unknown;
}

export function leadingSide(
  standing: MeasureStanding | undefined,
): Side | undefined {
  if (standing?.kind !== "official") return undefined;
  const result = standing.result as
    | { totalVotes: number; yes: { standing: string } }
    | undefined;
  if (!result?.totalVotes) return undefined;
  if (result.yes.standing === "tied") return "tied";
  return result.yes.standing === "leading" ? "yes" : "no";
}

export function ballotScore(sides: readonly (Side | undefined)[]) {
  const count = (side: Side) => sides.filter((s) => s === side).length;
  const [yes, no, tied] = [count("yes"), count("no"), count("tied")];
  return { yes, no, tied, counted: yes + no + tied, total: sides.length };
}

/** The question to show first: the counted one nearest to half and half. */
export function closestQuestion(
  shares: readonly (number | undefined)[],
): number {
  let best = 0;
  let margin = Infinity;
  shares.forEach((share, index) => {
    if (share !== undefined && Math.abs(share - 50) < margin) {
      margin = Math.abs(share - 50);
      best = index;
    }
  });
  return best;
}

/** A near-even share keeps a decimal, so a lead never reads as "50%". */
export function sharePercent(share: number): string {
  const whole = Math.round(share);
  return `${whole === 50 && share !== 50 ? share.toFixed(1) : whole}%`;
}

/**
 * The drawing for a ballot question. Money is how most of them work, so it is
 * the picture only when the title names nothing else; of several subjects the
 * one named first wins.
 */
export function questionSubject(title: string): VisualKey {
  const first = (key: VisualKey) =>
    title.search(new RegExp(VISUAL_LIBRARY[key].words.source, "i"));
  const [subject] = VISUAL_KEYS.filter(
    (key) => key !== "money" && key !== "town" && first(key) >= 0,
  ).sort((a, b) => first(a) - first(b));
  return (
    subject ??
    (first("money") >= 0 ? "money" : first("town") >= 0 ? "town" : "voting")
  );
}
