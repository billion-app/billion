import type {
  Debate,
  DebateMindChange,
  DebatePost,
  DebateReview,
  DebateStep,
} from "@acme/db/schema";
import type {
  BillionLens,
  DebateMascot,
  Framework,
  MindPart,
  PostFlag,
  PostKind,
  QuotedWords,
  Resolution,
  ReviewCheck,
  Side,
  SourceQuote,
} from "@acme/validators";
import {
  CONCEDABLE_KINDS,
  mindSentences,
  publicName,
  quoteMatches,
  REVIEW_CHECKS,
} from "@acme/validators";

import type { Held } from "./positions";
import { isOwed } from "./rules";

/**
 * Everything one debate shows, loaded once, so every screen's view is a pure
 * function of it and the viewer. Debates are small: one question's posts.
 */
export interface DebateSnapshot {
  debate: typeof Debate.$inferSelect;
  measure: MeasureRef | null;
  bill: BillRef | null;
  /** Oldest first. */
  posts: PostRow[];
  steps: StepRow[];
  people: ReadonlyMap<string, Person>;
  mindChanges: (typeof DebateMindChange.$inferSelect)[];
  reviews: (typeof DebateReview.$inferSelect)[];
  /** Debates used as steps here. */
  linked: ReadonlyMap<string, LinkedDebate>;
  /** The viewer's own agree (true) or disagree (false) per post. Nobody else's is ever loaded. */
  positions: ReadonlyMap<string, boolean>;
  /**
   * Every current wording of Billion's posts, per side: English first, then
   * each translation. Present when the debate has Billion's posts.
   */
  billionWordings?: Readonly<Record<BillionLens, readonly string[]>>;
}
export type PostRow = typeof DebatePost.$inferSelect;
export type StepRow = typeof DebateStep.$inferSelect;

export interface Person {
  id: string;
  name: string;
  checkPassedAt: Date | null;
  mascot: DebateMascot | null;
}
export interface MeasureRef {
  number: string;
  /** The official ballot label, often all capitals. */
  title: string;
  /** The same words in sentence case, when the guide has them. */
  displayTitle: string | null;
  electionDate: string;
}
/** The bill a bill debate argues about. Yes argues for it. */
export interface BillRef {
  id: string;
  /** "H.R. 1234" */
  number: string;
  /** The plain headline when it is current, else the official title. */
  title: string;
}
export interface LinkedDebate {
  id: string;
  question: string;
  argumentCount: number;
}

export interface Viewer {
  userId: string | null;
  checkPassed: boolean;
  /** Null once the check is passed. */
  askProofLeft: number | null;
  /** People the viewer blocked: their posts read as hidden, to the viewer only. */
  blocked: ReadonlySet<string>;
  /** A moderator stopped this account from writing; it can still read. */
  suspended: boolean;
}

/**
 * A deleted account's placeholder posts show as removed, from nobody, and so
 * do the posts of someone the viewer blocked. Billion's posts summarize a
 * bill's sides from cited sources.
 */
export type AuthorView =
  | { kind: "official"; name: string; via: string; url: string }
  | { kind: "billion" }
  | { kind: "deleted" }
  | { kind: "blocked" }
  | {
      kind: "person";
      id: string;
      name: string;
      isYou: boolean;
      checkPassedAt: Date | null;
      mascot: DebateMascot | null;
    };

/** The challenge or condition a post's author conceded to. */
export interface Concession {
  requestId: string;
  kind: "challenge" | "condition";
  author: AuthorView;
  /** When the concession was made, the moment the request was closed. */
  at: Date;
}

export interface ArgumentCard {
  id: string;
  author: AuthorView;
  side: Side | null;
  body: string;
  source: SourceQuote | null;
  framework: Framework | null;
  flags: PostFlag[];
  /** Every reply under it, at any depth. */
  responseCount: number;
  /** People who said this post changed their mind. An older server omits it. */
  mindChanges?: number;
  /** Requests under it the viewer still owes an answer to. */
  waitingOnYou: number;
  stepCount: number;
  removed: boolean;
  /** Set when this post's author conceded. */
  conceded: Concession | null;
  /** This post or one of its ancestors was conceded: dimmed and closed. */
  closed: boolean;
  /** Up to three people who replied anywhere under it, the latest last. */
  repliers: { id: string; name: string; mascot: DebateMascot | null }[];
  /** Direct challenges and conditions still waiting for an answer; 0 once closed, and for official arguments. */
  openChallenges: number;
  /** A direct ask for proof is still open. */
  proofAsked: boolean;
  viewer: { position: boolean | null };
  createdAt: Date;
}

