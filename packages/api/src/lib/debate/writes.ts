import type { z } from "zod/v4";

import type {
  ArgumentInput,
  changeMindInputSchema,
  MindPart,
  PostKind,
  QuotedWords,
  RespondInput,
  reviewInputSchema,
} from "@acme/validators";
import { and, count, eq, gt, inArray, isNull, ne, sql } from "@acme/db";
import { db } from "@acme/db/client";
import {
  Debate,
  DebateMindChange,
  DebatePosition,
  DebatePost,
  DebateReport,
  DebateReview,
  DebateStep,
} from "@acme/db/schema";
import {
  CONCEDABLE_KINDS,
  isCheckedKind,
  mindSentences,
  OBLIGATING_KINDS,
  quoteMatches,
} from "@acme/validators";

import type { AdvisoryModel, CheckDraft } from "./ai";
import type { DraftGate, DraftKey } from "./draft-check";
import type { EvidenceDeps } from "./evidence";
import type { WriteKind } from "./rules";
import type { DebateViews, Viewer } from "./views";
import { contentProblem } from "./content-check";
import {
  draftHash,
  flagsForPost,
  recordVerdict,
  sealVerdict,
  storedVerdict,
} from "./draft-check";
import { resolveSourceQuote } from "./evidence";
import { findClash } from "./positions";
import { viewsOfDebate, viewsOfPost } from "./reads";
import {
  askProofLeft,
  debateError,
  HOLD_AFTER_REPORTS,
  overLimit,
  responseProblem,
} from "./rules";
import {
  isClosed,
  lock,
  lockThread,
  recentAsks,
  reopenRequest,
  trySpendAiCall,
} from "./store";

type Writer = Viewer & { userId: string };

/** A suspended account reads but can't add anything others see or count. */
function mayParticipate(writer: Writer) {
  if (writer.suspended) throw debateError("SUSPENDED");
}
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The writer's own posts of one kind from the last day. */
async function recentPosts(
  userId: string,
  kind: Exclude<WriteKind, "report">,
  q: typeof db | Tx = db,
) {
  const rows = await q
    .select({
      body: DebatePost.body,
      debateId: DebatePost.debateId,
      parentId: DebatePost.parentId,
      createdAt: DebatePost.createdAt,
    })
    .from(DebatePost)
    .where(
      and(
        eq(DebatePost.authorId, userId),
        kind === "argument"
          ? eq(DebatePost.kind, "argument")
          : ne(DebatePost.kind, "argument"),
        gt(DebatePost.createdAt, sql`now() - interval '1 day'`),
      ),
    );
  const hourAgo = Date.now() - 60 * 60 * 1000;
  return {
    rows,
    used: {
      hour: rows.filter((r) => r.createdAt.getTime() > hourAgo).length,
      day: rows.length,
    },
  };
}

/**
 * Runs the automated check and the write cap before anything slow happens,
 * so a refused post costs no source fetch. The cap is checked again under a
 * lock inside the insert, where two posts at once can't both slip past it.
 */
async function precheck(
  writer: Writer,
  kind: Exclude<WriteKind, "report">,
  texts: string[],
  /** Where it goes: the debate for an argument, the target for a response. */
  scope: { debateId: string } | { parentId: string },
) {
  const recent = await recentPosts(writer.userId, kind);
  if (overLimit(kind, recent.used)) throw debateError("POST_LIMIT");
  // The same words twice in one place is a flood; "Source?" asked of two
  // different posts is not.
  const here = recent.rows.filter((r) =>
    "debateId" in scope
      ? r.debateId === scope.debateId
      : r.parentId === scope.parentId,
  );
  const problem = contentProblem(
    texts,
    here.map((r) => r.body),
  );
  if (problem) throw debateError(problem);
}

async function holdWriteSlot(
  tx: Tx,
  writer: Writer,
  kind: Exclude<WriteKind, "report">,
) {
  await lock(tx, `debate-write:${writer.userId}`);
  const { used } = await recentPosts(writer.userId, kind, tx);
  if (overLimit(kind, used)) throw debateError("POST_LIMIT");
}

