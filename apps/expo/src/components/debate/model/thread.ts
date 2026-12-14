/**
 * Shapes a thread's flat reply list (oldest first, any depth) into rows a
 * list can render.
 */
import type { PostKind, Resolution } from "@acme/validators";
import { splitSentences } from "@acme/validators";

interface ReplyLike {
  id: string;
  kind: PostKind;
  body: string;
  removed: boolean;
  resolution: Resolution | null;
  target: { postId: string };
  author: { kind: string; name?: string };
}

export interface ThreadRow<T> {
  reply: T;
  /** 0 answers the thread's post; 1 answers a reply. Deeper threads stay at 1. */
  depth: 0 | 1;
  /** Who a reply answers when the indent alone can't show it. */
  answers: string | null;
}

/**
 * Depth-first, oldest first among siblings, so a reply sits under what it
 * answers. A reply whose parent isn't in the list joins the top level.
 */
export function threadRows<T extends ReplyLike>(
  replies: readonly T[],
  rootId: string,
): ThreadRow<T>[] {
  const ids = new Set(replies.map((r) => r.id));
  const children = new Map<string, T[]>();
  for (const reply of replies) {
    const parent = ids.has(reply.target.postId) ? reply.target.postId : rootId;
    children.set(parent, [...(children.get(parent) ?? []), reply]);
  }
  const byId = new Map(replies.map((r) => [r.id, r]));
  const rows: ThreadRow<T>[] = [];
  const walk = (parentId: string, level: number) => {
    for (const reply of children.get(parentId) ?? []) {
      const parent = byId.get(parentId);
      rows.push({
        reply,
        depth: level === 0 ? 0 : 1,
        answers: level >= 2 && parent?.author.name ? parent.author.name : null,
      });
      walk(reply.id, level + 1);
    }
  };
  walk(rootId, 0);
  return rows;
}

/** A post's first sentence without its full stop: "Only if courts keep that date". */
export function gist(body: string): string {
  const first = splitSentences(body)[0] ?? body;
  return first.replace(/[.]+$/, "");
}
