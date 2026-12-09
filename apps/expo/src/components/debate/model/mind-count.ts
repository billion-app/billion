export interface MindFields {
  id: string;
  signals: { mindChanges: number };
  viewer: { mindChanged: boolean };
}

/**
 * A post as it reads once the viewer has changed their mind on it: marked as
 * theirs, and counted once. Changing your mind again adds nothing.
 */
export function withMindChanged<T extends MindFields>(post: T): T {
  if (post.viewer.mindChanged) return post;
  return {
    ...post,
    viewer: { ...post.viewer, mindChanged: true },
    signals: { ...post.signals, mindChanges: post.signals.mindChanges + 1 },
  };
}
