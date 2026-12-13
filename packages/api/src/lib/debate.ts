/**
 * The debate map's rules that need no database: what stands, what a reader's
 * positions clash over, and what order claims are shown in.
 *
 * Nothing here counts supporters. A claim rises by answering challenges and
 * quoting its source, and its author's record only separates claims that are
 * otherwise level.
 */
import type {
  DebateAnswer,
  DebateError,
  DebateRelation,
  DebateStatus,
} from "@acme/validators";
import {
  DEBATE_CONSISTENCY_MIN,
  DEBATE_QUOTE_MAX,
  DEBATE_QUOTE_MIN,
  debateLength,
  tidyDebateText,
} from "@acme/validators";

/** Reports from this many different readers take a claim out of view. */
export const REPORTS_TO_HIDE = 5;
/** Writing limits per account. */
export const CLAIMS_PER_MINUTE = 4;
export const CLAIMS_PER_DAY = 40;

/**
 * Debates are off unless this deployment says otherwise. Accounts and public
 * writing change what Billion collects, so shipping the code must not be enough
 * to turn them on. See docs/debate-maps.md before setting it.
 */
export function debateOpen(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.DEBATES === "on";
}

export function screenText(
  raw: string,
  max: number,
): { ok: true; body: string } | { ok: false; error: DebateError } {
  const body = tidyDebateText(raw);
  if (!body) return { ok: false, error: "empty" };
  if (debateLength(body) > max) return { ok: false, error: "too_long" };
  if ((body.match(/https?:\/\/|\bwww\./gi)?.length ?? 0) > 0)
    // Links go in the source field, where they are labelled as sources.
    return { ok: false, error: "too_many_links" };
  return { ok: true, body };
}

/**
 * Whether a claim shows where it comes from: words quoted from the bill or a
 * page, a linked page, or a comparison, which always names its source.
 */
export function hasProof(claim: {
  quote: string | null;
  sourceUrl: string | null;
  attachment: { type: string } | null;
}): boolean {
  return (
    !!(claim.quote ?? claim.sourceUrl) || claim.attachment?.type === "chart"
  );
}

/** Only ordinary web addresses may be offered as a source. */
export function isSourceUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.hostname.includes(".") &&
      value.length <= 500
    );
  } catch {
    return false;
  }
}

