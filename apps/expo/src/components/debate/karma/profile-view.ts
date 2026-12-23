/**
 * What a public profile shows. Every stat is opt-in, and nothing here
 * orders people or posts by karma: activity is newest first.
 */
import type { Framework, PostKind, ProfileStat } from "@acme/validators";
import { FRAMEWORKS } from "@acme/validators";

/** The counts under the karma total, in display order. */
const COUNT_STATS = [
  "mindsChanged",
  "ownMindChanges",
  "wellArgued",
] as const satisfies readonly ProfileStat[];

export type ProfileStats = Partial<
  Record<Exclude<ProfileStat, "frameworks">, number>
>;

export function shownCounts(stats: ProfileStats) {
  return COUNT_STATS.flatMap((stat) => {
    const value = stats[stat];
    return value === undefined ? [] : [{ stat, value }];
  });
}

/**
 * How the count tiles sit: minds changed leads on the left when another
 * count is shown beside it, and the rest stack in a column on the right.
 */
export function countTiles(stats: ProfileStats) {
  const counts = shownCounts(stats);
  const lead = counts.find((count) => count.stat === "mindsChanged");
  if (!lead || counts.length === 1) return { lead: null, rest: counts };
  return { lead, rest: counts.filter((count) => count !== lead) };
}

/** Most-cited framework first; ties keep the frameworks' own order. */
export function frameworkRows(
  frameworks: Partial<Record<Framework, number>> | null,
) {
  if (!frameworks) return [];
  return FRAMEWORKS.flatMap((framework) => {
    const posts = frameworks[framework] ?? 0;
    return posts > 0 ? [{ framework, posts }] : [];
  }).sort((a, b) => b.posts - a.posts);
}

/** Someone else's profile with every count hidden. */
export function showsNoCounts(profile: {
  isYou: boolean;
  stats: ProfileStats;
  frameworks: Partial<Record<Framework, number>> | null;
}) {
  return (
    !profile.isYou &&
    Object.keys(profile.stats).length === 0 &&
    profile.frameworks === null
  );
}

interface RecentPost {
  id: string;
  kind: PostKind;
  debateQuestion: string;
  excerpt: string;
  createdAt: Date;
}
interface RecentMindChange {
  postId: string;
  debateQuestion: string;
  note: string | null;
  excerpt: string;
  createdAt: Date;
}

export type Activity =
  | ({ type: "post"; key: string } & RecentPost)
  | ({ type: "mind"; key: string } & RecentMindChange);

/** Posts and mind changes in one list, newest first. */
export function activity(recent: {
  posts: RecentPost[];
  mindChanges: RecentMindChange[];
}): Activity[] {
  return [
    ...recent.posts.map((p) => ({
      type: "post" as const,
      key: `p:${p.id}`,
      ...p,
    })),
    ...recent.mindChanges.map((m) => ({
      type: "mind" as const,
      key: `m:${m.postId}:${m.createdAt.getTime()}`,
      ...m,
    })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

/** "Priya S." → "Priya", for "Priya chose not to show any counts". */
export function firstName(publicName: string) {
  return publicName.split(/\s+/)[0] ?? publicName;
}

export type AgeUnit = "now" | "minutes" | "hours" | "days" | "weeks" | "years";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const YEAR = 365 * DAY;

/** How long ago, in the largest whole unit: "3d", "2w". */
export function age(from: Date, now: Date): { unit: AgeUnit; count: number } {
  const ms = Math.max(0, now.getTime() - from.getTime());
  if (ms < MINUTE) return { unit: "now", count: 0 };
  if (ms < HOUR) return { unit: "minutes", count: Math.floor(ms / MINUTE) };
  if (ms < DAY) return { unit: "hours", count: Math.floor(ms / HOUR) };
  if (ms < WEEK) return { unit: "days", count: Math.floor(ms / DAY) };
  if (ms < YEAR) return { unit: "weeks", count: Math.floor(ms / WEEK) };
  return { unit: "years", count: Math.floor(ms / YEAR) };
}