/** What a post reaches beyond the database: source pages and Billion's draft check. */
export interface WriteDeps {
  evidence?: EvidenceDeps;
  gate?: DraftGate;
}

async function findDebate(id: string) {
  const [debate] = await db.select().from(Debate).where(eq(Debate.id, id));
  if (!debate) throw debateError("NOT_FOUND");
  return debate;
}

export async function postArgument(
  input: ArgumentInput,
  writer: Writer,
  { evidence, gate }: WriteDeps = {},
) {
  mayParticipate(writer);
  if (!writer.checkPassed) throw debateError("CHECK_REQUIRED");
  const debate = await findDebate(input.debateId);
  const texts = [
    input.body,
    ...input.steps.map((s) => (s.type === "text" ? s.text : s.reason)),
    ...(input.flagAnswers ?? []).map((a) => a.reason),
  ];
  await precheck(writer, "argument", texts, { debateId: debate.id });
  const linkedIds = input.steps.flatMap((s) =>
    s.type === "debate" ? [s.debateId] : [],
  );
  const linked = linkedIds.length
    ? await db
        .select({ id: Debate.id, question: Debate.question })
        .from(Debate)
        .where(inArray(Debate.id, linkedIds))
    : [];
  const questions = new Map(linked.map((d) => [d.id, d.question]));
  if (linkedIds.some((id) => id === debate.id || !questions.has(id)))
    throw debateError("NOT_FOUND");
  const argumentSteps = input.steps.map((s) =>
    s.type === "text" ? s.text : s.reason,
  );
  const flags = gate
    ? await flagsForPost(
        {
          debateId: debate.id,
          verb: "argument",
          body: input.body,
          argumentSteps,
        },
        writer,
        input.flagAnswers ?? [],
        gate,
        () => ({
          question: debate.question,
          verb: "argument",
          body: input.body,
          steps: [],
          argumentSteps,
        }),
        input.verdict,
      )
    : [];
  const source = input.source
    ? await resolveSourceQuote(input.source, debate, writer, evidence)
    : null;

  const id = await db.transaction(async (tx) => {
    await holdWriteSlot(tx, writer, "argument");
    const [post] = await tx
      .insert(DebatePost)
      .values({
        debateId: debate.id,
        kind: "argument",
        authorId: writer.userId,
        body: input.body,
        side: input.side,
        source,
        framework: input.framework ?? null,
        flags,
      })
      .returning({ id: DebatePost.id });
    if (!post) throw new Error("insert returned nothing");
    if (input.steps.length)
      await tx.insert(DebateStep).values(
        input.steps.map((step, position) =>
          step.type === "text"
            ? {
                postId: post.id,
                position,
                text: step.text,
                wordedBy: "author" as const,
              }
            : {
                postId: post.id,
                position,
                text: questions.get(step.debateId) ?? "",
                linkedDebateId: step.debateId,
                reason: step.reason,
                wordedBy: "author" as const,
              },
        ),
      );
    return post.id;
  });
  const views = await viewsOfDebate(debate.id, writer);
  const post = views.post(id);
  if (!post) throw debateError("NOT_FOUND");
  return views.card(post);
}

