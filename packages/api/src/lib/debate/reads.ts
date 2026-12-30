import { createHash } from "node:crypto";
import { z } from "zod";

import type { SQLWrapper } from "@acme/db";
import type {
  DebateMascot,
  Framework,
  KarmaFact,
  MindPart,
  ProfileStat,
  ReviewCheck,
  Side,
  Skill,
} from "@acme/validators";
import {
  alias,
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from "@acme/db";
import { db } from "@acme/db/client";
import {
  Bill,
  Debate,
  DebateAiUsage,
  DebateBlock,
  DebateMindChange,
  DebatePost,
  DebateProfile,
  DebateReview,
  DebateStep,
  SkillsCheckSkill,
  user,
} from "@acme/db/schema";
import {
  computeKarma,
  CONCEDABLE_KINDS,
  DebateMascotSchema,
  HIDDEN_PROFILE_STATS,
  OBLIGATING_KINDS,
  profileSkills,
  publicName,
  splitSentences,
} from "@acme/validators";

import type { GuidePiece, GuideSplitter, StepSplitter } from "./ai";
import type { GuideCases } from "./official";
import type { DebateViews, ReplyView, StepView, Viewer } from "./views";
import { getGuideSplit, setGuideSplit } from "../civic";
import { faithfulGuideSplit, faithfulSplit } from "./ai";
import { isModerator } from "./moderation";
import {
  cruxQuestion,
  filedCases,
  guideArguments,
  officialArgumentsUnder,
  sourcePassages,
} from "./official";
import { debateError } from "./rules";
import {
  argumentCounts,
  billRef,
  billRefColumns,
  checkPassedAt,
  debateIdOfPost,
  ensureBillDebate,
  ensureFrameworkDebates,
  ensureMeasureDebate,
  loadMeasureGraph,
  loadSnapshot,
  loadViewer,
  lock,
  measureRef,
  seedOfficials,
} from "./store";
import { debateViews, hasCross } from "./views";

const OBLIGATING = [...OBLIGATING_KINDS];
const CONCEDABLE = [...CONCEDABLE_KINDS];
const excerpt = (text: string) =>
  text.length > 140 ? `${text.slice(0, 139).trimEnd()}…` : text;

/** The sentences someone tapped as changing their mind, or the whole post. */
function partsText(body: string, parts: readonly MindPart[]): string {
  const sentences = splitSentences(body);
  const picked = parts.flatMap((p) =>
    p.type === "sentence" && sentences[p.index] ? [sentences[p.index]] : [],
  );
  return picked.length ? picked.join(" ") : body;
}

export async function viewsOfDebate(debateId: string, viewer: Viewer) {
  const snapshot = await loadSnapshot(debateId, viewer.userId);
  if (!snapshot) throw debateError("NOT_FOUND");
  return debateViews(snapshot, viewer);
}

export async function map(debateId: string, viewer: Viewer) {
  return (await viewsOfDebate(debateId, viewer)).map();
}

/** Views of the debate holding `postId`, and that post. */
export async function viewsOfPost(postId: string, viewer: Viewer) {
  const debateId = await debateIdOfPost(postId);
  if (!debateId) throw debateError("NOT_FOUND");
  const views = await viewsOfDebate(debateId, viewer);
  const post = views.post(postId);
  if (!post) throw debateError("NOT_FOUND");
  return { views, post };
}

export async function getDebate(
  id: string,
  viewer: Viewer,
  limit?: number,
  guides: GuideSplitter | null = null,
) {
  await refreshOfficials(id, guides);
  return (await viewsOfDebate(id, viewer)).debate(limit);
}

/** A measure debate opened by id posts any official arguments it lacks. */
async function refreshOfficials(id: string, guides: GuideSplitter | null) {
  const [row] = await db
    .select({
      kind: Debate.kind,
      electionDate: Debate.electionDate,
      measureNumber: Debate.measureNumber,
      cruxId: Debate.cruxId,
    })
    .from(Debate)
    .where(eq(Debate.id, id));
  if (row?.kind !== "measure" || !row.measureNumber || !row.cruxId) return;
  const loaded = await loadMeasureGraph(row.electionDate, row.measureNumber);
  if (loaded)
    await seedOfficials(
      id,
      await officialArgumentsOrGuide(loaded, row.cruxId, guides),
    );
}

/** The graph's ballot arguments on a question, else the guide's claims. */
async function officialArgumentsOrGuide(
  loaded: NonNullable<Awaited<ReturnType<typeof loadMeasureGraph>>>,
  cruxId: string,
  guides: GuideSplitter | null,
) {
  const fromGraph = officialArgumentsUnder(loaded.graph, cruxId);
  if (fromGraph.length) return fromGraph;
  const splits = guides
    ? await guideSplits(loaded.entry, loaded.measure.electionDate, guides)
    : {};
  return guideArguments(loaded.entry, splits);
}

const guidePieces = z.array(
  z.object({ sentences: z.array(z.number()), steps: z.array(z.string()) }),
);

/**
 * Each filed side's claims, split once per wording and shared by every
 * question on the measure. A split the model gets wrong twice is `[]`, so
 * that side waits for the next open rather than posting its whole case.
 */
async function guideSplits(
  entry: GuideCases,
  electionDate: string,
  guides: GuideSplitter,
): Promise<Partial<Record<Side, GuidePiece[]>>> {
  const sides = await Promise.all(
    filedCases(entry).map(async ({ side, sentences }) => {
      const key = {
        electionDate,
        number: entry.number,
        side,
        words: createHash("sha256").update(sentences.join("\n")).digest("hex"),
      };
      const cached = guidePieces.safeParse(await getGuideSplit(key));
      if (cached.success && faithfulGuideSplit(sentences, cached.data))
        return [side, cached.data] as const;
      for (let attempt = 0; attempt < 2; attempt++) {
        const pieces = await guides
          .splitGuide(sentences)
          .catch((error: unknown) => {
            console.warn("[debate] guide split failed", error);
            return null;
          });
        if (pieces && faithfulGuideSplit(sentences, pieces)) {
          await setGuideSplit(key, pieces);
          return [side, pieces] as const;
        }
      }
      return [side, []] as const;
    }),
  );
  const splits: Partial<Record<Side, GuidePiece[]>> = {};
  for (const [side, pieces] of sides) splits[side] = [...pieces];
  return splits;
}

export async function forCrux(
  input: {
    number: string;
    cruxId: string;
    electionDate?: string;
    limit?: number;
  },
  viewer: Viewer,
  guides: GuideSplitter | null = null,
) {
  const loaded = await loadMeasureGraph(input.electionDate, input.number);
  const question = loaded && cruxQuestion(loaded.graph, input.cruxId);
  if (loaded && question) {
    const id = await ensureMeasureDebate(
      {
        electionDate: loaded.measure.electionDate,
        measureNumber: input.number,
        cruxId: input.cruxId,
        question,
      },
      await officialArgumentsOrGuide(loaded, input.cruxId, guides),
    );
    return (await viewsOfDebate(id, viewer)).debate(input.limit);
  }
  // Without a published graph, an existing debate stays readable.
  const [existing] = await db
    .select({ id: Debate.id })
    .from(Debate)
    .where(
      and(
        eq(Debate.measureNumber, input.number),
        eq(Debate.cruxId, input.cruxId),
        input.electionDate
          ? eq(Debate.electionDate, input.electionDate)
          : undefined,
      ),
    )
    .orderBy(desc(Debate.electionDate))
    .limit(1);
  if (!existing) throw debateError("NOT_FOUND");
  return getDebate(existing.id, viewer, input.limit, guides);
}

/** A bill's debate, created on first open, so every bill has one. */
export async function forBill(
  input: { billId: string; limit?: number },
  viewer: Viewer,
) {
  const id = await ensureBillDebate(input.billId);
  if (!id) throw debateError("NOT_FOUND");
  return getDebate(id, viewer, input.limit);
}

/** What a bill's reader shows before opening its debate; reading creates nothing. */
export async function billArguments(billId: string) {
  const [debate] = await db
    .select({ id: Debate.id })
    .from(Debate)
    .where(eq(Debate.billId, billId));
  const counts = debate ? await argumentCounts([debate.id]) : null;
  return { argumentCount: (debate && counts?.get(debate.id)) ?? 0 };
}

/** Where a page of `billDebates` ended: the last row's exact activity time and id. */
export const BILL_DEBATES_CURSOR = /^(.+)\|([0-9a-f-]{36})$/;

/**
 * Bill debates someone has posted in, the most recently argued first.
 * Billion's posts open every bill debate, so they never list one, count as
 * an argument or move it up; a reply to them does. Pages by keyset, so a
 * debate that moves to the top between pages is not shown twice and none is
 * skipped.
 */
export async function billDebates(input: { cursor?: string; limit: number }) {
  const lastPost = sql`max(${DebatePost.createdAt})`;
  const argumentCount = sql<number>`(count(*) filter (where ${DebatePost.kind} = 'argument'))::int`;
  const after = input.cursor ? BILL_DEBATES_CURSOR.exec(input.cursor) : null;
  const rows = await db
    .select({
      id: Debate.id,
      question: Debate.question,
      bill: billRefColumns,
      argumentCount,
      lastPostAt: lastPost.mapWith(DebatePost.createdAt),
      // Text keeps the microseconds a JS Date would drop.
      at: sql<string>`${lastPost}::text`,
    })
    .from(Debate)
    .innerJoin(Bill, eq(Bill.id, Debate.billId))
    .innerJoin(
      DebatePost,
      and(
        eq(DebatePost.debateId, Debate.id),
        isNull(DebatePost.billionLens),
        isNull(DebatePost.removedAt),
        isNull(DebatePost.heldAt),
      ),
    )
    .where(eq(Debate.kind, "bill"))
    .groupBy(Debate.id, Bill.id)
    .having(
      after
        ? sql`(${lastPost}, ${Debate.id}) < (${after[1]}::timestamptz, ${after[2]}::uuid)`
        : undefined,
    )
    .orderBy(desc(lastPost), desc(Debate.id))
    .limit(input.limit + 1);
  const page = rows.slice(0, input.limit);
  const last = page.at(-1);
  return {
    items: page.map(({ at: _at, ...row }) => row),
    nextCursor:
      rows.length > input.limit && last ? `${last.at}|${last.id}` : null,
  };
}

export async function forFramework(
  framework: Framework,
  viewer: Viewer,
  limit?: number,
) {
  const ids = await ensureFrameworkDebates();
  const id = ids.get(framework);
  if (!id) throw debateError("NOT_FOUND");
  return getDebate(id, viewer, limit);
}

export async function thread(postId: string, viewer: Viewer) {
  const { views, post } = await viewsOfPost(postId, viewer);
  return views.thread(post);
}

export interface StepsResult {
  available: boolean;
  steps: StepView[];
}

/** Splits one person can start per rolling day; past it they read what's cached. */
export const SPLIT_DAILY_CAP = 20;

/**
 * Claims the right to split `postId` for `userId`: under the post's lock,
 * no steps yet, no try in the last day (a failed or still-running split),
 * and the person under their daily cap. The claim is recorded before the
 * model is called, so concurrent readers never call it twice and a failure
 * waits a day.
 */
async function claimSplit(postId: string, userId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    await lock(tx, `debate-split:${userId}`);
    await lock(tx, `debate-steps:${postId}`);
    const [cached] = await tx
      .select({ n: count() })
      .from(DebateStep)
      .where(eq(DebateStep.postId, postId));
    if (cached?.n) return false;
    const [post] = await tx
      .select({
        recent: sql<boolean>`${DebatePost.splitAttemptedAt} > now() - interval '1 day'`,
      })
      .from(DebatePost)
      .where(eq(DebatePost.id, postId));
    if (!post || post.recent) return false;
    const [used] = await tx
      .select({ n: count() })
      .from(DebateAiUsage)
      .where(
        and(
          eq(DebateAiUsage.userId, userId),
          eq(DebateAiUsage.purpose, "split"),
          gt(DebateAiUsage.createdAt, sql`now() - interval '1 day'`),
        ),
      );
    if ((used?.n ?? 0) >= SPLIT_DAILY_CAP) return false;
    await tx
      .update(DebatePost)
      .set({
        splitAttempts: sql`${DebatePost.splitAttempts} + 1`,
        splitAttemptedAt: sql`now()`,
      })
      .where(eq(DebatePost.id, postId));
    await tx.insert(DebateAiUsage).values({ userId, purpose: "split" });
    return true;
  });
}

