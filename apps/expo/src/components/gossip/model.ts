import type { CharacterId, CommunityId, Post } from "./content";
import { CAST, OPENERS, POSTS } from "./content";

export type Feed = "home" | "following" | "favorites";

export const isCharacter = (value: unknown): value is CharacterId =>
  typeof value === "string" && Object.hasOwn(CAST, value);

export const postById = (id: unknown): Post | undefined =>
  POSTS.find((post) => post.id === id);

export const openerFor = (community: unknown) =>
  OPENERS.find((opener) => opener.community === community);

export const postsIn = (community: CommunityId) =>
  POSTS.filter((post) => post.community === community);

/** Fisher-Yates with the random source passed in, so tests can fix it. */
export function shuffled<T>(items: readonly T[], random = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** Threads says how many answers a comment has; here that is the real number. */
export const replyCount = (community: CommunityId) => postsIn(community).length;

/** What the answer to "would this hit you?" is, by the bracket tapped. */
export const HIT_OPTIONS = [
  {
    label: "Under $1 milli",
    answer: "Then this bill adds $0 to your tax.",
  },
  {
    label: "$1 to $2 milli",
    answer:
      "Single: 10¢ on each dollar past $1 milli. Married and filing together: $0.",
  },
  {
    label: "Over $2 milli",
    answer:
      "10¢ extra on each dollar past your line: $1 milli single, $2 milli married.",
  },
] as const;

/** The real bill the money thread retells. */
export const MONEY_BILL = { number: "H.R. 8294", title: /surtax/i } as const;

/**
 * Billion's own record of that bill, if it has one. Bill numbers repeat from
 * one Congress to the next, so the name has to match too.
 */
export const findBill = <T extends { billNumber?: string; title: string }>(
  results: readonly T[],
  bill: { number: string; title: RegExp } = MONEY_BILL,
): T | undefined =>
  results.find(
    (result) =>
      result.billNumber === bill.number && bill.title.test(result.title),
  );