export async function respond(
  input: RespondInput,
  writer: Writer,
  { evidence, gate }: WriteDeps = {},
) {
  mayParticipate(writer);
  const { views, post: target } = await viewsOfPost(input.targetPostId, writer);
  const parent = target.parentId ? views.post(target.parentId) : undefined;
  const step = input.targetStepId ? views.step(input.targetStepId) : undefined;
  if (input.targetStepId && step?.postId !== target.id)
    throw debateError("STEP_MISMATCH");
  const problem = responseProblem({
    verb: input.verb,
    responderId: writer.userId,
    checkPassed: writer.checkPassed,
    // Checked here so a refused ask fetches nothing, and again under a lock
    // when the ask is written.
    recentAsks:
      input.verb === "ask_proof" && !writer.checkPassed
        ? await recentAsks(writer.userId)
        : 0,
    target: {
      kind: target.kind,
      authorId: target.authorId,
      removed: gone(target),
      closed: views.closed(target),
      parentAuthorId: parent?.authorId ?? null,
    },
  });
  if (problem) throw debateError(problem);
  const quotable = step ? [step.text] : views.wordings(target);
  if (!quotable.some((text) => quoteMatches(text, input.quote)))
    throw debateError("QUOTE_MISMATCH");
  await precheck(
    writer,
    "response",
    [input.body, ...(input.flagAnswers ?? []).map((a) => a.reason)],
    { parentId: target.id },
  );
  const flags =
    gate && isCheckedKind(input.verb)
      ? await flagsForPost(
          {
            debateId: target.debateId,
            verb: input.verb,
            targetPostId: target.id,
            targetStepId: step?.id,
            quote: input.quote.text,
            body: input.body,
          },
          writer,
          input.flagAnswers ?? [],
          gate,
          () =>
            draftForCheck(views, {
              verb: input.verb,
              body: input.body,
              targetPostId: target.id,
              targetStepId: step?.id,
              quote: input.quote.text,
            }),
          input.verdict,
        )
      : [];
  const source = input.source
    ? await resolveSourceQuote(input.source, views.debateRow, writer, evidence)
    : null;
  // Replying to a request made of your own post answers it.
  const answers =
    OBLIGATING_KINDS.has(target.kind) && parent?.authorId === writer.userId;

  const id = await db.transaction(async (tx) => {
    await holdWriteSlot(tx, writer, "response");
    if (input.verb === "ask_proof" && !writer.checkPassed) {
      await lock(tx, `debate-ask:${writer.userId}`);
      if (askProofLeft(false, await recentAsks(writer.userId, tx)) === 0)
        throw debateError("ASK_PROOF_CAP");
    }
    // The checks above took time, and the post may have been conceded or
    // taken down since. A reply let in now could never be answered.
    await lockThread(tx, target.id);
    const [now] = await tx
      .select({ removedAt: DebatePost.removedAt, heldAt: DebatePost.heldAt })
      .from(DebatePost)
      .where(eq(DebatePost.id, target.id));
    if (!now || gone({ ...target, ...now }))
      throw debateError("TARGET_REMOVED");
    if (await isClosed(tx, target.id)) throw debateError("CONCEDED");
    const [post] = await tx
      .insert(DebatePost)
      .values({
        debateId: target.debateId,
        kind: input.verb,
        authorId: writer.userId,
        parentId: target.id,
        stepId: step?.id ?? null,
        quote: input.quote,
        body: input.body,
        source,
        framework: input.framework ?? null,
        flags,
      })
      .returning({ id: DebatePost.id });
    if (!post) throw new Error("insert returned nothing");
    if (answers)
      await tx
        .update(DebatePost)
        .set({ resolution: "answered", resolvedAt: new Date() })
        .where(
          and(eq(DebatePost.id, target.id), isNull(DebatePost.resolution)),
        );
    return post.id;
  });
  const after = await viewsOfPost(id, writer);
  return after.views.reply(after.post, after.views.rootOf(id));
}

/**
 * Concede to a challenge or condition. The choice is final: the author's post
 * and every reply under it close, and any other request on that post closes
 * with it. Karma treats it as a mind change on both sides, read from the rows
 * (`conceded` plus `concededChecked`) rather than stored as a second fact.
 */