/**
 * An argument's steps. An official argument is split by the model once and
 * cached. Only a signed-in reader can start the paid split, so anonymous
 * reads cost nothing; anyone else reads the cached steps or none.
 */
export async function steps(
  postId: string,
  viewer: Viewer,
  splitter: StepSplitter | null,
): Promise<StepsResult> {
  const { views, post } = await viewsOfPost(postId, viewer);
  const existing = views.steps(post);
  if (existing.length || !post.official || post.removedAt)
    return { available: true, steps: existing };
  const unavailable = { available: false, steps: [] };
  if (!splitter || !viewer.userId) return unavailable;
  if (!(await claimSplit(postId, viewer.userId))) {
    const now = await viewsOfPost(postId, viewer);
    const cached = now.views.steps(now.post);
    return cached.length ? { available: true, steps: cached } : unavailable;
  }
  let split: string[] | null = null;
  for (let attempt = 0; attempt < 2 && !split; attempt++) {
    const candidate = await splitter
      .splitSteps(post.body)
      .catch((error: unknown) => {
        console.warn("[debate] step split failed", error);
        return null;
      });
    if (candidate && faithfulSplit(post.body, candidate)) split = candidate;
  }
  if (!split) return unavailable;
  await db.transaction(async (tx) => {
    await lock(tx, `debate-steps:${postId}`);
    const [row] = await tx
      .select({ n: count() })
      .from(DebateStep)
      .where(eq(DebateStep.postId, postId));
    if (row?.n) return;
    await tx.insert(DebateStep).values(
      split.map((text, position) => ({
        postId,
        position,
        text,
        wordedBy: "billion" as const,
      })),
    );
  });
  const reloaded = await viewsOfPost(postId, viewer);
  return { available: true, steps: reloaded.views.steps(reloaded.post) };
}

