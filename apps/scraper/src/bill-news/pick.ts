import type { NewsStory } from "../court-news/news-feed.js";
import type { BillRecord, ScoutedBill } from "./bill.js";

/**
 * Titles of measures that honour or name something and change nothing. A
 * resolution that takes a position ("expressing the sense of the Senate that")
 * is not here: that is policy readers argue about.
 */
const CEREMONIAL_TITLE: readonly RegExp[] = [
  /^to designate the (?:facility|clinic|outpatient|medical|community|post|building|courthouse|bridge|highway|dam|lake|trail|national)/i,
  /^to name\b/i,
  /^(?:an? )?(?:(?:concurrent|joint|simple) )?(?:resolution )?(?:designating|commemorating|recognizing|recognising|honou?ring|congratulating|celebrating|remembering|mourning|acknowledging|observing)\b/i,
  /^(?:an? )?(?:(?:concurrent|joint|simple) )?(?:resolution )?supporting the (?:designation|goals and ideals)\b/i,
  /\b(?:awareness|appreciation|recognition) (?:day|week|month)\b/i,
  /\bnational [\w\s-]{1,40}? (?:day|week|month)\b/i,
];

export function isCeremonial(title: string): boolean {
  const text = title.replace(/\s+/g, " ").trim();
  return CEREMONIAL_TITLE.some((pattern) => pattern.test(text));
}

/** Stories counted once each, plus each outlet that ran the same story. */
export function coverage(bill: Pick<ScoutedBill, "stories">): number {
  return bill.stories.reduce(
    (total, story) => total + 1 + story.alsoReportedBy.length,
    0,
  );
}

const latest = (bill: Pick<ScoutedBill, "stories">) =>
  Math.max(...bill.stories.map((story) => story.publishedAt.valueOf()));

/** One entry per bill, the bills with the widest coverage first. */
export function groupAndRank(
  resolved: readonly { bill: BillRecord; story: NewsStory }[],
): ScoutedBill[] {
  const byNumber = new Map<string, ScoutedBill>();
  for (const { bill, story } of resolved) {
    const known = byNumber.get(bill.billNumber);
    if (!known) byNumber.set(bill.billNumber, { ...bill, stories: [story] });
    else if (!known.stories.some(({ url }) => url === story.url))
      known.stories.push(story);
  }
  return [...byNumber.values()].sort(
    (a, b) =>
      coverage(b) - coverage(a) ||
      latest(b) - latest(a) ||
      a.billNumber.localeCompare(b.billNumber),
  );
}