export async function concede(input: { requestId: string }, writer: Writer) {
  mayParticipate(writer);
  const { views, post: request } = await viewsOfPost(input.requestId, writer);
  if (gone(request)) throw debateError("TARGET_REMOVED");
  if (!CONCEDABLE_KINDS.has(request.kind)) throw debateError("NOT_A_REQUEST");
  const target = request.parentId ? views.post(request.parentId) : undefined;
  if (!target || gone(target)) throw debateError("TARGET_REMOVED");
  if (target.authorId !== writer.userId) throw debateError("NOT_YOURS");
  if (request.resolution !== null) throw debateError("WRONG_ANSWER");
  if (views.closed(target)) throw debateError("CONCEDED");

  await db.transaction(async (tx) => {
    await lockThread(tx, target.id);
    if (await isClosed(tx, target.id)) throw debateError("CONCEDED");
    const [updated] = await tx
      .update(DebatePost)
      .set({
        resolution: "conceded",
        concededChecked: writer.checkPassed,
        resolvedAt: new Date(),
      })
      .where(
        and(
          eq(DebatePost.id, request.id),
          isNull(DebatePost.resolution),
          isNull(DebatePost.removedAt),
        ),
      )
      .returning({ id: DebatePost.id });
    if (!updated) throw debateError("WRONG_ANSWER");
    // Everything under the post closes to replies, so no open request there
    // is left sitting in someone's Your turn.
    await tx.execute(sql`
      with recursive under as (
        select id from debate_post where parent_id = ${target.id}
        union all
        select p.id from debate_post p join under on p.parent_id = under.id
      )
      update debate_post set resolution = 'closed', resolved_at = now()
      where id in (select id from under)
        and kind in ${[...OBLIGATING_KINDS]}
        and resolution is null
        and removed_at is null`);
  });
  const after = await viewsOfPost(request.id, writer);
  return after.views.reply(after.post, after.views.rootOf(request.id));
}

/**
 * Reads as removed: taken down, held until a moderator looks, or Billion's
 * post whose side the bill's summary no longer argues.
 */
const gone = (post: {
  removedAt: Date | null;
  heldAt: Date | null;
  billionLens: string | null;
  body: string;
}) =>
  post.removedAt !== null ||
  post.heldAt !== null ||
  (post.billionLens !== null && post.body === "");

function partsExist(
  parts: readonly MindPart[],
  post: { body: string; source: unknown; billionLens: string | null },
) {
  const sentences = mindSentences(post.body, !!post.billionLens).length;
  return parts.every((p) =>
    p.type === "source" ? post.source !== null : p.index < sentences,
  );
}

export async function changeMind(
  input: z.infer<typeof changeMindInputSchema>,
  writer: Writer,
) {
  mayParticipate(writer);
  const { post } = await viewsOfPost(input.postId, writer);
  if (gone(post)) throw debateError("TARGET_REMOVED");
  if (post.authorId === writer.userId) throw debateError("OWN_POST");
  if (!partsExist(input.parts, post)) throw debateError("PART_MISSING");
  const values = {
    parts: input.parts,
    note: input.note?.length ? input.note : null,
    changerChecked: writer.checkPassed,
  };
  await db
    .insert(DebateMindChange)
    .values({ userId: writer.userId, postId: post.id, ...values })
    .onConflictDoUpdate({
      target: [DebateMindChange.userId, DebateMindChange.postId],
      set: values,
    });
  const after = await viewsOfPost(post.id, writer);
  return after.views.postView(after.post);
}

export async function review(
  input: z.infer<typeof reviewInputSchema>,
  writer: Writer,
) {
  mayParticipate(writer);
  if (!writer.checkPassed) throw debateError("CHECK_REQUIRED");
  const { post } = await viewsOfPost(input.postId, writer);
  if (gone(post)) throw debateError("TARGET_REMOVED");
  if (post.authorId === writer.userId) throw debateError("OWN_POST");
  const now = new Date();
  const [challenged] = await db
    .select({ n: count() })
    .from(DebatePost)
    .where(
      and(
        eq(DebatePost.parentId, post.id),
        eq(DebatePost.authorId, writer.userId),
        eq(DebatePost.kind, "challenge"),
        isNull(DebatePost.removedAt),
      ),
    );
  const values = {
    checks: input.checks,
    wasChallenger: (challenged?.n ?? 0) > 0,
    createdAt: now,
  };
  await db
    .insert(DebateReview)
    .values({ reviewerId: writer.userId, postId: post.id, ...values })
    .onConflictDoUpdate({
      target: [DebateReview.reviewerId, DebateReview.postId],
      set: values,
    });
  const after = await viewsOfPost(post.id, writer);
  return after.views.postView(after.post);
}