function plainText(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[“”„]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[‐‑‒–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function isQuoteLength(quote: string): boolean {
  const length = debateLength(tidyDebateText(quote));
  return length >= DEBATE_QUOTE_MIN && length <= DEBATE_QUOTE_MAX;
}

/**
 * Whether a quote appears word for word in a text. Spacing, capitals and the
 * shape of quote marks and dashes are forgiven; words are not.
 */
export function quoteAppears(source: string, quote: string): boolean {
  const needle = plainText(quote).replace(/^["' ]+|["' ]+$/g, "");
  if (needle.length < DEBATE_QUOTE_MIN) return false;
  return plainText(source).includes(needle);
}

export interface MapClaim {
  id: string;
  /** Given up, deleted or hidden claims neither challenge nor stand. */
  gone: "given_up" | "removed" | null;
}

export interface MapLink {
  fromId: string;
  toId: string | null;
  relation: DebateRelation;
}

/**
 * Reasons that a writer from the other side backs. A reason argued for one
 * answer is common ground once someone who has argued only the opposite answer
 * says it stands too, by writing a claim that backs it. Links are public, so
 * this reveals nothing private, and nobody is counted.
 */
export function commonGround(
  claims: readonly (MapClaim & { authorId: string | null })[],
  links: readonly MapLink[],
): Set<string> {
  const claim = new Map(claims.map((item) => [item.id, item]));
  const live = (id: string) => {
    const item = claim.get(id);
    return item && !item.gone ? item : undefined;
  };
  const sides = new Map<string, Set<string>>();
  for (const link of links) {
    if (link.toId || (link.relation !== "yes" && link.relation !== "no"))
      continue;
    const writer = live(link.fromId)?.authorId;
    if (!writer) continue;
    sides.set(writer, (sides.get(writer) ?? new Set()).add(link.relation));
  }
  const found = new Set<string>();
  for (const top of links) {
    if (top.toId || (top.relation !== "yes" && top.relation !== "no")) continue;
    const reason = live(top.fromId);
    if (!reason?.authorId) continue;
    const other = top.relation === "yes" ? "no" : "yes";
    for (const link of links) {
      if (link.relation !== "supports" || link.toId !== reason.id) continue;
      const backer = live(link.fromId)?.authorId;
      const argued = backer ? sides.get(backer) : undefined;
      if (
        backer &&
        backer !== reason.authorId &&
        argued?.has(other) &&
        !argued.has(top.relation)
      )
        found.add(reason.id);
    }
  }
  return found;
}

/**
 * Where every claim stands. This is the grounded reading of an argument graph
 * (Dung, 1995): a claim stands when each of its challengers has been knocked
 * out, and is knocked out while any challenger stands. Claims caught in a
 * circle of challenges are left disputed.
 */
export function claimStatuses(
  claims: readonly MapClaim[],
  links: readonly MapLink[],
): Map<string, DebateStatus> {
  const result = new Map<string, DebateStatus>();
  const live = new Set<string>();
  for (const claim of claims) {
    if (claim.gone) result.set(claim.id, claim.gone);
    else live.add(claim.id);
  }

  const challengers = new Map<string, Set<string>>();
  for (const link of links) {
    if (link.relation !== "challenges" || !link.toId) continue;
    if (!live.has(link.fromId) || !live.has(link.toId)) continue;
    const set = challengers.get(link.toId) ?? new Set<string>();
    set.add(link.fromId);
    challengers.set(link.toId, set);
  }

  const stands = new Set<string>();
  const falls = new Set<string>();
  let moved = true;
  while (moved) {
    moved = false;
    for (const id of live) {
      if (stands.has(id) || falls.has(id)) continue;
      const against = [...(challengers.get(id) ?? [])];
      if (against.every((other) => falls.has(other))) {
        stands.add(id);
        moved = true;
      } else if (against.some((other) => stands.has(other))) {
        falls.add(id);
        moved = true;
      }
    }
  }

  for (const id of live) {
    result.set(
      id,
      falls.has(id)
        ? "unanswered"
        : !stands.has(id)
          ? "disputed"
          : challengers.has(id)
            ? "holding"
            : "untested",
    );
  }
  return result;
}

/** Claims resting on a quote Billion could check, their own or a live backer's. */
export function backedClaims(
  claims: readonly { id: string; quoteChecked: boolean }[],
  links: readonly MapLink[],
  statuses: ReadonlyMap<string, DebateStatus>,
): Set<string> {
  const checked = new Set(
    claims.filter((claim) => claim.quoteChecked).map((claim) => claim.id),
  );
  const standing = (id: string) => {
    const status = statuses.get(id);
    return status === "untested" || status === "holding";
  };
  const backed = new Set([...checked].filter(standing));
  for (const link of links) {
    if (link.relation !== "supports" || !link.toId) continue;
    if (checked.has(link.fromId) && standing(link.fromId))
      backed.add(link.toId);
  }
  return backed;
}

/** A challenge to a claim, and whether it has since been dealt with. */
export function openChallenges(
  claimId: string,
  links: readonly MapLink[],
  statuses: ReadonlyMap<string, DebateStatus>,
): number {
  return links.filter((link) => {
    if (link.relation !== "challenges" || link.toId !== claimId) return false;
    const status = statuses.get(link.fromId);
    return status === "untested" || status === "holding";
  }).length;
}

/**
 * What a writer has shown, as separate facts. There is deliberately no total:
 * a single number would become a popularity score by another name.
 */
export interface DebateRecord {
  /** Experience: challenges to their claims that no longer stand. */
  answered: number;
  challenged: number;
  /** Credibility: quotes found word for word in a bill. */
  checkedQuotes: number;
  /** Credibility: readers whose minds they changed, once per debate each. */
  changedMinds: number;
  /** Consistency: claims they gave up openly. */
  gaveUp: number;
  /** Consistency: positions recorded, and how many still clash. */
  positions: number;
  openClashes: number;
}

export const EMPTY_RECORD: DebateRecord = {
  answered: 0,
  challenged: 0,
  checkedQuotes: 0,
  changedMinds: 0,
  gaveUp: 0,
  positions: 0,
  openClashes: 0,
};

/** `null` until there are enough positions for the word to mean anything. */
export function isConsistent(record: DebateRecord): boolean | null {
  if (record.positions < DEBATE_CONSISTENCY_MIN) return null;
  return record.openClashes === 0;
}

/** Negative when `a` has shown more than `b`. */
export function compareRecords(a: DebateRecord, b: DebateRecord): number {
  const consistency = (record: DebateRecord) => {
    const value = isConsistent(record);
    return value === null ? 1 : value ? 2 : 0;
  };
  return (
    consistency(b) - consistency(a) ||
    b.checkedQuotes + b.changedMinds - (a.checkedQuotes + a.changedMinds) ||
    b.answered - a.answered
  );
}

export interface Rankable {
  id: string;
  status: DebateStatus;
  backed: boolean;
  record: DebateRecord;
  createdAt: Date;
}

/**
 * Which claim is read first. The claim's own state decides: one that has met
 * challenges and answered them, then one resting on a checked quote. Only
 * between level claims does the writer's record count, then the newer one.
 * Challenged claims are not pushed down below fresh ones, or posting a hollow
 * challenge would be enough to bury an argument.
 */
export function compareClaims(a: Rankable, b: Rankable): number {
  const tier = (status: DebateStatus) =>
    status === "removed"
      ? 0
      : status === "given_up"
        ? 1
        : status === "holding"
          ? 3
          : 2;
  return (
    tier(b.status) - tier(a.status) ||
    Number(b.backed) - Number(a.backed) ||
    compareRecords(a.record, b.record) ||
    b.createdAt.getTime() - a.createdAt.getTime() ||
    a.id.localeCompare(b.id)
  );
}

export type Clash =
  /** Holding a claim and also holding a challenge to it. */
  | { kind: "both"; key: string; claimId: string; challengeId: string }
  /**
   * Holding a belief, and a point resting on it that argues one answer on a
   * bill, while answering that bill the other way.
   */
  | {
      kind: "belief";
      key: string;
      billId: string;
      beliefId: string;
      /** The point the belief backs there. */
      pointId: string;
      argues: "yes" | "no";
    };

export interface PositionLink extends MapLink {
  billId: string;
  /** The claim's own writer made this link, not a reader reusing it. */
  own: boolean;
}

export interface PositionFacts {
  /** Claim id to whether the reader holds it. */
  positions: ReadonlyMap<string, boolean>;
  /** Bill id to the reader's answer. */
  answers: ReadonlyMap<string, DebateAnswer>;
  links: readonly PositionLink[];
  beliefs: ReadonlySet<string>;
  /** Claims that were given up or removed, which can no longer clash. */
  gone: ReadonlySet<string>;
}

/**
 * Pairs of a reader's own positions that pull against each other. A clash is a
 * question for the reader, not a fault: values can fairly be weighed
 * differently in different places, and saying why settles it.
 *
 * Clashes count on a public record, so nobody else may manufacture one. Every
 * claim involved must be one the reader chose to hold, and every link between
 * them must have been made by the writer of the claim it starts from.
 */
export function findClashes({
  positions,
  answers,
  links,
  beliefs,
  gone,
}: PositionFacts): Clash[] {
  const holds = (id: string) => positions.get(id) === true && !gone.has(id);
  const own = links.filter((link) => link.own);
  const found = new Map<string, Clash>();

  for (const link of own) {
    if (link.relation !== "challenges" || !link.toId) continue;
    if (!holds(link.fromId) || !holds(link.toId)) continue;
    const key = `both:${link.toId}:${link.fromId}`;
    found.set(key, {
      kind: "both",
      key,
      claimId: link.toId,
      challengeId: link.fromId,
    });
  }

  // A belief reaches a point through a link either writer made: the point's
  // writer says what it rests on, and the reader accepts that by holding both.
  for (const link of links) {
    if (link.relation !== "supports" || !link.toId) continue;
    if (!beliefs.has(link.fromId)) continue;
    if (!holds(link.fromId) || !holds(link.toId)) continue;
    const answer = answers.get(link.billId);
    if (!answer || answer === "unsure") continue;
    for (const root of own) {
      if (
        root.toId !== null ||
        root.billId !== link.billId ||
        root.fromId !== link.toId ||
        (root.relation !== "yes" && root.relation !== "no") ||
        root.relation === answer
      )
        continue;
      const key = `belief:${link.billId}:${link.fromId}:${answer}`;
      found.set(key, {
        kind: "belief",
        key,
        billId: link.billId,
        beliefId: link.fromId,
        pointId: link.toId,
        argues: root.relation,
      });
    }
  }
  return [...found.values()];
}

/**
 * A poll's result as one reader may see it: nothing until they have chosen (or
 * wrote it), so the crowd does not choose for them, and then only shares.
 */
export function pollShares(
  options: number,
  votes: readonly { userId: string; option: number }[],
  viewerId: string | undefined,
  wroteIt: boolean,
): { choice: number | null; shares: number[] | null } {
  const choice = votes.find((vote) => vote.userId === viewerId)?.option ?? null;
  if (choice === null && !wroteIt) return { choice, shares: null };
  const counts = Array.from(
    { length: options },
    (_, option) => votes.filter((vote) => vote.option === option).length,
  );
  const total = counts.reduce((sum, value) => sum + value, 0);
  return {
    choice,
    shares: counts.map((value) =>
      total ? Math.round((value / total) * 100) : 0,
    ),
  };
}

/**
 * Sentences of a bill that can be quoted: each is a run of the stored text, so
 * whichever is picked passes the word-for-word check.
 */
export function billPassages(text: string, query = "", limit = 12): string[] {
  const wanted = query.trim().toLowerCase();
  return text
    .split(/(?<=[.;:])\s+|\n+/)
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter(
      (sentence) =>
        isQuoteLength(sentence) &&
        // Headings and section numbers say nothing on their own.
        sentence.split(" ").length >= 6 &&
        // Nobody argues with the formula every bill opens with.
        !/^be it enacted|may be cited as/i.test(sentence) &&
        (!wanted || sentence.toLowerCase().includes(wanted)),
    )
    .slice(0, limit);
}

const live = (status: DebateStatus | undefined) =>
  status !== undefined && status !== "given_up" && status !== "removed";

/**
 * How contested one bill's debate is, from its shape: reasons on both answers
 * count most, then challenges still in play. No likes or poll votes enter it.
 */
export function controversy(
  links: readonly MapLink[],
  statuses: ReadonlyMap<string, DebateStatus>,
): number {
  let yes = 0;
  let no = 0;
  let challenges = 0;
  for (const link of links) {
    if (!live(statuses.get(link.fromId))) continue;
    if (link.relation === "yes") yes += 1;
    else if (link.relation === "no") no += 1;
    else if (link.relation === "challenges") challenges += 1;
  }
  return Math.min(yes, no) * 3 + challenges * 2 + yes + no;
}

/**
 * Claims closed to new replies on one bill. Conceding is final and takes the
 * whole chain with it: the conceded claim, and every claim whose only uses on
 * the bill answer a closed one. A claim that also argues the question, or
 * answers something still open, stays open.
 */
export function closedClaims(
  conceded: ReadonlySet<string>,
  links: readonly MapLink[],
): Set<string> {
  const uses = new Map<string, (string | null)[]>();
  for (const link of links)
    uses.set(link.fromId, [...(uses.get(link.fromId) ?? []), link.toId]);
  const closed = new Set(conceded);
  let moved = true;
  while (moved) {
    moved = false;
    for (const [id, targets] of uses) {
      if (closed.has(id)) continue;
      if (targets.every((toId) => toId !== null && closed.has(toId))) {
        closed.add(id);
        moved = true;
      }
    }
  }
  return closed;
}

/**
 * Whether a request for proof still shows. It asks something while its claim
 * is open and shows no proof. Once the claim is conceded, or sits under a
 * conceded one, the request stays in view as part of the closed thread. A
 * request that was answered with proof, or whose claim can't be read, is gone.
 */
export function proofRequestStanding(claim: {
  unreadable: boolean;
  closed: boolean;
  proven: boolean;
}): "open" | "closed" | "gone" {
  if (claim.unreadable || claim.proven) return "gone";
  return claim.closed ? "closed" : "open";
}

/** Every claim that answers `rootId`, directly or through another answer. */
export function threadUnder(
  rootId: string,
  links: readonly MapLink[],
): Set<string> {
  const answers = new Map<string, string[]>();
  for (const link of links)
    if (link.toId)
      answers.set(link.toId, [...(answers.get(link.toId) ?? []), link.fromId]);
  const found = new Set<string>();
  const queue = [rootId];
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    for (const fromId of answers.get(id) ?? []) {
      if (fromId === rootId || found.has(fromId)) continue;
      found.add(fromId);
      queue.push(fromId);
    }
  }
  return found;
}

export type Turn<L, R> = { claimId: string; at: Date } & (
  | { kind: "proof"; request: R }
  | { kind: "challenge" | "condition"; link: L }
);

/**
 * What waits on a writer, oldest first: challenges and conditions on their
 * claims that nobody has knocked out, and requests to prove a claim that still
 * shows no proof. A claim that is given up, removed or closed owes nothing.
 */
export function turnsOwed<
  L extends MapLink & { createdAt: Date },
  R extends { claimId: string; createdAt: Date },
>(facts: {
  mine: ReadonlySet<string>;
  links: readonly L[];
  requests: readonly R[];
  statuses: ReadonlyMap<string, DebateStatus>;
  closed: ReadonlySet<string>;
  /** Claims that show no quote, link or comparison. */
  unproven: ReadonlySet<string>;
}): Turn<L, R>[] {
  const { mine, statuses, closed } = facts;
  const owes = (id: string) =>
    mine.has(id) && live(statuses.get(id)) && !closed.has(id);
  const turns: Turn<L, R>[] = [];
  for (const link of facts.links) {
    if (link.relation !== "challenges" && link.relation !== "condition")
      continue;
    if (!link.toId || !owes(link.toId) || mine.has(link.fromId)) continue;
    const status = statuses.get(link.fromId);
    if (status !== "untested" && status !== "holding") continue;
    turns.push({
      kind: link.relation === "challenges" ? "challenge" : "condition",
      claimId: link.toId,
      at: link.createdAt,
      link,
    });
  }
  for (const request of facts.requests) {
    if (!owes(request.claimId) || !facts.unproven.has(request.claimId))
      continue;
    turns.push({
      kind: "proof",
      claimId: request.claimId,
      at: request.createdAt,
      request,
    });
  }
  return turns.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/**
 * How many minds each writer changed. A reader counts once for each writer in
 * each debate, so two people trading concessions earn nothing new, and nobody
 * changes their own mind for credit.
 */
export function mindChangeCredits(
  changes: readonly {
    /** Who wrote the post that changed a mind. */
    authorId: string | null;
    userId: string;
    debateId: string;
  }[],
): Map<string, number> {
  const seen = new Set<string>();
  const credits = new Map<string, number>();
  for (const change of changes) {
    if (!change.authorId || change.authorId === change.userId) continue;
    const key = [change.authorId, change.userId, change.debateId].join("\n");
    if (seen.has(key)) continue;
    seen.add(key);
    credits.set(change.authorId, (credits.get(change.authorId) ?? 0) + 1);
  }
  return credits;
}

/**
 * Whether a changed mind was recorded by conceding: the reader gave up a claim
 * of their own to the post that changed it. Such a change shows as a
 * concession, since nobody picked which parts did it.
 */
export function changedByConceding(
  change: { claimId: string; userId: string },
  claims: readonly { authorId: string | null; withdrawnForId: string | null }[],
): boolean {
  return claims.some(
    (claim) =>
      claim.authorId === change.userId &&
      claim.withdrawnForId === change.claimId,
  );
}
