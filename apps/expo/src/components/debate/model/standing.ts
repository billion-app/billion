/**
 * The one line a post's row says about where it stands, most pressing first:
 * what waits on the reader, then a challenge its writer hasn't answered.
 * Nothing else earns the end of the row.
 */
export interface StandingFacts {
  waitingOnYou: number;
  openChallenges: number;
  closed: boolean;
  official: boolean;
}

export type Standing =
  | { tone: "owed"; count: number }
  | { tone: "unanswered"; count: number };

export function standing(post: StandingFacts): Standing | null {
  if (post.closed) return null;
  if (post.waitingOnYou > 0) return { tone: "owed", count: post.waitingOnYou };
  // An official guide can't answer, so it is never marked as owing one.
  if (!post.official && post.openChallenges > 0)
    return { tone: "unanswered", count: post.openChallenges };
  return null;
}
