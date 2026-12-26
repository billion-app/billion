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
  | "less"
  | "read"
  | "react"
  | "reply"
  | "flip"
  | "stay";

export interface Signal {
  kind: SignalKind;
  key: string;
  subject: string;
  at: number;
  /** How long it was on screen, for "dwell" and "stay". */
  ms?: number;
}

export interface Rankable {
  key: string;
  subject: string;
  /** Its stored debate, once someone has opened it. */
  debateId?: string;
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
/** Taste fades over a week; what you are doing right now takes over. */
const LONG_HALF_LIFE = 7 * DAY;
const SESSION_HALF_LIFE = 10 * MINUTE;
const SESSION_BOOST = 4;
const SKIM_MS = 800;
const DWELL_CAP_MS = 20_000;
const STAY_CAP_MS = 90_000;
/** Every seventh place goes to something outside the reader's habits. */
const EXPLORE_EVERY = 7;

const WEIGHT: Record<Exclude<SignalKind, "dwell" | "stay">, number> = {
  expand: 2,
  open: 3,
  map: 3,
  save: 4,
  write: 5,
  more: 6,
  less: -8,
  read: 3,
  react: 4,
  reply: 6,
  flip: 7,
};

export function signalWeight(signal: Signal): number {
  const ms = signal.ms ?? 0;
  if (signal.kind === "stay") return Math.min(ms, STAY_CAP_MS) / 15_000;
  if (signal.kind !== "dwell") return WEIGHT[signal.kind];
  // Flicking straight past is as telling as stopping.
  return ms < SKIM_MS ? -1 : Math.min(ms, DWELL_CAP_MS) / 5_000;
}

const decayed = (signal: Signal, now: number) => {
  const age = Math.max(0, now - signal.at);
  return (
    signalWeight(signal) *
    (0.5 ** (age / LONG_HALF_LIFE) +
      SESSION_BOOST * 0.5 ** (age / SESSION_HALF_LIFE))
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
  const similar = (12 * affinity) / (6 + Math.abs(affinity));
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

/**
 * Signals from inside a debate name the debate, not its question or subject.
 * This gives them both, and drops those for a debate that isn't listed.
 */
function placed(items: readonly Rankable[], signals: readonly Signal[]) {
  const byDebate = new Map(
    items.flatMap((i) => (i.debateId ? [[`debate:${i.debateId}`, i]] : [])),
  );
  return signals.flatMap((s) => {
    if (!s.key.startsWith("debate:")) return [s];
    const item = byDebate.get(s.key);
    return item ? [{ ...s, key: item.key, subject: item.subject }] : [];
  });
}

/**
 * Re-ranks only what the reader hasn't reached: the questions already scrolled
 * to stay where they are, so nothing moves under a finger.
 */
export function holdSeen(
  ranked: readonly Ranked[],
  seen: readonly string[],
): Ranked[] {
  const byKey = new Map(ranked.map((r) => [r.key, r]));
  const held = seen.flatMap((key) => byKey.get(key) ?? []);
  const taken = new Set(seen);
  return [...held, ...ranked.filter((r) => !taken.has(r.key))];
}

export function rankFeed(
  items: readonly Rankable[],
  learned: readonly Signal[],
  now: number,
): Ranked[] {
  const signals = placed(items, learned);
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