/** One post as the map of a debate draws it. */
export interface MapNode {
  id: string;
  parentId: string | null;
  kind: PostKind;
  side: Side | null;
  author: AuthorView;
  body: string;
  closed: boolean;
  removed: boolean;
}

export interface DebateSummary {
  id: string;
  question: string;
  measure: MeasureRef | null;
  bill: BillRef | null;
}

export interface DebateView extends DebateSummary {
  kind: (typeof Debate.$inferSelect)["kind"];
  framework: Framework | null;
  /** The first `limit` arguments in reading order; see `more`. */
  arguments: ArgumentCard[];
  /** Arguments past this page, for "Show more". */
  more: number;
  /**
   * Visible arguments and every visible response under them, and every time
   * someone said a post here changed their mind. Mind changes on a removed
   * or held post leave the count with the post. Billion's posts and mind
   * changes on them are left out. A label: nothing orders by it.
   */
  totals: { arguments: number; posts: number; mindChanges: number };
  viewer: {
    signedIn: boolean;
    checkPassed: boolean;
    askProofLeft: number | null;
  };
}

export interface Signals {
  mindChanges: number;
  /** `of`: people who challenged this post; `yes`: those whose review has no ✗. */
  wellArgued: { yes: number; of: number };
}

/**
 * Quoted words as shown. `reworded`: the target is Billion's post and its
 * summary has been regenerated since, so the words are no longer in it.
 */
export type QuoteView = QuotedWords & { reworded?: true };

export interface PostView extends ArgumentCard {
  kind: PostKind;
  quote: QuoteView | null;
  signals: Signals;
  viewer: {
    position: boolean | null;
    mindChanged: boolean;
    canReview: boolean;
    reviewed: boolean;
    canChangeMind: boolean;
  };
}

export interface ReplyView {
  id: string;
  kind: PostKind;
  author: AuthorView;
  body: string;
  quote: QuoteView | null;
  source: SourceQuote | null;
  framework: Framework | null;
  flags: PostFlag[];
  target: {
    postId: string;
    /** What the answered post is, so "Concede my argument" names it. */
    kind: PostKind | null;
    name: string;
    isRoot: boolean;
    stepNumber?: number;
  };
  resolution: Resolution | null;
  owedByYou: boolean;
  /** This reply or one of its ancestors was conceded. */
  closed: boolean;
  signals: Signals;
  viewer: { mindChanged: boolean; position: boolean | null };
  removed: boolean;
  createdAt: Date;
}

export interface StepView {
  id: string;
  position: number;
  text: string;
  wordedBy: "author" | "billion";
  linkedDebate?: LinkedDebate;
  reason: string | null;
  responseCount: number;
  waitingOnYou: number;
}

/**
 * Per-check ticks are published only once this many challengers reviewed.
 * With fewer, a missing tick points at one known challenger's private cross
 * (one reviewer, three ticks out of four: you know which box they crossed),
 * so below it only the well-argued total (`yes` of `of`) is shown and every
 * row reads 0.
 */
export const MIN_REVIEWERS_FOR_TICKS = 3;

export interface WhyView {
  mindChanges: {
    author: AuthorView;
    parts: (MindPart & { text: string })[];
    note: string | null;
    createdAt: Date;
  }[];
  /**
   * Ticks from challengers' reviews only; reviewers are never named. Crosses
   * go privately to the author (inbox), so they are not tallied here. All 0
   * until `MIN_REVIEWERS_FOR_TICKS` challengers have reviewed.
   */
  reviews: Record<ReviewCheck, number>;
  challengerCount: number;
}

const oldestFirst = (a: PostRow, b: PostRow) =>
  a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id);

const REPLIERS_SHOWN = 3;
const MAP_BODY_MAX = 140;
/** Long official arguments are cut so one contradiction check stays small. */
const HELD_BODY_MAX = 600;

/** Cuts at the last whole word that fits, marking the cut. */
export function trimAtWord(text: string, max = MAP_BODY_MAX): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