export async function stepThread(stepId: string, viewer: Viewer) {
  const [row] = await db
    .select({ debateId: DebatePost.debateId })
    .from(DebateStep)
    .innerJoin(DebatePost, eq(DebatePost.id, DebateStep.postId))
    .where(eq(DebateStep.id, stepId));
  if (!row) throw debateError("NOT_FOUND");
  const views = await viewsOfDebate(row.debateId, viewer);
  const step = views.step(stepId);
  const result = step && views.stepThread(step);
  if (!result) throw debateError("NOT_FOUND");
  return result;
}

export async function why(postId: string, viewer: Viewer) {
  const { views, post } = await viewsOfPost(postId, viewer);
  return views.why(post);
}

/**
 * When the person last did something that could leave them caught up: their
 * newest post, or the newest request on their posts that got resolved. Null
 * when they have never posted.
 */
async function lastDebateActivity(userId: string): Promise<Date | null> {
  const parent = alias(DebatePost, "parent");
  const [[posted], [resolved]] = await Promise.all([
    db
      .select({ at: sql<Date | null>`max(${DebatePost.createdAt})` })
      .from(DebatePost)
      .where(
        and(eq(DebatePost.authorId, userId), isNull(DebatePost.removedAt)),
      ),
    db
      .select({ at: sql<Date | null>`max(${DebatePost.resolvedAt})` })
      .from(DebatePost)
      .innerJoin(parent, eq(parent.id, DebatePost.parentId))
      .where(
        and(eq(parent.authorId, userId), inArray(DebatePost.kind, OBLIGATING)),
      ),
  ]);
  if (!posted?.at) return null;
  const times = [posted.at, resolved?.at]
    .filter((at): at is Date => at != null)
    .map((at) => new Date(at).getTime());
  return new Date(Math.max(...times));
}

