/**
 * What the path-to-law drawing may show, derived only from a bill's status,
 * and the curve it is drawn along.
 */
import type { BillStageId } from "./bill-progress";
import {
  billProgressFromStatus,
  billWasVetoed,
  stageIsReached,
} from "./bill-progress";

export type StopState = "cleared" | "next" | "ahead" | "stopped";

export interface JourneyStop {
  id: BillStageId;
  /** Which name and explanation the step uses in the word lists. */
  words:
    | "committee"
    | "house"
    | "assembly"
    | "senate"
    | "president"
    | "governor";
  state: StopState;
}

export interface LawJourney {
  stops: JourneyStop[];
  cleared: number;
  outcome: "moving" | "enacted" | "vetoed" | "ended";
  /**
   * Places on the road, counted in stops: 0 is the start, 1 to 4 are the
   * steps and 5 is the law itself.
   */
  goldNode: number;
  billNode: number;
}

export const LAW_NODE = 5;

export function lawJourney(
  status: string | null | undefined,
  jurisdiction?: string | null,
): LawJourney {
  const progress = billProgressFromStatus(status, jurisdiction);
  const vetoed = billWasVetoed(status);
  const ended = /\b(failed|withdrawn|dead|died)\b/iu.test(status ?? "");
  // A Senate bill reaches the Senate first, so draw the road in that order.
  const senateFirst =
    stageIsReached(progress, "senate") && !stageIsReached(progress, "house");
  const ordered = [...progress.stages].sort((a, b) => {
    if (!senateFirst) return 0;
    if (a.id === "senate" && b.id === "house") return -1;
    if (a.id === "house" && b.id === "senate") return 1;
    return 0;
  });
  const done = (id: BillStageId) =>
    stageIsReached(progress, id) && !(vetoed && id === "executive");
  const cleared = ordered.filter((stage) => done(stage.id)).length;
  const outcome = vetoed
    ? "vetoed"
    : cleared === ordered.length
      ? "enacted"
      : ended
        ? "ended"
        : "moving";
  const nextId =
    outcome === "moving"
      ? ordered.find((stage) => !done(stage.id))?.id
      : undefined;
  const stops = ordered.map(
    (stage): JourneyStop => ({
      id: stage.id,
      words:
        stage.id === "executive"
          ? stage.label === "Governor"
            ? "governor"
            : "president"
          : stage.label === "Assembly"
            ? "assembly"
            : stage.id,
      state:
        vetoed && stage.id === "executive"
          ? "stopped"
          : done(stage.id)
            ? "cleared"
            : stage.id === nextId
              ? "next"
              : "ahead",
    }),
  );
  const executiveNode = ordered.length;
  return {
    stops,
    cleared,
    outcome,
    goldNode:
      outcome === "enacted"
        ? LAW_NODE
        : outcome === "vetoed"
          ? executiveNode
          : cleared,
    // A bill still moving waits partway to its next step.
    billNode:
      outcome === "enacted"
        ? LAW_NODE
        : outcome === "vetoed"
          ? executiveNode - 0.42
          : cleared + 0.5,
  };
}

export interface Point {
  x: number;
  y: number;
}

/** Where each node sits: start, four steps zig-zagging, then the law. */
export function journeyNodes(width: number): Point[] {
  const left = 40;
  const right = width - 40;
  const middle = width / 2;
  return [
    { x: middle, y: 22 },
    { x: left, y: 100 },
    { x: right, y: 220 },
    { x: left, y: 340 },
    { x: right, y: 460 },
    { x: middle, y: 570 },
  ];
}

const SAMPLES = 28;

/** The road as one path, plus points along it so things can travel on it. */
export function journeyRoad(nodes: Point[]) {
  const [first] = nodes;
  if (!first) throw new Error("A road needs at least one point");
  let d = `M${first.x} ${first.y}`;
  const xs = [first.x];
  const ys = [first.y];
  const distances = [0];
  const nodeDistances = [0];
  let total = 0;
  for (let index = 1; index < nodes.length; index++) {
    const a = nodes[index - 1];
    const b = nodes[index];
    if (!a || !b) continue;
    // Leave and arrive vertically, so the road swings rather than cuts.
    const pull = (b.y - a.y) * 0.6;
    const c1 = { x: a.x, y: a.y + pull };
    const c2 = { x: b.x, y: b.y - pull };
    d += ` C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${b.x} ${b.y}`;
    for (let step = 1; step <= SAMPLES; step++) {
      const t = step / SAMPLES;
      const u = 1 - t;
      const at = (p0: number, p1: number, p2: number, p3: number) =>
        u * u * u * p0 +
        3 * u * u * t * p1 +
        3 * u * t * t * p2 +
        t * t * t * p3;
      const x = at(a.x, c1.x, c2.x, b.x);
      const y = at(a.y, c1.y, c2.y, b.y);
      total += Math.hypot(x - (xs.at(-1) ?? x), y - (ys.at(-1) ?? y));
      xs.push(x);
      ys.push(y);
      distances.push(total);
    }
    nodeDistances.push(total);
  }
  return { d, xs, ys, distances, nodeDistances, length: total };
}

/** Distance along the road for a place counted in nodes, such as 2.5. */
export function distanceAtNode(nodeDistances: number[], node: number): number {
  const last = nodeDistances.length - 1;
  const clamped = Math.max(0, Math.min(node, last));
  const from = nodeDistances[Math.floor(clamped)] ?? 0;
  const to = nodeDistances[Math.ceil(clamped)] ?? from;
  return from + (to - from) * (clamped - Math.floor(clamped));
}
