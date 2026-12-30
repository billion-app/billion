import type {
  BillionLens,
  Framework,
  Side,
  TrillionGraph,
} from "@acme/validators";
import { and, asc, count, eq, gt, inArray, isNull, sql } from "@acme/db";
import { db } from "@acme/db/client";
import {
  Bill,
  ContentLens,
  ContentTranslation,
  Debate,
  DebateAiUsage,
  DebateBlock,
  DebateMindChange,
  DebatePosition,
  DebatePost,
  DebateProfile,
  DebateReview,
  DebateStep,
  DebateSuspension,
  user,
} from "@acme/db/schema";
import {
  BILLION_LENS,
  billionPostBody,
  DebateMascotSchema,
  FRAMEWORK_DEBATES,
  FRAMEWORKS,
  keepsOfficialWording,
  SIDES,
  splitOfficialTitle,
} from "@acme/validators";

import type { OfficialGuidePayload } from "../official-guide-cache";
import type { OfficialArgument } from "./official";
import type {
  BillRef,
  DebateSnapshot,
  MeasureRef,
  Person,
  Viewer,
} from "./views";
import { CURRENT_BILL_HEADLINE } from "../bill-headline";
import { getCachedTrillionGraph, getCaliforniaGuide } from "../civic";
import { applySegments } from "../content-translation";
import { gatedTrillionGraph } from "../trillion";
import { askProofLeft } from "./rules";