/** True for a row whose author `userId` blocked; a visitor blocked nobody. */
const byBlocked = (userId: string | null, authorId: SQLWrapper) =>
  sql`exists (select 1 from ${DebateBlock} where ${DebateBlock.blockerId} = ${userId} and ${DebateBlock.blockedId} = ${authorId})`;

/** Anyone may read the post: not taken down, nor held until a moderator looks. */
const readable = (post: { removedAt: SQLWrapper; heldAt: SQLWrapper }) =>
  and(isNull(post.removedAt), isNull(post.heldAt));

/**
 * Unresolved requests on the person's posts, oldest first. Requests from
 * people they blocked are not shown to them, so they are not owed either.
 */
async function owedRequests(userId: string) {
  const parent = alias(DebatePost, "parent");
  return db
    .select({ id: DebatePost.id, debateId: DebatePost.debateId })
    .from(DebatePost)
    .innerJoin(parent, eq(parent.id, DebatePost.parentId))
    .where(
      and(
        eq(parent.authorId, userId),
        readable(parent),
        inArray(DebatePost.kind, OBLIGATING),
        isNull(DebatePost.resolution),
        readable(DebatePost),
        sql`${DebatePost.authorId} <> ${userId}`,
        sql`not ${byBlocked(userId, DebatePost.authorId)}`,
      ),
    )
    .orderBy(asc(DebatePost.createdAt));
}

