/**
 * The debate map, laid out from our posts: Yes arguments, then No, each with
 * its replies indented beneath it like an outline. It scrolls one way, down,
 * and fits any phone's width. Pure, so it is tested without a device.
 */
import type { PostKind, Side } from "@acme/validators";

export type Relation = "yes" | "no" | "supports" | "challenges" | "condition";

export interface LinkShape {
  id: string;
  fromId: string;
  toId: string | null;
  relation: Relation;
}

/** What a post does to the one above it, drawn as one kind of line. */
const RELATION: Record<Exclude<PostKind, "argument">, Relation> = {
  back_up: "supports",
  proof: "supports",
  challenge: "challenges",
  condition: "condition",
  ask_proof: "condition",
};

/** Each post's one line: to the question for an argument, else to its parent. */
export function mapLinks(
  posts: readonly {
    id: string;
    parentId: string | null;
    kind: PostKind;
    side: Side | null;
  }[],
): LinkShape[] {
  return posts.map((post) => ({
    id: post.id,
    fromId: post.id,
    toId: post.parentId,
    relation:
      post.kind === "argument"
        ? post.side === "no"
          ? "no"
          : "yes"
        : RELATION[post.kind],
  }));
}

/**
 * The links into one place, in the order the server ranked their claims.
 * `toId` of `null` is the question itself.
 */
export function linksInto<L extends LinkShape>(
  links: readonly L[],
  claims: readonly { id: string }[],
  toId: string | null,
  relations?: readonly Relation[],
): L[] {
  const rank = new Map(claims.map((claim, index) => [claim.id, index]));
  return links
    .filter(
      (link) =>
        link.toId === toId && (!relations || relations.includes(link.relation)),
    )
    .sort((a, b) => (rank.get(a.fromId) ?? 0) - (rank.get(b.fromId) ?? 0));
}

/**
 * One post on the map, in reading order. The map is an outline that fits the
 * phone's width: Yes arguments, then No, each with its replies indented under
 * it. Lines in the left gutter show which post a reply answers.
 */
export interface OutlineRow {
  id: string;
  /** 1 for an argument, 2 for a reply to it, and so on. */
  depth: number;
  answer: "yes" | "no";
  /** What this post does to the one it answers; `yes` or `no` for an argument. */
  relation: Relation;
  /**
   * One entry per ancestor column, outermost first (`depth - 1` of them).
   * True where that ancestor has a later reply, so its line runs on past this
   * row. The last entry is the parent's own column.
   */
  rails: boolean[];
  /** Whether replies hang under this post, so a line leaves its picture. */
  hasReplies: boolean;
}

export interface MapOutline {
  yes: OutlineRow[];
  no: OutlineRow[];
}

/**
 * Lays the debate out as two outlines, Yes and No, in the order the server
 * ranked the posts. Each post appears once, under the first post it answers;
 * a reply whose parent is missing is left out rather than floated loose.
 */
export function outlineMap(
  claims: readonly { id: string }[],
  links: readonly LinkShape[],
): MapOutline {
  const placed = new Set<string>();
  const outline: MapOutline = { yes: [], no: [] };

  const visit = (
    link: LinkShape,
    depth: number,
    answer: "yes" | "no",
    rails: boolean[],
  ) => {
    placed.add(link.fromId);
    const replies = linksInto(links, claims, link.fromId).filter(
      (reply) => !placed.has(reply.fromId),
    );
    // Claim them now, so a post linked twice sits under its first parent.
    for (const reply of replies) placed.add(reply.fromId);
    outline[answer].push({
      id: link.fromId,
      depth,
      answer,
      relation: link.relation,
      rails,
      hasReplies: replies.length > 0,
    });
    replies.forEach((reply, index) => {
      // The outer columns run on as they did past this post; this post's own
      // column carries on only while more of its replies remain.
      visit(reply, depth + 1, answer, [...rails, index < replies.length - 1]);
    });
  };

  for (const link of linksInto(links, claims, null)) {
    if (placed.has(link.fromId)) continue;
    visit(link, 1, link.relation === "no" ? "no" : "yes", []);
  }
  return outline;
}

/** A sawtooth between two points, the drawn mark of a challenge. */
export function zigzag(
  from: { x: number; y: number },
  to: { x: number; y: number },
  step = 9,
  swing = 3.5,
): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const teeth = Math.max(2, Math.round(length / step));
  const nx = length ? -dy / length : 0;
  const ny = length ? dx / length : 0;
  let path = `M${from.x} ${from.y}`;
  for (let i = 1; i < teeth; i += 1) {
    const t = i / teeth;
    const side = i % 2 ? swing : -swing;
    path += ` L${(from.x + dx * t + nx * side).toFixed(1)} ${(from.y + dy * t + ny * side).toFixed(1)}`;
  }
  return `${path} L${to.x} ${to.y}`;
}
