/**
 * Orders the debate feed by what the reader seems to care about, from quiet
 * signals rather than likes and shares. A signal names a question and its
 * subject, never a side, so ranking can choose which questions come first and
 * can never favour Yes or No.
 */

export type SignalKind =
  | "dwell"
  | "open"
  | "expand"
  | "map"
  | "write"
  | "save"
  | "more"
  | "less";

export interface Signal {
  kind: SignalKind;
  key: string;
  subject: string;
  at: number;
  /** How long the question was on screen, for "dwell". */
  ms?: number;
}

export interface Rankable {
  key: string;
  subject: string;
  /** When a person last posted, if anyone has. */
  lastActivityAt: number | null;
}

export type Reason = "replies" | "unfinished" | "similar" | "different";

export interface Ranked {
  key: string;
  reason: Reason | null;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Taste fades over a week; what you are doing right now counts extra. */
const LONG_HALF_LIFE = 7 * DAY;
const SESSION_HALF_LIFE = 30 * MINUTE;
const SKIM_MS = 800;
const DWELL_CAP_MS = 20_000;
/** Every fourth place goes to something outside the reader's habits. */
const EXPLORE_EVERY = 4;

const WEIGHT: Record<Exclude<SignalKind, "dwell">, number> = {
  expand: 2,
  open: 3,
  map: 3,
  save: 4,
  write: 5,
  more: 6,
  less: -8,
};

export function signalWeight(signal: Signal): number {
  if (signal.kind !== "dwell") return WEIGHT[signal.kind];
  const ms = signal.ms ?? 0;
  return ms < SKIM_MS ? -0.25 : Math.min(ms, DWELL_CAP_MS) / 10_000;
}

const decayed = (signal: Signal, now: number) => {
  const age = Math.max(0, now - signal.at);
  return (
    signalWeight(signal) *
    (0.5 ** (age / LONG_HALF_LIFE) + 1.5 * 0.5 ** (age / SESSION_HALF_LIFE))
  );
};

function scored(
  item: Rankable,
  signals: readonly Signal[],
  affinity: number,
  now: number,
) {
  const own = signals.filter((s) => s.key === item.key);
  const lastSeen = own.reduce((latest, s) => Math.max(latest, s.at), 0);
  const replies =
    own.length > 0 && (item.lastActivityAt ?? 0) > lastSeen ? 4 : 0;
  const opened = own.some((s) => s.kind === "open" && now - s.at < 3 * DAY);
  const unfinished = opened && !own.some((s) => s.kind === "write") ? 3 : 0;
  // Shown again and again without a second look: let it rest.
  const engaged = own.reduce(
    (latest, s) => (s.kind === "dwell" ? latest : Math.max(latest, s.at)),
    0,
  );
  const ignored = own.filter((s) => s.kind === "dwell" && s.at > engaged);
  const fatigue = Math.min(3, Math.max(0, ignored.length - 2) * 0.5);
  const unwanted = own.some((s) => s.kind === "less") ? 10 : 0;
  const unseen = own.length === 0;
  // Squashed, so one long evening on a subject cannot bury everything else.
  const similar = (6 * affinity) / (6 + Math.abs(affinity));
  const score =
    similar + replies + unfinished + (unseen ? 1.5 : 0) - fatigue - unwanted;
  const reason: Reason | null = replies
    ? "replies"
    : unfinished
      ? "unfinished"
      : similar > 2
        ? "similar"
        : null;
  return { key: item.key, score, reason, explore: unseen && affinity <= 0 };
}

export function rankFeed(
  items: readonly Rankable[],
  signals: readonly Signal[],
  now: number,
): Ranked[] {
  // With nothing learned yet, the ballot keeps its own order.
  if (!signals.length) return items.map(({ key }) => ({ key, reason: null }));
  const taste = new Map<string, number>();
  for (const s of signals)
    taste.set(s.subject, (taste.get(s.subject) ?? 0) + decayed(s, now));
  const sorted = items
    .map((item) => scored(item, signals, taste.get(item.subject) ?? 0, now))
    .sort((a, b) => b.score - a.score);

  const out: Ranked[] = [];
  while (sorted.length) {
    const exploring = out.length % EXPLORE_EVERY === EXPLORE_EVERY - 1;
    const found = exploring ? sorted.findIndex((s) => s.explore) : -1;
    const [next] = sorted.splice(Math.max(found, 0), 1);
    if (!next) break;
    out.push({
      key: next.key,
      reason: found >= 0 ? "different" : next.reason,
    });
  }
  return out;
}