export async function viewerSummary(
  session: { id: string; name: string } | null,
) {
  if (!session)
    return {
      signedIn: false as const,
      checkPassedAt: null,
      skillsPassed: [] as Skill[],
      askProofLeft: null,
      owedCount: 0,
      lastActiveAt: null,
      mascot: null,
      moderator: false,
      suspended: false,
    };
  const [viewer, passedAt, mascot, skills, owed, moderator, lastActiveAt] =
    await Promise.all([
      loadViewer(session.id),
      checkPassedAt(session.id),
      mascotOf(session.id),
      db
        .select({ skill: SkillsCheckSkill.skill })
        .from(SkillsCheckSkill)
        .where(eq(SkillsCheckSkill.userId, session.id)),
      owedRequests(session.id),
      isModerator(session.id),
      lastDebateActivity(session.id),
    ]);
  return {
    signedIn: true as const,
    userId: session.id,
    name: publicName(session.name),
    checkPassedAt: passedAt,
    mascot,
    skillsPassed: skills.map((s) => s.skill),
    askProofLeft: viewer.askProofLeft,
    owedCount: owed.length,
    lastActiveAt,
    moderator,
    suspended: viewer.suspended,
  };
}

export async function inbox(viewer: Viewer & { userId: string }) {
  const userId = viewer.userId;
  const owed = await owedRequests(userId);
  const byDebate = new Map<string, DebateViews>();
  for (const debateId of new Set(owed.map((o) => o.debateId)))
    byDebate.set(debateId, await viewsOfDebate(debateId, viewer));
  const items = owed.flatMap(({ id, debateId }) => {
    const views = byDebate.get(debateId);
    const request = views?.post(id);
    const yours = request?.parentId ? views?.post(request.parentId) : undefined;
    if (!views || !request || !yours) return [];
    const measure = views.summary.measure;
    return [
      {
        request: views.reply(request, views.rootOf(id)) satisfies ReplyView,
        yourPost: {
          id: yours.id,
          excerpt: excerpt(yours.body),
          debateQuestion: views.summary.question,
          measureLabel: measure ? `Prop ${measure.number}` : null,
        },
      },
    ];
  });

  const reviews = await db
    .select({
      postId: DebateReview.postId,
      body: DebatePost.body,
      checks: DebateReview.checks,
      createdAt: DebateReview.createdAt,
    })
    .from(DebateReview)
    .innerJoin(DebatePost, eq(DebatePost.id, DebateReview.postId))
    .where(
      and(
        eq(DebatePost.authorId, userId),
        readable(DebatePost),
        sql`not ${byBlocked(userId, DebateReview.reviewerId)}`,
      ),
    )
    .orderBy(desc(DebateReview.createdAt));
  const crosses = reviews
    .filter((r) => hasCross(r.checks))
    .map((r) => ({
      postId: r.postId,
      excerpt: excerpt(r.body),
      failedChecks: (Object.keys(r.checks) as ReviewCheck[]).filter(
        (c) => r.checks[c] === false,
      ),
      createdAt: r.createdAt,
    }));

  // Conceding is a way of responding, so it counts as answered. Requests a
  // concession closed were never yours to answer, so they leave the total and
  // are counted on their own.
  const parent = alias(DebatePost, "parent");
  const [record] = await db
    .select({
      of: sql<number>`count(*) filter (where ${DebatePost.resolution} is distinct from 'closed')::int`,
      answered: sql<number>`count(*) filter (where ${DebatePost.resolution} in ('answered', 'conceded'))::int`,
      closed: sql<number>`count(*) filter (where ${DebatePost.resolution} = 'closed')::int`,
    })
    .from(DebatePost)
    .innerJoin(parent, eq(parent.id, DebatePost.parentId))
    .where(
      and(
        eq(parent.authorId, userId),
        inArray(DebatePost.kind, OBLIGATING),
        isNull(DebatePost.removedAt),
        sql`${DebatePost.authorId} <> ${userId}`,
      ),
    );
  return {
    owed: items,
    crosses,
    record: {
      answered: record?.answered ?? 0,
      of: record?.of ?? 0,
      closed: record?.closed ?? 0,
    },
  };
}

export async function mascotOf(userId: string): Promise<DebateMascot | null> {
  const [row] = await db
    .select({ mascot: DebateProfile.mascot })
    .from(DebateProfile)
    .where(eq(DebateProfile.userId, userId));
  return DebateMascotSchema.safeParse(row?.mascot).data ?? null;
}