function authorName(author: AuthorView): string {
  return author.kind === "deleted"
    ? "Deleted account"
    : author.kind === "blocked"
      ? "Someone you blocked"
      : author.kind === "billion"
        ? "Billion"
        : author.name;
}

export function hasCross(checks: Partial<Record<ReviewCheck, boolean | null>>) {
  return Object.values(checks).some((v) => v === false);
}

/** A source with the date it shows: when Billion read the page, else when the post went up. */
export function datedSource(
  source: SourceQuote | null,
  postedAt: Date,
): SourceQuote | null {
  return source
    ? { ...source, checkedAt: source.checkedAt ?? postedAt.toISOString() }
    : null;
}

/** Arguments in one page of a debate. */
export const DEBATE_PAGE = 30;
/** The most one request may ask for, however far someone has scrolled. */
export const DEBATE_PAGE_MAX = 300;

export function debateViews(snapshot: DebateSnapshot, viewer: Viewer) {
  const posts = new Map(snapshot.posts.map((p) => [p.id, p]));
  const steps = new Map(snapshot.steps.map((s) => [s.id, s]));
  const children = new Map<string, PostRow[]>();
  for (const post of snapshot.posts)
    if (post.parentId)
      children.set(post.parentId, [
        ...(children.get(post.parentId) ?? []),
        post,
      ]);

  // One concession closes a post. Stored on the request, so the post itself
  // needs no second column and an older accepted row reads the same way.
  const concededBy = new Map<string, PostRow>();
  for (const post of snapshot.posts) {
    if (
      !post.parentId ||
      post.resolution !== "conceded" ||
      !CONCEDABLE_KINDS.has(post.kind)
    )
      continue;
    const current = concededBy.get(post.parentId);
    if (!current || oldestFirst(post, current) < 0)
      concededBy.set(post.parentId, post);
  }

  const descendants = (id: string): PostRow[] => {
    const out: PostRow[] = [];
    const walk = (at: string) => {
      for (const child of children.get(at) ?? []) {
        out.push(child);
        walk(child.id);
      }
    };
    walk(id);
    return out.sort(oldestFirst);
  };
  const blockedAuthor = (post: PostRow) =>
    post.authorId !== null && viewer.blocked.has(post.authorId);
  // A post held for review reads as removed until a moderator decides, and
  // Billion's post reads as removed once its side of the lens is gone. A
  // blocked person's post reads as removed to the person who blocked them.
  const removed = (post: PostRow) =>
    post.removedAt !== null ||
    post.heldAt !== null ||
    (post.billionLens !== null && post.body === "") ||
    blockedAuthor(post);
  const closed = (post: PostRow): boolean => {
    const seen = new Set<string>();
    let at: PostRow | undefined = post;
    while (at && !seen.has(at.id)) {
      seen.add(at.id);
      if (concededBy.has(at.id)) return true;
      at = at.parentId ? posts.get(at.parentId) : undefined;
    }
    return false;
  };
  const concession = (post: PostRow): Concession | null => {
    const request = concededBy.get(post.id);
    if (!request) return null;
    return {
      requestId: request.id,
      kind: request.kind as "challenge" | "condition",
      author: author(request),
      at: request.resolvedAt ?? request.createdAt,
    };
  };
  const owedByYou = (post: PostRow) => {
    const target = post.parentId ? posts.get(post.parentId) : undefined;
    const owed = isOwed(
      { ...post, removed: removed(post) },
      target && {
        authorId: target.authorId,
        removed: removed(target),
      },
    );
    return owed && !!viewer.userId && target?.authorId === viewer.userId;
  };
  const waiting = (list: PostRow[]) => list.filter(owedByYou).length;
  const visible = (post: PostRow) =>
    !removed(post) || (children.get(post.id)?.length ?? 0) > 0;
  // Quoted words are the target's words, so they go when the target does.
  // Billion's post is read in the reader's language, so words quoted from it
  // may come from any of its wordings.
  const wordings = (post: PostRow): readonly string[] =>
    post.billionLens
      ? (snapshot.billionWordings?.[post.billionLens] ?? [])
      : [post.body];
  const quoteOf = (post: PostRow): QuoteView | null => {
    const target = post.parentId ? posts.get(post.parentId) : undefined;
    const targetGone =
      !target ||
      removed(target) ||
      (!target.authorId && !target.official && !target.billionLens);
    if (removed(post) || targetGone || !post.quote) return null;
    const { quote } = post;
    const reworded =
      !!target.billionLens &&
      !post.stepId &&
      !wordings(target).some((text) => quoteMatches(text, quote));
    return reworded ? { ...quote, reworded } : quote;
  };

  const author = (post: PostRow): AuthorView => {
    if (post.official) return { kind: "official", ...post.official };
    if (post.billionLens) return { kind: "billion" };
    if (!post.authorId) return { kind: "deleted" };
    if (blockedAuthor(post)) return { kind: "blocked" };
    const id = post.authorId;
    const person = snapshot.people.get(id);
    return {
      kind: "person",
      id,
      name: publicName(person?.name ?? ""),
      isYou: id === viewer.userId,
      checkPassedAt: person?.checkPassedAt ?? null,
      mascot: person?.mascot ?? null,
    };
  };

  const signals = (post: PostRow): Signals => {
    const challengers = new Set(
      (children.get(post.id) ?? [])
        .filter((c) => c.kind === "challenge" && !removed(c) && c.authorId)
        .map((c) => c.authorId),
    );
    return {
      mindChanges: snapshot.mindChanges.filter((m) => m.postId === post.id)
        .length,
      wellArgued: {
        yes: snapshot.reviews.filter(
          (r) =>
            r.postId === post.id &&
            r.wasChallenger &&
            challengers.has(r.reviewerId) &&
            !hasCross(r.checks),
        ).length,
        of: challengers.size,
      },
    };
  };

  const youChangedMind = (post: PostRow) =>
    snapshot.mindChanges.some(
      (m) => m.postId === post.id && m.userId === viewer.userId,
    );

  const positionOf = (post: PostRow) => snapshot.positions.get(post.id) ?? null;

  const repliersUnder = (under: PostRow[]): ArgumentCard["repliers"] => {
    const latest: ArgumentCard["repliers"] = [];
    const seen = new Set<string>();
    for (const reply of [...under].reverse()) {
      if (latest.length === REPLIERS_SHOWN) break;
      if (removed(reply) || reply.official || !reply.authorId) continue;
      if (seen.has(reply.authorId)) continue;
      seen.add(reply.authorId);
      const person = snapshot.people.get(reply.authorId);
      latest.push({
        id: reply.authorId,
        name: publicName(person?.name ?? ""),
        mascot: person?.mascot ?? null,
      });
    }
    return latest.reverse();
  };

  const card = (post: PostRow): ArgumentCard => {
    const under = descendants(post.id);
    const gone = removed(post);
    const isClosed = closed(post);
    const direct = children.get(post.id) ?? [];
    const open = (kinds: readonly PostKind[]) =>
      direct.filter(
        (c) => kinds.includes(c.kind) && c.resolution === null && !removed(c),
      ).length;
    return {
      id: post.id,
      author: author(post),
      side: post.side,
      body: gone ? "" : post.body,
      source: gone ? null : datedSource(post.source, post.createdAt),
      framework: post.framework,
      flags: gone ? [] : post.flags,
      responseCount: under.filter((p) => !removed(p)).length,
      waitingOnYou: waiting(under),
      stepCount: snapshot.steps.filter((s) => s.postId === post.id).length,
      removed: gone,
      conceded: concession(post),
      closed: isClosed,
      repliers: repliersUnder(under),
      // Nobody answers for an official guide or for Billion.
      openChallenges:
        isClosed || post.official || post.billionLens
          ? 0
          : open(["challenge", "condition"]),
      proofAsked: open(["ask_proof"]) > 0,
      viewer: { position: positionOf(post) },
      createdAt: post.createdAt,
      mindChanges: signals(post).mindChanges,
    };
  };

  const reply = (post: PostRow, rootId: string): ReplyView => {
    const target = post.parentId ? posts.get(post.parentId) : undefined;
    const step = post.stepId ? steps.get(post.stepId) : undefined;
    const gone = removed(post);
    return {
      id: post.id,
      kind: post.kind,
      author: author(post),
      body: gone ? "" : post.body,
      quote: quoteOf(post),
      source: gone ? null : datedSource(post.source, post.createdAt),
      framework: post.framework,
      flags: gone ? [] : post.flags,
      target: {
        postId: target?.id ?? "",
        kind: target?.kind ?? null,
        name: target ? authorName(author(target)) : "",
        isRoot: target?.id === rootId,
        ...(step ? { stepNumber: step.position + 1 } : {}),
      },
      resolution: post.resolution,
      owedByYou: owedByYou(post),
      closed: closed(post),
      signals: signals(post),
      viewer: { mindChanged: youChangedMind(post), position: positionOf(post) },
      removed: gone,
      createdAt: post.createdAt,
    };
  };

  const postView = (post: PostRow): PostView => {
    const mine = !!viewer.userId && post.authorId === viewer.userId;
    const open = !!viewer.userId && !mine && !removed(post);
    return {
      ...card(post),
      kind: post.kind,
      quote: quoteOf(post),
      signals: signals(post),
      viewer: {
        position: positionOf(post),
        mindChanged: youChangedMind(post),
        reviewed: snapshot.reviews.some(
          (r) => r.postId === post.id && r.reviewerId === viewer.userId,
        ),
        canReview: open && viewer.checkPassed,
        canChangeMind: open,
      },
    };
  };

  const stepReplies = (step: StepRow): PostRow[] =>
    (children.get(step.postId) ?? [])
      .filter((p) => p.stepId === step.id)
      .flatMap((p) => [p, ...descendants(p.id)])
      .sort(oldestFirst);

  const stepView = (step: StepRow): StepView => {
    const under = stepReplies(step);
    const argument = posts.get(step.postId);
    // A removed argument's steps are its words too.
    const gone = !argument || removed(argument);
    const linked =
      step.linkedDebateId && !gone
        ? snapshot.linked.get(step.linkedDebateId)
        : undefined;
    return {
      id: step.id,
      position: step.position,
      text: gone ? "" : step.text,
      wordedBy: step.wordedBy,
      ...(linked ? { linkedDebate: linked } : {}),
      reason: gone ? null : step.reason,
      responseCount: under.filter((p) => !removed(p)).length,
      waitingOnYou: waiting(under),
    };
  };

  const summary: DebateSummary = {
    id: snapshot.debate.id,
    question: snapshot.debate.question,
    measure: snapshot.measure,
    bill: snapshot.bill,
  };

  return {
    summary,
    debateRow: snapshot.debate,
    post: (id: string) => posts.get(id),
    nameOf: (post: PostRow) => authorName(author(post)),
    /** The argument a reply ultimately answers. */
    rootOf(id: string): string {
      let at = posts.get(id);
      while (at?.parentId) at = posts.get(at.parentId);
      return at?.id ?? id;
    },
    step: (id: string) => steps.get(id),
    /** Every wording of a post a reply may quote. */
    wordings,
    card,
    reply,
    postView,
    closed,
    concession,

    /** What the viewer stands behind here, newest first. */
    held(): Held[] {
      const mine = (p: PostRow) =>
        !!viewer.userId && p.authorId === viewer.userId;
      return snapshot.posts
        .filter(
          (p) =>
            !removed(p) &&
            !closed(p) &&
            p.kind !== "ask_proof" &&
            (mine(p) || snapshot.positions.get(p.id) === true),
        )
        .sort((a, b) => oldestFirst(b, a))
        .map((p) => ({
          postId: p.id,
          kind: p.kind,
          name: authorName(author(p)),
          body: trimAtWord(p.body, HELD_BODY_MAX),
          quote: quoteOf(p)?.text ?? null,
          how: mine(p) ? ("posted" as const) : ("agreed" as const),
        }));
    },

    map(): MapNode[] {
      return snapshot.posts.filter(visible).map((p) => ({
        id: p.id,
        parentId: p.parentId,
        kind: p.kind,
        side: p.side,
        author: author(p),
        body: removed(p) ? "" : trimAtWord(p.body),
        closed: closed(p),
        removed: removed(p),
      }));
    },

    debate(limit: number = DEBATE_PAGE): DebateView {
      const shown = snapshot.posts
        .filter((p) => p.kind === "argument" && visible(p))
        .sort(oldestFirst);
      // Billion's posts lead, Yes before No, and are never counted: they
      // summarize the bill, so they don't make a debate look argued.
      const byBillion = (p: PostRow) => p.billionLens !== null;
      // Official arguments alternate Yes and No, so neither side's voter
      // guide fills the top of the list.
      const turn = new Map<string, number>();
      const seen = new Map<string | null, number>();
      for (const p of shown) {
        if (p.official === null) continue;
        const n = seen.get(p.side) ?? 0;
        turn.set(p.id, n);
        seen.set(p.side, n + 1);
      }
      const sideOrder = (p: PostRow) =>
        p.side === "yes" ? 0 : p.side === "no" ? 1 : 2;
      const args = shown.sort(
        (a, b) =>
          Number(byBillion(b)) - Number(byBillion(a)) ||
          (byBillion(a) && byBillion(b) ? sideOrder(a) - sideOrder(b) : 0) ||
          Number(a.official === null) - Number(b.official === null) ||
          (turn.get(a.id) ?? 0) - (turn.get(b.id) ?? 0) ||
          (a.official && b.official ? sideOrder(a) - sideOrder(b) : 0) ||
          oldestFirst(a, b),
      );
      return {
        ...summary,
        kind: snapshot.debate.kind,
        framework: snapshot.debate.framework,
        arguments: args.slice(0, limit).map(card),
        more: Math.max(0, args.length - limit),
        totals: {
          arguments: args.filter((p) => !byBillion(p)).length,
          posts: snapshot.posts.filter((p) => visible(p) && !byBillion(p))
            .length,
          mindChanges: snapshot.mindChanges.filter((m) => {
            const post = posts.get(m.postId);
            return post !== undefined && !removed(post) && !byBillion(post);
          }).length,
        },
        viewer: {
          signedIn: viewer.userId !== null,
          checkPassed: viewer.checkPassed,
          askProofLeft: viewer.askProofLeft,
        },
      };
    },

    thread(post: PostRow) {
      return {
        debate: summary,
        post: postView(post),
        replies: descendants(post.id)
          .filter(visible)
          .map((p) => reply(p, post.id)),
      };
    },

    steps(post: PostRow): StepView[] {
      return snapshot.steps
        .filter((s) => s.postId === post.id)
        .sort((a, b) => a.position - b.position)
        .map(stepView);
    },

    stepThread(step: StepRow) {
      const argument = posts.get(step.postId);
      if (!argument) return null;
      return {
        debate: summary,
        argument: card(argument),
        step: stepView(step),
        replies: stepReplies(step)
          .filter(visible)
          .map((p) => reply(p, argument.id)),
      };
    },

    why(post: PostRow): WhyView {
      const gone = removed(post);
      const sentences = gone
        ? []
        : mindSentences(post.body, !!post.billionLens);
      const challengers = new Set(
        (children.get(post.id) ?? [])
          .filter((c) => c.kind === "challenge" && !removed(c))
          .map((c) => c.authorId),
      );
      const reviews = Object.fromEntries(
        REVIEW_CHECKS.map((c) => [c, 0]),
      ) as WhyView["reviews"];
      const counted = snapshot.reviews.filter(
        (review) =>
          review.postId === post.id &&
          review.wasChallenger &&
          challengers.has(review.reviewerId),
      );
      if (counted.length >= MIN_REVIEWERS_FOR_TICKS)
        for (const review of counted)
          for (const check of REVIEW_CHECKS)
            if (review.checks[check] === true) reviews[check] += 1;
      return {
        mindChanges: snapshot.mindChanges
          .filter((m) => m.postId === post.id && !viewer.blocked.has(m.userId))
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
          .map((m) => {
            const person = snapshot.people.get(m.userId);
            return {
              author: {
                kind: "person" as const,
                id: m.userId,
                name: publicName(person?.name ?? ""),
                isYou: m.userId === viewer.userId,
                checkPassedAt: person?.checkPassedAt ?? null,
                mascot: person?.mascot ?? null,
              },
              parts: m.parts.map((part) => ({
                ...part,
                text:
                  part.type === "source"
                    ? gone
                      ? ""
                      : (post.source?.text ?? "")
                    : (sentences[part.index] ?? ""),
              })),
              note: m.note,
              createdAt: m.createdAt,
            };
          }),
        reviews,
        challengerCount: challengers.size,
      };
    },
  };
}
export type DebateViews = ReturnType<typeof debateViews>;
