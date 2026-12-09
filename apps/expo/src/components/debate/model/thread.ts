/**
 * Shapes a thread's flat reply list (oldest first, any depth) into rows a
 * list can render, and works out what a post's answered requests say about it.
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

export type QuietLine =
  | { kind: "conditionAccepted"; id: string; text: string }
  | { kind: "challengeAccepted"; id: string; name: string }
  | { kind: "noProof"; id: string };

/**
 * What a post's settled requests add to it (P4: missing evidence shows as
 * missing). `resolutionOf` lets a one-tap answer that is still waiting to be
 * sent show before the server has it.
 */
export function quietLines<T extends ReplyLike>(
  postId: string,
  replies: readonly T[],
  resolutionOf: (reply: T) => Resolution | null = (r) => r.resolution,
): QuietLine[] {
  return replies.flatMap((reply): QuietLine[] => {
    if (reply.target.postId !== postId || reply.removed) return [];
    const resolution = resolutionOf(reply);
    if (reply.kind === "condition" && resolution === "accepted")
      return [
        { kind: "conditionAccepted", id: reply.id, text: gist(reply.body) },
      ];
    if (reply.kind === "challenge" && resolution === "accepted")
      return [
        {
          kind: "challengeAccepted",
          id: reply.id,
          name: reply.author.name ?? "",
        },
      ];
    if (reply.kind === "ask_proof" && resolution === "no_proof")
      return [{ kind: "noProof", id: reply.id }];
    return [];
  });
}

/** A post's first sentence without its full stop: "Only if courts keep that date". */
export function gist(body: string): string {
  const first = splitSentences(body)[0] ?? body;
  return first.replace(/[.]+$/, "");
}