export async function profileSettings(userId: string) {
  const [row] = await db
    .select({ stats: DebateProfile.stats, mascot: DebateProfile.mascot })
    .from(DebateProfile)
    .where(eq(DebateProfile.userId, userId));
  return {
    ...HIDDEN_PROFILE_STATS,
    ...row?.stats,
    mascot: DebateMascotSchema.safeParse(row?.mascot).data ?? null,
  };
}

/** Null goes back to the picture derived from the name. */
export async function setMascot(userId: string, mascot: DebateMascot | null) {
  await db
    .insert(DebateProfile)
    .values({ userId, stats: HIDDEN_PROFILE_STATS, mascot })
    .onConflictDoUpdate({
      target: DebateProfile.userId,
      set: { mascot, updatedAt: new Date() },
    });
  return { mascot };
}

export async function setProfileSettings(
  userId: string,
  stats: Record<ProfileStat, boolean>,
) {
  await db
    .insert(DebateProfile)
    .values({ userId, stats })
    .onConflictDoUpdate({
      target: DebateProfile.userId,
      set: { stats, updatedAt: new Date() },
    });
  return stats;
}

/** Facts about one person that karma is computed from (never stored). */
export async function karmaFacts(userId: string): Promise<KarmaFact[]> {
  const parent = alias(DebatePost, "parent");
  const [onTheirPosts, theirChanges, reviews, answered, conceded, wonByAsking] =
    await Promise.all([
      db
        .select({
          changerId: DebateMindChange.userId,
          debateId: DebatePost.debateId,
          changerChecked: DebateMindChange.changerChecked,
        })
        .from(DebateMindChange)
        .innerJoin(DebatePost, eq(DebatePost.id, DebateMindChange.postId))
        .where(eq(DebatePost.authorId, userId)),
      db
        .select({ debateId: DebatePost.debateId })
        .from(DebateMindChange)
        .innerJoin(DebatePost, eq(DebatePost.id, DebateMindChange.postId))
        .where(
          and(
            eq(DebateMindChange.userId, userId),
            isNull(DebatePost.billionLens),
          ),
        ),
      db
        .select({
          reviewerId: DebateReview.reviewerId,
          debateId: DebatePost.debateId,
          checks: DebateReview.checks,
        })
        .from(DebateReview)
        .innerJoin(DebatePost, eq(DebatePost.id, DebateReview.postId))
        .where(
          and(
            eq(DebatePost.authorId, userId),
            eq(DebateReview.wasChallenger, true),
          ),
        ),
      db
        .select({ askerId: DebatePost.authorId, debateId: DebatePost.debateId })
        .from(DebatePost)
        .innerJoin(parent, eq(parent.id, DebatePost.parentId))
        .where(
          and(
            eq(parent.authorId, userId),
            inArray(DebatePost.kind, OBLIGATING),
            eq(DebatePost.resolution, "answered"),
          ),
        ),
      // You conceded on one of your posts: you changed your own mind.
      db
        .select({ debateId: parent.debateId })
        .from(DebatePost)
        .innerJoin(parent, eq(parent.id, DebatePost.parentId))
        .where(
          and(
            eq(parent.authorId, userId),
            inArray(DebatePost.kind, CONCEDABLE),
            eq(DebatePost.resolution, "conceded"),
          ),
        ),
      // Someone conceded to your challenge or condition: your reply did it.
      db
        .select({
          changerId: parent.authorId,
          debateId: DebatePost.debateId,
          changerChecked: DebatePost.concededChecked,
        })
        .from(DebatePost)
        .innerJoin(parent, eq(parent.id, DebatePost.parentId))
        .where(
          and(
            eq(DebatePost.authorId, userId),
            inArray(DebatePost.kind, CONCEDABLE),
            eq(DebatePost.resolution, "conceded"),
          ),
        ),
    ]);
  return [
    ...onTheirPosts.map((m) => ({
      type: "mind_changed" as const,
      authorId: userId,
      ...m,
    })),
    ...theirChanges.map((m) => ({
      type: "own_mind_changed" as const,
      userId,
      debateId: m.debateId,
    })),
    ...reviews
      .filter((r) => !hasCross(r.checks))
      .map((r) => ({
        type: "well_argued" as const,
        reviewerId: r.reviewerId,
        authorId: userId,
        debateId: r.debateId,
      })),
    ...answered.flatMap((a) =>
      a.askerId
        ? [
            {
              type: "answered" as const,
              askerId: a.askerId,
              authorId: userId,
              debateId: a.debateId,
            },
          ]
        : [],
    ),
    ...conceded.map((c) => ({
      type: "own_mind_changed" as const,
      userId,
      debateId: c.debateId,
    })),
    ...wonByAsking.flatMap((c) =>
      c.changerId
        ? [
            {
              type: "mind_changed" as const,
              authorId: userId,
              changerId: c.changerId,
              debateId: c.debateId,
              changerChecked: c.changerChecked,
            },
          ]
        : [],
    ),
  ];
}

