/**
 * Nacho's debate map (#640), laid out from our posts: the question at the top,
 * Yes arguments hanging to the left and No to the right, and each reply one
 * row further down inside its column. Pure, so it is tested without a device.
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

export interface MapNode {
  id: string;
  x: number;
  y: number;
  depth: number;
  /** The answer this branch grows from. */
  answer: "yes" | "no" | null;
}

export interface MapEdge {
  id: string;
  fromId: string;
  /** `null` is the question at the centre. */
  toId: string | null;
  relation: Relation;
  /** A second use of a claim already placed: the map's cross-references. */
  cross: boolean;
}

export interface MapDrawing {
  width: number;
  height: number;
  /** Where the question sits. */
  root: { x: number; y: number };
  nodes: MapNode[];
  edges: MapEdge[];
}

const ROW = 92;
const TOP = 40;
const MARGIN = 16;
/** The narrowest column in which two circles do not touch. */
const SLOT = 52;

/**
 * Lays the map out as a family tree hanging from the question: reasons for yes
 * on the left, reasons for no on the right, and whatever answers a claim one row
 * further down, inside its column. Depth goes down the page, which a phone can
 * always scroll. Each claim is drawn once; further uses become extra lines,
 * which is what makes the shape a map and not a tree.
 */
export function layoutMap(
  claims: readonly { id: string }[],
  links: readonly LinkShape[],
  width: number,
): MapDrawing {
  const parent = new Map<string, LinkShape>();
  const depthOf = new Map<string, number>();
  const answerOf = new Map<string, "yes" | "no" | null>();
  const children = new Map<string, string[]>();

  const roots = linksInto(links, claims, null);
  const queue: string[] = [];
  for (const link of roots) {
    if (depthOf.has(link.fromId)) continue;
    parent.set(link.fromId, link);
    depthOf.set(link.fromId, 1);
    answerOf.set(link.fromId, link.relation === "no" ? "no" : "yes");
    queue.push(link.fromId);
  }
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    for (const link of linksInto(links, claims, id)) {
      if (depthOf.has(link.fromId)) continue;
      parent.set(link.fromId, link);
      depthOf.set(link.fromId, (depthOf.get(id) ?? 1) + 1);
      answerOf.set(link.fromId, answerOf.get(id) ?? null);
      children.set(id, [...(children.get(id) ?? []), link.fromId]);
      queue.push(link.fromId);
    }
  }

  const leaves = (id: string): number =>
    (children.get(id) ?? []).reduce((sum, child) => sum + leaves(child), 0) ||
    1;

  const sides = (["yes", "no"] as const).map((answer) =>
    [...depthOf]
      .filter(([id, depth]) => depth === 1 && answerOf.get(id) === answer)
      .map(([id]) => id),
  );
  const columns = sides.map((side) =>
    side.reduce((sum, id) => sum + leaves(id), 0),
  );
  const half = Math.max(
    (width - MARGIN * 2) / 2,
    SLOT * Math.max(...columns, 1),
  );

  const nodes: MapNode[] = [];
  const place = (id: string, from: number, to: number) => {
    const depth = depthOf.get(id) ?? 1;
    // A slight sway keeps a long chain of replies from reading as one line.
    const sway = (to - from > SLOT * 1.5 ? 18 : 0) * (depth % 2 ? -1 : 1);
    nodes.push({
      id,
      x: (from + to) / 2 + sway,
      y: TOP + depth * ROW,
      depth,
      answer: answerOf.get(id) ?? null,
    });
    const total = leaves(id);
    let start = from;
    for (const child of children.get(id) ?? []) {
      const span = ((to - from) * leaves(child)) / total;
      place(child, start, start + span);
      start += span;
    }
  };

  sides.forEach((side, index) => {
    const total = columns[index] ?? 0;
    let start = MARGIN + index * half;
    for (const id of side) {
      const span = (half * leaves(id)) / total;
      place(id, start, start + span);
      start += span;
    }
  });

  const placed = new Set(nodes.map((node) => node.id));
  const edges = links
    .filter(
      (link) =>
        placed.has(link.fromId) && (!link.toId || placed.has(link.toId)),
    )
    .map((link) => ({
      id: link.id,
      fromId: link.fromId,
      toId: link.toId,
      relation: link.relation,
      cross: parent.get(link.fromId)?.id !== link.id,
    }));

  return {
    width: MARGIN * 2 + half * 2,
    height: TOP + Math.max(0, ...nodes.map((node) => node.depth)) * ROW + 44,
    root: { x: MARGIN + half, y: TOP },
    nodes,
    edges,
  };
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
