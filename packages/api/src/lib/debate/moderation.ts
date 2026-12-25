/**
 * Post-moderation for the debate: reports wait in one queue, the automated
 * check gives its reading of each reported post, and a moderator keeps or
 * removes it. Every decision is recorded on the reports it closes, with who
 * decided and when, so it can be audited and appealed.
 */
import type { DebateMascot } from "@acme/validators";
import { and, asc, count, desc, eq, inArray, isNull, sql } from "@acme/db";
import { db } from "@acme/db/client";
import {
  Debate,
  DebateModerator,
  DebatePost,
  DebateReport,
  DebateSuspension,
} from "@acme/db/schema";
import { publicName } from "@acme/validators";

import type { ContentProblem } from "./content-check";
import { recheck } from "./content-check";
import { debateError } from "./rules";
import { loadPeople, lock, lockThread, reopenRequest } from "./store";

export const QUEUE_PAGE = 20;

type Reason = (typeof DebateReport.$inferSelect)["reason"];

export interface QueueItem {
  post: {
    id: string;
    kind: string;
    body: string;
    createdAt: Date;
    held: boolean;
    removed: boolean;
    official: boolean;
    /** The words it answers, so a reply is read in context. */
    replyingTo: string | null;
  };
  author: {
    id: string | null;
    /** The account name, for the moderator to read. */
    name: string | null;
    /** The name and chosen mascot the debate shows them with. */
    publicName: string | null;
    mascot: DebateMascot | null;
    /** Their earlier posts a moderator removed. */
    priorRemovals: number;
    /** Already stopped from writing. */
    suspended: boolean;
  };
  debate: { id: string; question: string; measureNumber: string | null };
  reports: {
    count: number;
    reasons: Partial<Record<Reason, number>>;
    /** What reporters wrote under "Another reason", newest first. */
    notes: string[];
    firstAt: Date;
  };
  /** The automated check's reading of the words as they stand now. */
  check: ContentProblem | null;
}

export async function isModerator(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ userId: DebateModerator.userId })
    .from(DebateModerator)
    .where(eq(DebateModerator.userId, userId));
  return !!row;
}

/**
 * Reported posts with an open report. Held posts come first, since they are
 * out of view and their author is waiting; then the most reported; then the
 * longest waiting.
 */