type ProfileStats = Partial<Record<Exclude<ProfileStat, "frameworks">, number>>;

export async function profile(userId: string, viewer: Viewer) {
  const [person] = await db
    .select({
      name: user.name,
      checkPassedAt: DebateProfile.checkPassedAt,
      mascot: DebateProfile.mascot,
    })
    .from(user)
    .leftJoin(DebateProfile, eq(DebateProfile.userId, user.id))
    .where(eq(user.id, userId));
  if (!person) throw debateError("NOT_FOUND");
  // Someone the viewer blocked shows only that, and a way to unblock.
  if (viewer.blocked.has(userId))
    return {
      name: publicName(person.name),
      mascot: DebateMascotSchema.safeParse(person.mascot).data ?? null,
      isYou: false,
      blockedByYou: true as const,
      checkPassedAt: null,
      skillsPassed: [] as Skill[],
      stats: {} as ProfileStats,
      frameworks: null,
      recent: { posts: [], mindChanges: [] },
    };
  const isYou = viewer.userId === userId;
  const settings = await profileSettings(userId);
  const shows = (stat: ProfileStat) => isYou || settings[stat];
  const karma = computeKarma(userId, await karmaFacts(userId));
  const skillRows =
    isYou && !person.checkPassedAt
      ? await db
          .select({ skill: SkillsCheckSkill.skill })
          .from(SkillsCheckSkill)
          .where(eq(SkillsCheckSkill.userId, userId))
      : [];
  const stats: ProfileStats = {};
  if (shows("karma")) stats.karma = karma.total;
  if (shows("mindsChanged")) stats.mindsChanged = karma.mindsChanged;
  if (shows("ownMindChanges")) stats.ownMindChanges = karma.ownMindChanges;
  if (shows("wellArgued")) stats.wellArgued = karma.wellArgued;

  let frameworks: Partial<Record<Framework, number>> | null = null;
  if (shows("frameworks")) {
    const rows = await db
      .select({ framework: DebatePost.framework, n: count() })
      .from(DebatePost)
      .where(
        and(
          eq(DebatePost.authorId, userId),
          readable(DebatePost),
          sql`${DebatePost.framework} is not null`,
        ),
      )
      .groupBy(DebatePost.framework);
    frameworks = {};
    for (const row of rows)
      if (row.framework) frameworks[row.framework] = row.n;
  }

  // A mind change is the same fact the "own mind changes" count adds up, so
  // it is listed only to people that count is shown to.
  const listsMindChanges = shows("ownMindChanges");
  const [posts, mindChanges] = await Promise.all([
    db
      .select({
        id: DebatePost.id,
        kind: DebatePost.kind,
        body: DebatePost.body,
        debateId: Debate.id,
        debateQuestion: Debate.question,
        createdAt: DebatePost.createdAt,
      })
      .from(DebatePost)
      .innerJoin(Debate, eq(Debate.id, DebatePost.debateId))
      .where(and(eq(DebatePost.authorId, userId), readable(DebatePost)))
      .orderBy(desc(DebatePost.createdAt))
      .limit(20),
    listsMindChanges
      ? db
          .select({
            postId: DebateMindChange.postId,
            note: DebateMindChange.note,
            parts: DebateMindChange.parts,
            body: DebatePost.body,
            debateId: Debate.id,
            debateQuestion: Debate.question,
            createdAt: DebateMindChange.createdAt,
          })
          .from(DebateMindChange)
          .innerJoin(DebatePost, eq(DebatePost.id, DebateMindChange.postId))
          .innerJoin(Debate, eq(Debate.id, DebatePost.debateId))
          .where(
            and(
              eq(DebateMindChange.userId, userId),
              readable(DebatePost),
              sql`not ${byBlocked(viewer.userId, DebatePost.authorId)}`,
              isNull(DebatePost.billionLens),
            ),
          )
          .orderBy(desc(DebateMindChange.createdAt))
          .limit(20)
      : [],
  ]);
  return {
    name: publicName(person.name),
    mascot: DebateMascotSchema.safeParse(person.mascot).data ?? null,
    isYou,
    blockedByYou: false as const,
    checkPassedAt: person.checkPassedAt,
    skillsPassed: profileSkills({
      checkPassed: person.checkPassedAt !== null,
      isYou,
      passed: skillRows.map((row) => row.skill),
    }),
    stats,
    frameworks,
    ...(isYou ? { settings } : {}),
    recent: {
      posts: posts.map(({ body, ...p }) => ({ ...p, excerpt: excerpt(body) })),
      mindChanges: mindChanges.map(({ body, parts, ...m }) => ({
        ...m,
        excerpt: excerpt(partsText(body, parts)),
      })),
    },
  };
}

