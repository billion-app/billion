/** What a clash needs to know about one post. */
export interface ClashPost {
  id: string;
  parentId: string | null;
  kind: string;
  /** Removed or closed posts never clash. */
  inactive: boolean;
  name: string;
  body: string;
}

export interface ClashSide {
  postId: string;
  name: string;
  body: string;
}

/** A claim the reader agrees with and a direct challenge to it they also agree with. */
export interface Clash {
  key: string;
  claim: ClashSide;
  challenge: ClashSide;
}

const side = (p: ClashPost): ClashSide => ({
  postId: p.id,
  name: p.name,
  body: p.body,
});

/**
 * The first clash the reader's own agreements make with `postId` as the claim
 * or the challenge. Only a direct challenge counts; conditions, proof asks,
 * back-ups and opposite-side arguments never clash. `posts` is oldest first.
 */
export function clashInvolving(
  postId: string,
  posts: readonly ClashPost[],
  agreed: ReadonlySet<string>,
): Clash | null {
  const byId = new Map(posts.map((p) => [p.id, p]));
  for (const challenge of posts) {
    if (challenge.kind !== "challenge" || !challenge.parentId) continue;
    const claim = byId.get(challenge.parentId);
    if (!claim || (claim.id !== postId && challenge.id !== postId)) continue;
    if (claim.inactive || challenge.inactive) continue;
    if (!agreed.has(claim.id) || !agreed.has(challenge.id)) continue;
    return {
      key: `${claim.id}:${challenge.id}`,
      claim: side(claim),
      challenge: side(challenge),
    };
  }
  return null;
}