type Db = typeof db;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Serializes writers on one key until the transaction ends. */
export async function lock(tx: Tx, key: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${key}))`);
}

/** The post and everything it answers, up to its argument. */
const withAncestors = (postId: string) => sql`
  above as (
    select id, parent_id from debate_post where id = ${postId}
    union all
    select p.id, p.parent_id from debate_post p join above on p.id = above.parent_id
  )`;

/**
 * Makes writers under one argument take turns. A concession, a reply and a
 * removal each change what the others may do, so whoever holds the turn reads
 * the state again before writing.
 */
export async function lockThread(tx: Tx, postId: string) {
  const { rows } = await tx.execute<{ id: string }>(
    sql`with recursive ${withAncestors(postId)} select id from above where parent_id is null`,
  );
  if (rows[0]) await lock(tx, `debate-thread:${rows[0].id}`);
}

/** True when the post or one it answers was conceded. Read in the thread's turn. */
export async function isClosed(tx: Tx, postId: string): Promise<boolean> {
  const { rows } = await tx.execute(sql`
    with recursive ${withAncestors(postId)}
    select 1 from debate_post request join above on request.parent_id = above.id
    where request.resolution = 'conceded' limit 1`);
  return rows.length > 0;
}

/**
 * Taking down the reply that answered a request puts the request back on its
 * author, unless another reply of theirs still answers it. Under a post that
 * has since closed by a concession nobody can reply, so there it closes too.
 */
export async function reopenRequest(
  tx: Tx,
  answer: { id: string; parentId: string | null; authorId: string | null },
) {
  if (!answer.parentId || !answer.authorId) return;
  const closed = await isClosed(tx, answer.parentId);
  await tx.execute(sql`
    update debate_post request
    set resolution = ${closed ? "closed" : null},
        resolved_at = ${closed ? sql`now()` : null}
    from debate_post asked
    where request.id = ${answer.parentId}
      and request.resolution = 'answered'
      and asked.id = request.parent_id
      and asked.author_id = ${answer.authorId}
      and not exists (
        select 1 from debate_post other
        where other.parent_id = request.id
          and other.author_id = ${answer.authorId}
          and other.id <> ${answer.id}
          and other.removed_at is null
      )`);
}

/** Counts one model call against the writer's hourly cap for `purpose`; false once it is spent. */
export async function trySpendAiCall(
  userId: string,
  purpose: "suggest" | "clash" | "post_check",
  cap: number,
) {
  return db.transaction(async (tx) => {
    await lock(tx, `debate-${purpose}:${userId}`);
    const [used] = await tx
      .select({ n: count() })
      .from(DebateAiUsage)
      .where(
        and(
          eq(DebateAiUsage.userId, userId),
          eq(DebateAiUsage.purpose, purpose),
          gt(DebateAiUsage.createdAt, sql`now() - interval '1 hour'`),
        ),
      );
    if ((used?.n ?? 0) >= cap) return false;
    await tx.insert(DebateAiUsage).values({ userId, purpose });
    return true;
  });
}

/** The guide's sentence-case title, only when it keeps the official words. */
function readableTitle(entry: { title: string; displayTitle?: string }) {
  const plain = entry.displayTitle?.replaceAll("**", "");
  return plain &&
    keepsOfficialWording(plain, splitOfficialTitle(entry.title).subject)
    ? plain
    : null;
}

/** The measure's published graph and guide entry; null unless it passes the gate. */
export async function loadMeasureGraph(
  electionDate: string | null | undefined,
  number: string,
): Promise<{
  graph: TrillionGraph;
  measure: MeasureRef;
  entry: OfficialGuidePayload["measures"][number];
} | null> {
  const guide = await getCaliforniaGuide();
  if (!guide || (electionDate && electionDate !== guide.electionDate))
    return null;
  const entry = guide.measures.find((m) => m.number === number);
  const graph = gatedTrillionGraph(
    guide,
    number,
    await getCachedTrillionGraph(guide.electionDate, number),
    guide.relationshipSources ?? [],
  );
  return entry && graph
    ? {
        graph,
        entry,
        measure: {
          number,
          title: entry.title,
          displayTitle: readableTitle(entry),
          electionDate: guide.electionDate,
        },
      }
    : null;
}

export async function measureRef(
  debate: typeof Debate.$inferSelect,
): Promise<MeasureRef | null> {
  if (debate.kind !== "measure" || !debate.measureNumber) return null;
  const guide = await getCaliforniaGuide();
  const entry =
    guide?.electionDate === debate.electionDate
      ? guide.measures.find((m) => m.number === debate.measureNumber)
      : undefined;
  return {
    number: debate.measureNumber,
    title: entry?.title ?? `Proposition ${debate.measureNumber}`,
    displayTitle: entry ? readableTitle(entry) : null,
    electionDate: debate.electionDate ?? "",
  };
}

export const billRefColumns = {
  id: Bill.id,
  number: Bill.billNumber,
  title: sql<string>`coalesce(${CURRENT_BILL_HEADLINE}, ${Bill.title})`,
};

export async function billRef(
  debate: typeof Debate.$inferSelect,
): Promise<BillRef | null> {
  if (!debate.billId) return null;
  const [bill] = await db
    .select(billRefColumns)
    .from(Bill)
    .where(eq(Bill.id, debate.billId));
  return bill ?? null;
}

export async function loadPeople(ids: Iterable<string>) {
  const wanted = [...new Set(ids)];
  if (!wanted.length) return new Map<string, Person>();
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      checkPassedAt: DebateProfile.checkPassedAt,
      mascot: DebateProfile.mascot,
    })
    .from(user)
    .leftJoin(DebateProfile, eq(DebateProfile.userId, user.id))
    .where(inArray(user.id, wanted));
  return new Map(
    rows.map((r) => [
      r.id,
      { ...r, mascot: DebateMascotSchema.safeParse(r.mascot).data ?? null },
    ]),
  );
}

/** The viewer's own positions on posts in one debate; nobody else's are read. */
async function loadPositions(userId: string | null, postIds: string[]) {
  if (!userId || !postIds.length) return new Map<string, boolean>();
  const rows = await db
    .select({ postId: DebatePosition.postId, holds: DebatePosition.holds })
    .from(DebatePosition)
    .where(
      and(
        eq(DebatePosition.userId, userId),
        inArray(DebatePosition.postId, postIds),
      ),
    );
  return new Map(rows.map((r) => [r.postId, r.holds]));
}

/** People's and official arguments per debate, for debates shown as steps or search results. Billion's posts are not counted. */
export async function argumentCounts(debateIds: string[]) {
  if (!debateIds.length) return new Map<string, number>();
  const rows = await db
    .select({ debateId: DebatePost.debateId, n: count() })
    .from(DebatePost)
    .where(
      and(
        inArray(DebatePost.debateId, debateIds),
        eq(DebatePost.kind, "argument"),
        isNull(DebatePost.billionLens),
        isNull(DebatePost.removedAt),
        isNull(DebatePost.heldAt),
      ),
    )
    .groupBy(DebatePost.debateId);
  return new Map(rows.map((r) => [r.debateId, r.n]));
}

export async function loadSnapshot(
  debateId: string,
  viewerId: string | null,
): Promise<DebateSnapshot | null> {
  const [debate] = await db
    .select()
    .from(Debate)
    .where(eq(Debate.id, debateId));
  if (!debate) return null;
  const stored = await db
    .select()
    .from(DebatePost)
    .where(eq(DebatePost.debateId, debateId))
    .orderBy(asc(DebatePost.createdAt), asc(DebatePost.id));
  const billionWordings =
    debate.billId && stored.some((p) => p.billionLens)
      ? await billionPostWordings(debate.billId)
      : undefined;
  const posts = stored.map((p) =>
    p.billionLens
      ? { ...p, body: billionWordings?.[p.billionLens][0] ?? "" }
      : p,
  );
  const postIds = posts.map((p) => p.id);
  const any = postIds.length > 0;
  const [steps, mindChanges, reviews, measure, bill] = await Promise.all([
    any
      ? db.select().from(DebateStep).where(inArray(DebateStep.postId, postIds))
      : [],
    any
      ? db
          .select()
          .from(DebateMindChange)
          .where(inArray(DebateMindChange.postId, postIds))
      : [],
    any
      ? db
          .select()
          .from(DebateReview)
          .where(inArray(DebateReview.postId, postIds))
      : [],
    measureRef(debate),
    billRef(debate),
  ]);
  const linkedIds = [
    ...new Set(
      steps.flatMap((s) => (s.linkedDebateId ? [s.linkedDebateId] : [])),
    ),
  ];
  const [people, linkedRows, counts, positions] = await Promise.all([
    loadPeople([
      ...posts.flatMap((p) => (p.authorId ? [p.authorId] : [])),
      ...mindChanges.map((m) => m.userId),
    ]),
    linkedIds.length
      ? db
          .select({ id: Debate.id, question: Debate.question })
          .from(Debate)
          .where(inArray(Debate.id, linkedIds))
      : [],
    argumentCounts(linkedIds),
    loadPositions(viewerId, postIds),
  ]);
  return {
    debate,
    measure,
    bill,
    posts,
    steps,
    people,
    mindChanges,
    reviews,
    positions,
    billionWordings,
    linked: new Map(
      linkedRows.map((d) => [
        d.id,
        { ...d, argumentCount: counts.get(d.id) ?? 0 },
      ]),
    ),
  };
}

export async function debateIdOfPost(postId: string) {
  const [row] = await db
    .select({ debateId: DebatePost.debateId })
    .from(DebatePost)
    .where(eq(DebatePost.id, postId));
  return row?.debateId ?? null;
}

export async function checkPassedAt(userId: string): Promise<Date | null> {
  const [row] = await db
    .select({ at: DebateProfile.checkPassedAt })
    .from(DebateProfile)
    .where(eq(DebateProfile.userId, userId));
  return row?.at ?? null;
}

/** Asks for proof posted in the last day, the window the cap counts. */
export async function recentAsks(userId: string, q: Db | Tx = db) {
  const [row] = await q
    .select({ n: count() })
    .from(DebatePost)
    .where(
      and(
        eq(DebatePost.authorId, userId),
        eq(DebatePost.kind, "ask_proof"),
        gt(DebatePost.createdAt, sql`now() - interval '24 hours'`),
      ),
    );
  return row?.n ?? 0;
}

/** The people `userId` blocked; their posts are hidden from `userId` only. */
export async function blockedBy(userId: string): Promise<Set<string>> {
  const rows = await db
    .select({ id: DebateBlock.blockedId })
    .from(DebateBlock)
    .where(eq(DebateBlock.blockerId, userId));
  return new Set(rows.map((r) => r.id));
}

export async function isSuspended(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ userId: DebateSuspension.userId })
    .from(DebateSuspension)
    .where(eq(DebateSuspension.userId, userId));
  return !!row;
}

export async function loadViewer(userId: string | null): Promise<Viewer> {
  if (!userId)
    return {
      userId: null,
      checkPassed: false,
      askProofLeft: null,
      blocked: new Set(),
      suspended: false,
    };
  const [passedAt, asks, blocked, suspended] = await Promise.all([
    checkPassedAt(userId),
    recentAsks(userId),
    blockedBy(userId),
    isSuspended(userId),
  ]);
  return {
    userId,
    checkPassed: passedAt !== null,
    askProofLeft: askProofLeft(passedAt !== null, asks),
    blocked,
    suspended,
  };
}

/** The debate on one disputed question, created on first open. */
export async function ensureMeasureDebate(
  anchor: {
    electionDate: string;
    measureNumber: string;
    cruxId: string;
    question: string;
  },
  officials: readonly OfficialArgument[],
): Promise<string> {
  await db
    .insert(Debate)
    .values({ kind: "measure", ...anchor })
    .onConflictDoNothing({
      target: [Debate.electionDate, Debate.measureNumber, Debate.cruxId],
    });
  const [debate] = await db
    .select({ id: Debate.id })
    .from(Debate)
    .where(
      and(
        eq(Debate.electionDate, anchor.electionDate),
        eq(Debate.measureNumber, anchor.measureNumber),
        eq(Debate.cruxId, anchor.cruxId),
      ),
    );
  if (!debate) throw new Error("debate vanished after insert");
  await seedOfficials(debate.id, officials);
  return debate.id;
}

/**
 * Posts a measure debate's official arguments. It runs on every open, so a
 * regenerated graph adds its new ballot arguments, a debate opened before the
 * guide's cases were posts gains them, and a repeat or a race adds nothing.
 */
export async function seedOfficials(
  debateId: string,
  officials: readonly OfficialArgument[],
): Promise<void> {
  if (!officials.length) return;
  // Spaced a millisecond apart so they read in the graph's order.
  const base = Date.now();
  await db.transaction(async (tx) => {
    const created = await tx
      .insert(DebatePost)
      .values(
        officials.map((o, i) => ({
          debateId,
          kind: "argument" as const,
          official: o.official,
          officialNodeId: o.nodeId,
          body: o.body,
          side: o.side,
          createdAt: new Date(base + i),
        })),
      )
      .onConflictDoNothing({
        target: [DebatePost.debateId, DebatePost.officialNodeId],
      })
      .returning({ id: DebatePost.id, nodeId: DebatePost.officialNodeId });
    // Steps that come with an argument go in with it; the rest are split
    // when a reader first asks to see them.
    const stepsOf = new Map(officials.map((o) => [o.nodeId, o.steps ?? []]));
    const steps = created.flatMap((post) =>
      (post.nodeId ? (stepsOf.get(post.nodeId) ?? []) : []).map(
        (text, position) => ({
          postId: post.id,
          position,
          text,
          wordedBy: "billion" as const,
        }),
      ),
    );
    if (steps.length) await tx.insert(DebateStep).values(steps);
  });
}

type LensData = (typeof ContentLens.$inferSelect)["lensData"];

/** The bill's both-sides summary, which Billion's posts are read from. */
async function billLens(billId: string): Promise<LensData | null> {
  const [row] = await db
    .select({ lensData: ContentLens.lensData })
    .from(ContentLens)
    .where(
      and(
        eq(ContentLens.contentType, "bill"),
        eq(ContentLens.contentId, billId),
      ),
    );
  return row?.lensData ?? null;
}

function lensPoints(lens: LensData | null, side: BillionLens) {
  // Stored JSON from older generators may lack a side or hold bare strings.
  const half: { points?: unknown } | undefined = lens?.[side];
  const points = half?.points;
  return Array.isArray(points)
    ? points.flatMap((p: unknown) =>
        typeof p === "string"
          ? [{ text: p }]
          : typeof p === "object" &&
              p &&
              "text" in p &&
              typeof p.text === "string"
            ? [{ text: p.text }]
            : [],
      )
    : [];
}

/**
 * Every wording of Billion's posts that a reader may have read and quoted,
 * per side: the English summary first, then each stored translation of it.
 */
async function billionPostWordings(
  billId: string,
): Promise<Record<BillionLens, string[]>> {
  const [lens, translations] = await Promise.all([
    billLens(billId),
    db
      .select({ payload: ContentTranslation.payload })
      .from(ContentTranslation)
      .where(
        and(
          eq(ContentTranslation.contentType, "bill"),
          eq(ContentTranslation.contentId, billId),
        ),
      ),
  ]);
  const lenses = lens
    ? [
        lens,
        ...translations.map(({ payload }) =>
          applySegments(lens, stringRecord(payload), "lensData"),
        ),
      ]
    : [];
  const wordings = (side: BillionLens) =>
    lenses.map((l) => billionPostBody(lensPoints(l, side))).filter(Boolean);
  return { left: wordings("left"), right: wordings("right") };
}

const stringRecord = (value: unknown): Record<string, string> =>
  typeof value === "object" && value !== null
    ? Object.fromEntries(
        Object.entries(value).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      )
    : {};

/**
 * Billion's post for each side the bill's lens argues, written once per
 * debate. Its words are never copied: they are read from the lens, so a
 * regenerated lens changes the post and its replies stay under it.
 */
async function ensureBillionPosts(debateId: string, billId: string) {
  const lens = await billLens(billId);
  const sides = SIDES.filter(
    (side: Side) =>
      billionPostBody(lensPoints(lens, BILLION_LENS[side])) !== "",
  );
  if (!sides.length) return;
  await db
    .insert(DebatePost)
    .values(
      sides.map((side) => ({
        debateId,
        kind: "argument" as const,
        billionLens: BILLION_LENS[side],
        side,
        body: "",
      })),
    )
    .onConflictDoNothing({
      target: [DebatePost.debateId, DebatePost.billionLens],
    });
}

/**
 * The debate on whether a bill is a good idea, created on first open. It
 * opens with Billion's post for each side the bill's lens argues, and no
 * reader's argument. Null when the bill does not exist.
 */
export async function ensureBillDebate(billId: string): Promise<string | null> {
  const [bill] = await db
    .select({ number: Bill.billNumber })
    .from(Bill)
    .where(eq(Bill.id, billId));
  if (!bill) return null;
  await db
    .insert(Debate)
    .values({
      kind: "bill",
      billId,
      question: `Is ${bill.number} a good idea?`,
    })
    .onConflictDoNothing({ target: Debate.billId });
  const [debate] = await db
    .select({ id: Debate.id })
    .from(Debate)
    .where(eq(Debate.billId, billId));
  if (!debate) return null;
  await ensureBillionPosts(debate.id, billId);
  return debate.id;
}

/** Every framework's own debate, created on first need. */
export async function ensureFrameworkDebates(): Promise<
  Map<Framework, string>
> {
  await db
    .insert(Debate)
    .values(
      FRAMEWORKS.map((framework) => ({
        kind: "framework" as const,
        framework,
        question: FRAMEWORK_DEBATES[framework].question,
      })),
    )
    .onConflictDoNothing({ target: Debate.framework });
  const rows = await db
    .select({ id: Debate.id, framework: Debate.framework })
    .from(Debate)
    .where(eq(Debate.kind, "framework"));
  return new Map(
    rows.flatMap((r) => (r.framework ? [[r.framework, r.id] as const] : [])),
  );
}