export async function report(
  input: {
    postId: string;
    reason: "abuse" | "private_info" | "spam" | "other";
    note?: string;
  },
  writer: Writer,
) {
  mayParticipate(writer);
  const { post } = await viewsOfPost(input.postId, writer);
  // Billion's summary is not a person's words to report: readers challenge
  // or flag it instead, and a wrong summary is fixed by regenerating it.
  if (post.billionLens) throw debateError("NOT_REPORTABLE");
  await db.transaction(async (tx) => {
    await lock(tx, `debate-report:${writer.userId}`);
    const [hour, day] = await Promise.all(
      (["1 hour", "1 day"] as const).map(async (span) => {
        const [row] = await tx
          .select({ n: count() })
          .from(DebateReport)
          .where(
            and(
              eq(DebateReport.reporterId, writer.userId),
              gt(DebateReport.createdAt, sql`now() - ${span}::interval`),
            ),
          );
        return row?.n ?? 0;
      }),
    );
    if (overLimit("report", { hour: hour ?? 0, day: day ?? 0 }))
      throw debateError("REPORT_LIMIT");
    await tx
      .insert(DebateReport)
      .values({ reporterId: writer.userId, ...input })
      .onConflictDoNothing();
    // Official arguments are the published guide's words; reports on them
    // still reach a moderator but never hide them.
    if (post.official || post.heldAt || post.removedAt) return;
    await lock(tx, `debate-hold:${post.id}`);
    const [open] = await tx
      .select({ n: count() })
      .from(DebateReport)
      .where(
        and(eq(DebateReport.postId, post.id), isNull(DebateReport.resolvedAt)),
      );
    if ((open?.n ?? 0) >= HOLD_AFTER_REPORTS)
      await tx
        .update(DebatePost)
        .set({ heldAt: new Date() })
        .where(and(eq(DebatePost.id, post.id), isNull(DebatePost.heldAt)));
  });
  return { reported: true as const };
}

export async function remove(postId: string, writer: Writer) {
  const { post } = await viewsOfPost(postId, writer);
  if (post.authorId !== writer.userId) throw debateError("NOT_YOURS");
  await db.transaction(async (tx) => {
    await lockThread(tx, post.id);
    const [taken] = await tx
      .update(DebatePost)
      .set({ removedAt: new Date(), removedBy: "author" })
      .where(and(eq(DebatePost.id, postId), isNull(DebatePost.removedAt)))
      .returning({ id: DebatePost.id });
    if (taken) await reopenRequest(tx, post);
  });
  return { removed: true as const };
}

/**
 * Records, changes or (with null) clears the writer's private agree or
 * disagree. An agree is checked against everything else the writer holds in
 * the debate; a clash comes back for a private prompt shown to nobody else.
 */
export async function position(
  input: { postId: string; holds: boolean | null },
  writer: Writer,
  advisory: AdvisoryModel | null = null,
) {
  const { post } = await viewsOfPost(input.postId, writer);
  if (gone(post)) throw debateError("TARGET_REMOVED");
  if (post.authorId === writer.userId) throw debateError("OWN_POST");
  if (input.holds === null)
    await db
      .delete(DebatePosition)
      .where(
        and(
          eq(DebatePosition.postId, post.id),
          eq(DebatePosition.userId, writer.userId),
        ),
      );
  else
    await db
      .insert(DebatePosition)
      .values({ postId: post.id, userId: writer.userId, holds: input.holds })
      .onConflictDoUpdate({
        target: [DebatePosition.postId, DebatePosition.userId],
        set: { holds: input.holds, updatedAt: new Date() },
      });
  return {
    clash: input.holds
      ? await clashWith(post.id, post.debateId, writer, advisory)
      : null,
  };
}

export async function clashAfterPost(
  postId: string,
  writer: Writer,
  advisory: AdvisoryModel | null,
) {
  const { post } = await viewsOfPost(postId, writer);
  if (post.authorId !== writer.userId) throw debateError("NOT_YOURS");
  return { clash: await clashWith(post.id, post.debateId, writer, advisory) };
}

/** Contradiction checks per person per hour; past it, no prompt appears. */
export const CLASH_HOURLY_CAP = 60;

async function clashWith(
  postId: string,
  debateId: string,
  writer: Writer,
  advisory: AdvisoryModel | null,
) {
  if (!advisory) return null;
  const views = await viewsOfDebate(debateId, writer);
  const held = views.held();
  if (held.length < 2 || !held.some((h) => h.postId === postId)) return null;
  if (!(await trySpendAiCall(writer.userId, "clash", CLASH_HOURLY_CAP)))
    return null;
  try {
    return await findClash(postId, held, views.summary.question, advisory);
  } catch (error) {
    console.warn("[debate] contradiction check failed", error);
    return null;
  }
}