export async function queue(cursor: number) {
  const open = db
    .select({
      postId: DebateReport.postId,
      n: count().as("n"),
      firstAt: sql<Date>`min(${DebateReport.createdAt})`.as("first_at"),
    })
    .from(DebateReport)
    .where(isNull(DebateReport.resolvedAt))
    .groupBy(DebateReport.postId)
    .as("open");
  const rows = await db
    .select({ post: DebatePost, n: open.n, firstAt: open.firstAt })
    .from(open)
    .innerJoin(DebatePost, eq(DebatePost.id, open.postId))
    .orderBy(
      sql`${DebatePost.heldAt} is null`,
      desc(open.n),
      asc(open.firstAt),
      asc(DebatePost.id),
    )
    .limit(QUEUE_PAGE + 1)
    .offset(cursor);
  const page = rows.slice(0, QUEUE_PAGE);
  const [total] = await db
    .select({ n: sql<number>`count(distinct ${DebateReport.postId})::int` })
    .from(DebateReport)
    .where(isNull(DebateReport.resolvedAt));
  if (!page.length) return { items: [], nextCursor: null, total: 0 };

  const postIds = page.map((r) => r.post.id);
  const parentIds = page.flatMap((r) =>
    r.post.parentId ? [r.post.parentId] : [],
  );
  const authorIds = [
    ...new Set(page.flatMap((r) => (r.post.authorId ? [r.post.authorId] : []))),
  ];
  const debateIds = [...new Set(page.map((r) => r.post.debateId))];
  const [reports, parents, authors, removals, debates, suspensions] =
    await Promise.all([
      db
        .select({
          postId: DebateReport.postId,
          reason: DebateReport.reason,
          note: DebateReport.note,
        })
        .from(DebateReport)
        .where(
          and(
            inArray(DebateReport.postId, postIds),
            isNull(DebateReport.resolvedAt),
          ),
        )
        .orderBy(desc(DebateReport.createdAt)),
      parentIds.length
        ? db
            .select({ id: DebatePost.id, body: DebatePost.body })
            .from(DebatePost)
            .where(inArray(DebatePost.id, parentIds))
        : [],
      loadPeople(authorIds),
      authorIds.length
        ? db
            .select({ authorId: DebatePost.authorId, n: count() })
            .from(DebatePost)
            .where(
              and(
                inArray(DebatePost.authorId, authorIds),
                eq(DebatePost.removedBy, "moderator"),
              ),
            )
            .groupBy(DebatePost.authorId)
        : [],
      db
        .select({
          id: Debate.id,
          question: Debate.question,
          measureNumber: Debate.measureNumber,
        })
        .from(Debate)
        .where(inArray(Debate.id, debateIds)),
      authorIds.length
        ? db
            .select({ userId: DebateSuspension.userId })
            .from(DebateSuspension)
            .where(inArray(DebateSuspension.userId, authorIds))
        : [],
    ]);
  const suspendedIds = new Set(suspensions.map((s) => s.userId));
  const parentBody = new Map(parents.map((p) => [p.id, p.body]));
  const removed = new Map(removals.map((r) => [r.authorId, r.n]));
  const debateOf = new Map(debates.map((d) => [d.id, d]));

  const items: QueueItem[] = page.map(({ post, n, firstAt }) => {
    const mine = reports.filter((r) => r.postId === post.id);
    const reasons: Partial<Record<Reason, number>> = {};
    for (const r of mine) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
    const debate = debateOf.get(post.debateId);
    const person = post.authorId ? authors.get(post.authorId) : undefined;
    return {
      post: {
        id: post.id,
        kind: post.kind,
        body: post.body,
        createdAt: post.createdAt,
        held: post.heldAt !== null,
        removed: post.removedAt !== null,
        official: post.official !== null,
        replyingTo: post.parentId
          ? (post.quote?.text ?? parentBody.get(post.parentId) ?? null)
          : null,
      },
      author: {
        id: post.authorId,
        name: person?.name ?? null,
        publicName: person ? publicName(person.name) : null,
        mascot: person?.mascot ?? null,
        priorRemovals: post.authorId ? (removed.get(post.authorId) ?? 0) : 0,
        suspended: !!post.authorId && suspendedIds.has(post.authorId),
      },
      debate: {
        id: post.debateId,
        question: debate?.question ?? "",
        measureNumber: debate?.measureNumber ?? null,
      },
      reports: {
        count: n,
        reasons,
        notes: mine.flatMap((r) => (r.note ? [r.note] : [])).slice(0, 3),
        firstAt: new Date(firstAt),
      },
      check: post.removedAt ? null : recheck(post.body),
    };
  });
  return {
    items,
    nextCursor: rows.length > QUEUE_PAGE ? cursor + QUEUE_PAGE : null,
    total: total?.n ?? items.length,
  };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Stops an account from writing in the debate: no arguments, replies,
 * reports, flags or mind changes. It can still read and delete itself.
 * Suspending twice keeps the first record.
 */
export async function suspend(
  input: { userId: string; suspendedBy: string; postId?: string },
  q: typeof db | Tx = db,
) {
  await q
    .insert(DebateSuspension)
    .values({
      userId: input.userId,
      suspendedBy: input.suspendedBy,
      postId: input.postId ?? null,
    })
    .onConflictDoNothing();
}

export async function liftSuspension(userId: string) {
  const lifted = await db
    .delete(DebateSuspension)
    .where(eq(DebateSuspension.userId, userId))
    .returning({ userId: DebateSuspension.userId });
  return lifted.length > 0;
}

/**
 * Keep restores a held post; remove takes it down for everyone, as its
 * author's own removal would, and can also suspend its author. Either way
 * every open report on it closes.
 */
export async function decide(
  input: { postId: string; outcome: "keep" | "remove"; suspend?: boolean },
  moderatorId: string,
) {
  return db.transaction(async (tx) => {
    await lock(tx, `debate-hold:${input.postId}`);
    await lockThread(tx, input.postId);
    const [post] = await tx
      .select({
        id: DebatePost.id,
        official: DebatePost.official,
        authorId: DebatePost.authorId,
        parentId: DebatePost.parentId,
      })
      .from(DebatePost)
      .where(eq(DebatePost.id, input.postId));
    if (!post) throw debateError("NOT_FOUND");
    // The published guide's words are not Billion's to take down.
    const remove = input.outcome === "remove" && post.official === null;
    const suspended = remove && !!input.suspend && post.authorId !== null;
    if (suspended && post.authorId)
      await suspend(
        { userId: post.authorId, suspendedBy: moderatorId, postId: post.id },
        tx,
      );
    await tx
      .update(DebatePost)
      .set(
        remove
          ? { removedAt: new Date(), removedBy: "moderator", heldAt: null }
          : { heldAt: null },
      )
      .where(eq(DebatePost.id, post.id));
    if (remove) await reopenRequest(tx, post);
    const closed = await tx
      .update(DebateReport)
      .set({
        resolvedAt: new Date(),
        resolvedBy: moderatorId,
        outcome: remove ? "removed" : "kept",
      })
      .where(
        and(eq(DebateReport.postId, post.id), isNull(DebateReport.resolvedAt)),
      )
      .returning({ id: DebateReport.id });
    return {
      outcome: remove ? ("removed" as const) : ("kept" as const),
      closedReports: closed.length,
      suspended,
    };
  });
}