function subjectKey(debate: typeof Debate.$inferSelect) {
  return (
    debate.billId ??
    debate.framework ??
    `${debate.electionDate}:${debate.measureNumber}`
  );
}

export async function starterDebates() {
  await ensureFrameworkDebates();
  const argumentCount = sql<number>`(count(${DebatePost.id}) filter (where ${DebatePost.kind} = 'argument'))::int`;
  const postCount = count(DebatePost.id);
  const measureFirst = desc(sql`${Debate.kind} = 'measure'`);
  const rows = await db
    .select({ debate: Debate, argumentCount })
    .from(Debate)
    .leftJoin(
      DebatePost,
      and(
        eq(DebatePost.debateId, Debate.id),
        isNull(DebatePost.billionLens),
        readable(DebatePost),
      ),
    )
    .groupBy(Debate.id)
    // Opening any bill creates its debate with Billion's posts, so one
    // nobody has posted in is not a choice.
    .having(or(ne(Debate.kind, "bill"), gt(postCount, 0)))
    .orderBy(desc(argumentCount), measureFirst, asc(Debate.question));
  const subjects = new Set<string>();
  const top = rows
    .filter(({ debate }) => {
      const subject = subjectKey(debate);
      if (subjects.has(subject)) return false;
      subjects.add(subject);
      return true;
    })
    .slice(0, STARTER_DEBATES);
  return Promise.all(
    top.map(async ({ debate, argumentCount }) => ({
      id: debate.id,
      question: debate.question,
      framework: debate.framework,
      measure: await measureRef(debate),
      bill: await billRef(debate),
      argumentCount,
    })),
  );
}

const STARTER_DEBATES = 3;

/** Debates a writer can use as a step; framework debates always exist. */
export async function searchDebates(q: string) {
  await ensureFrameworkDebates();
  const pattern = `%${q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await db
    .select({ id: Debate.id, question: Debate.question, kind: Debate.kind })
    .from(Debate)
    .where(
      and(
        ilike(Debate.question, pattern),
        // Every bill has a debate, opened by Billion's posts, once someone
        // opens it; one nobody has posted in is not worth citing yet.
        sql`(${Debate.kind} <> 'bill' or exists (select 1 from ${DebatePost} where ${DebatePost.debateId} = ${Debate.id} and ${DebatePost.billionLens} is null and ${readable(DebatePost)}))`,
      ),
    )
    .orderBy(desc(sql`${Debate.kind} = 'framework'`), asc(Debate.question))
    .limit(20);
  const ids = rows.map((r) => r.id);
  const [counts, uses] = await Promise.all([
    argumentCounts(ids),
    ids.length
      ? db
          .select({
            debateId: DebateStep.linkedDebateId,
            n: sql<number>`count(distinct ${DebateStep.postId})::int`,
          })
          .from(DebateStep)
          .where(inArray(DebateStep.linkedDebateId, ids))
          .groupBy(DebateStep.linkedDebateId)
      : [],
  ]);
  const used = new Map(uses.map((u) => [u.debateId, u.n]));
  return rows.map((r) => ({
    id: r.id,
    question: r.question,
    argumentCount: counts.get(r.id) ?? 0,
    usedIn: used.get(r.id) ?? 0,
  }));
}

export async function debatePassages(debateId: string, q: string | undefined) {
  const [debate] = await db
    .select()
    .from(Debate)
    .where(eq(Debate.id, debateId));
  if (!debate) throw debateError("NOT_FOUND");
  if (!debate.measureNumber) return [];
  const loaded = await loadMeasureGraph(
    debate.electionDate,
    debate.measureNumber,
  );
  return loaded ? sourcePassages(loaded.graph, q) : [];
}