function draftForCheck(
  views: DebateViews,
  draft: Omit<DraftKey, "debateId">,
): CheckDraft {
  const target = draft.targetPostId
    ? views.post(draft.targetPostId)
    : undefined;
  const steps = target ? views.steps(target) : [];
  const stepIndex = steps.findIndex((s) => s.id === draft.targetStepId);
  return {
    question: views.summary.question,
    verb: draft.verb,
    body: draft.body,
    quote: draft.quote,
    targetText: stepIndex >= 0 ? steps[stepIndex]?.text : target?.body,
    steps: steps.map((s) => s.text),
    ...(stepIndex >= 0 ? { stepNumber: stepIndex + 1 } : {}),
    ...(target ? { targetAuthor: views.nameOf(target) } : {}),
    ...(draft.argumentSteps?.length
      ? { argumentSteps: draft.argumentSteps }
      : {}),
  };
}

/** Suggestions per person per hour; past it, the composer just gets none. */
export const SUGGEST_HOURLY_CAP = 60;

/** A draft checked before is answered from its stored verdict and spends nothing from the hourly cap. */
export async function suggest(
  input: {
    debateId: string;
    targetPostId?: string;
    targetStepId?: string;
    verb: PostKind;
    body: string;
    quote?: QuotedWords;
    /** The exact words of the source the draft quotes, when it has one. */
    sourceText?: string;
    /** A new argument's own steps, as text. */
    argumentSteps?: string[];
  },
  writer: Writer,
  advisory: AdvisoryModel | null,
) {
  mayParticipate(writer);
  const none = {
    problems: [],
    moveToStepId: null,
    sourceFit: null,
    seal: null,
  };
  if (!advisory) return none;
  const views = await viewsOfDebate(input.debateId, writer);
  const target = input.targetPostId
    ? views.post(input.targetPostId)
    : undefined;
  if (input.targetPostId && !target) throw debateError("NOT_FOUND");
  const key: DraftKey = {
    debateId: input.debateId,
    verb: input.verb,
    targetPostId: target?.id,
    targetStepId: input.targetStepId,
    quote: input.quote?.text,
    body: input.body,
    argumentSteps: input.argumentSteps,
  };
  const checked = isCheckedKind(input.verb);
  const hash = draftHash(key);
  const stored = checked ? await storedVerdict(writer.userId, hash) : null;
  const needsCheck = checked && !stored;
  const allowed =
    (needsCheck || !!input.sourceText) &&
    (await trySpendAiCall(writer.userId, "suggest", SUGGEST_HOURLY_CAP));
  const [form, fit] = await Promise.allSettled([
    needsCheck && allowed
      ? advisory.check(draftForCheck(views, key))
      : Promise.resolve(stored),
    input.sourceText && allowed
      ? advisory.sourceFit({
          question: views.summary.question,
          verb: input.verb,
          body: input.body,
          source: input.sourceText,
        })
      : Promise.resolve(null),
  ]);
  for (const result of [form, fit])
    if (result.status === "rejected")
      console.warn("[debate] suggestion failed", result.reason);
  const verdict = form.status === "fulfilled" ? form.value : null;
  // The seal lets the post trust this verdict even if storing it fails.
  if (verdict && needsCheck)
    await recordVerdict(writer.userId, hash, verdict).catch((error: unknown) =>
      console.warn("[debate] verdict not stored", error),
    );
  const steps = target ? views.steps(target) : [];
  const move = verdict?.moveToStep
    ? steps[verdict.moveToStep - 1]?.id
    : undefined;
  return {
    problems: verdict?.problems ?? [],
    moveToStepId: move ?? null,
    sourceFit: fit.status === "fulfilled" ? fit.value : null,
    /** Null when nothing was checked, so an unchecked draft is never sealed clean. */
    seal: verdict ? sealVerdict(writer.userId, hash, verdict.problems) : null,
  };
}
