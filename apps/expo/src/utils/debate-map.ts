/**
 * Reading a debate map on the phone: what joins to what, the order the two
 * answers are shown in, where each circle sits in the drawing, and which claims
 * already say what a writer is typing. Pure, so it is tested without a device.
 */

import { DEBATE_CONSISTENCY_MIN } from "@acme/validators/debate";

export type Relation = "yes" | "no" | "supports" | "challenges" | "condition";

/**
 * Whether a draft has what its kind of post needs. A reason names its side
 * and a challenge names what it disputes, so neither is posted on a default
 * the writer never chose. A request for proof needs only the words it asks
 * about: its note is optional.
 */
export function draftReady(draft: {
  mode: "reason" | "challenge" | "support" | "condition" | "proof";
  /** Characters written, and how many the post may hold. */
  length: number;
  limit: number;
  side?: "yes" | "no";
  aim?: string | null;
  /** Words of the target are picked. */
  quoted: boolean;
  /** No chart or poll was started and left unfinished. */
  attachmentReady: boolean;
}): boolean {
  if (draft.length > draft.limit) return false;
  if (draft.mode === "proof") return draft.quoted;
  if (draft.length === 0 || !draft.attachmentReady) return false;
  if (draft.mode === "reason") return !!draft.side;
  if (draft.mode === "challenge") return !!draft.aim;
  return true;
}

/** A record with nothing to show yet: every row would read none or zero. */
export function recordIsEmpty(record: {
  challenged: number;
  checkedQuotes: number;
  changedMinds: number;
  gaveUp: number;
  positions: number;
}): boolean {
  return (
    record.challenged === 0 &&
    record.checkedQuotes === 0 &&
    record.changedMinds === 0 &&
    record.gaveUp === 0 &&
    record.positions < DEBATE_CONSISTENCY_MIN
  );
}

export interface LinkShape {
  id: string;
  fromId: string;
  toId: string | null;
  relation: Relation;
}

export interface ClaimShape {
  id: string;
  body: string;
  kind: "point" | "belief";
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

/** Where a claim is used: every place it argues, backs or challenges. */
export function linksFrom<L extends LinkShape>(
  links: readonly L[],
  fromId: string,
): L[] {
  return links.filter((link) => link.fromId === fromId);
}

/** One reply to a claim: another claim, or a request for proof. */
export interface Answer<Face> {
  toId: string;
  /** Set when the reply is itself a claim, which can be answered in turn. */
  claimId?: string;
  at: Date;
  /** Who wrote it; `null` when there is nobody to show. */
  person: string | null;
  face: Face;
}

/**
 * Everyone who replied under a claim at any depth: nearest replies first,
 * oldest first among those, and each person once.
 */
export function repliersUnder<Face>(
  rootId: string,
  answers: readonly Answer<Face>[],
): Face[] {
  const faces = new Map<string, Face>();
  const visited = new Set([rootId]);
  let level = [rootId];
  while (level.length) {
    const found = answers
      .filter(
        (answer) =>
          level.includes(answer.toId) &&
          !(answer.claimId && visited.has(answer.claimId)),
      )
      .sort((a, b) => a.at.getTime() - b.at.getTime());
    level = [];
    for (const answer of found) {
      if (answer.claimId) {
        if (visited.has(answer.claimId)) continue;
        visited.add(answer.claimId);
        level.push(answer.claimId);
      }
      if (answer.person && !faces.has(answer.person))
        faces.set(answer.person, answer.face);
    }
  }
  return [...faces.values()];
}

/** The two answers take turns, so neither one owns the top of the page. */
export function takeTurns<T>(first: readonly T[], second: readonly T[]): T[] {
  const merged: T[] = [];
  for (let i = 0; i < Math.max(first.length, second.length); i += 1) {
    const a = first[i];
    const b = second[i];
    if (a !== undefined) merged.push(a);
    if (b !== undefined) merged.push(b);
  }
  return merged;
}

/** A stable coin flip per bill for which answer opens the list. */
export function opensWithYes(billId: string): boolean {
  let sum = 0;
  for (const char of billId) sum += char.charCodeAt(0);
  return sum % 2 === 0;
}

export function ageOf(
  created: Date,
  now = new Date(),
): { unit: "now" | "minutes" | "hours" | "days"; count: number } {
  const minutes = Math.floor((now.getTime() - created.getTime()) / 60_000);
  if (minutes < 1) return { unit: "now", count: 0 };
  if (minutes < 60) return { unit: "minutes", count: minutes };
  if (minutes < 1440) return { unit: "hours", count: Math.floor(minutes / 60) };
  return { unit: "days", count: Math.floor(minutes / 1440) };
}

const COMMON = new Set(
  "about after also because been being bill does from have into more most should that their them then there these they this those what when which will with would could only than your".split(
    " ",
  ),
);

function tellingWords(text: string): Set<string> {
  return new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []).filter(
      (word) => !COMMON.has(word),
    ),
  );
}

/**
 * Claims that share enough telling words with a draft to be worth reusing. A
 * hint only: the writer decides whether it is the same idea.
 */
export function similarClaims<T extends ClaimShape>(
  draft: string,
  claims: readonly T[],
  limit = 2,
): T[] {
  const words = tellingWords(draft);
  if (words.size < 3) return [];
  return claims
    .map((claim) => {
      const other = tellingWords(claim.body);
      const shared = [...words].filter((word) => other.has(word)).length;
      return { claim, shared, score: shared / Math.max(1, words.size) };
    })
    .filter((item) => item.shared >= 3 && item.score >= 0.4)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.claim);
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
