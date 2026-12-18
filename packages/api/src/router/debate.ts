/**
 * Debate maps: reading one bill's map, writing claims into it, and keeping a
 * reader's private positions. Every response drops user ids and email
 * addresses; readers are known to each other only by their chosen name.
 */
import type { TRPCRouterRecord } from "@trpc/server";
import { TRPCError } from "@trpc/server";
import { z } from "zod/v4";

import type { DebateError } from "@acme/validators";
import {
  and,
  count,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from "@acme/db";
import { db } from "@acme/db/client";
import {
  Bill,
  BlockedContent,
  ContentBrief,
  DebateBillAnswer,
  DebateBlock,
  DebateClaim,
  DebateExplanation,
  DebateLink,
  DebatePollVote,
  DebatePosition,
  DebateProfile,
  DebateProofRequest,
  DebateReport,
  PushDevice,
  SavedArticle,
  user,
  UserPreference,
  UserSettings,
  verification,
} from "@acme/db/schema";
import {
  DEBATE_CLAIM_MAX,
  DEBATE_REPORT_REASONS,
  DebateAimSchema,
  DebateAnswerSchema,
  DebateAttachmentSchema,
  DebateMascotSchema,
  DebateRelationSchema,
  DebateReportReasonSchema,
  deriveBillLifecycle,
  isValidDebateName,
  tidyDebateName,
  tidyDebateText,
} from "@acme/validators";

import {
  backedClaims,
  billPassages,
  CLAIMS_PER_DAY,
  CLAIMS_PER_MINUTE,
  claimStatuses,
  commonGround,
  compareClaims,
  controversy,
  debateOpen,
  EMPTY_RECORD,
  hasProof,
  isModerator,
  isQuoteLength,
  isSourceUrl,
  openChallenges,
  pollShares,
  quoteAppears,
  REPORTS_TO_HIDE,
  screenText,
  waitingOn,
} from "../lib/debate";
import {
  claimIdsIn,
  claimsById,
  debatedBills,
  goneState,
  linksOnBills,
  positionsFor,
  recordsFor,
  toMapClaim,
} from "../lib/debate-store";
import { protectedProcedure, publicProcedure } from "../trpc";

function fail(
  error: DebateError,
  code: TRPCError["code"] = "BAD_REQUEST",
): never {
  // The message is a code; the app turns it into a sentence in its language.
  throw new TRPCError({ code, message: error });
}

const openProcedure = publicProcedure.use(({ next }) => {
  if (!debateOpen()) fail("closed", "FORBIDDEN");
  return next();
});

const signedInProcedure = protectedProcedure.use(({ next }) => {
  if (!debateOpen()) fail("closed", "FORBIDDEN");
  return next();
});

/** Reviewing reports is for the people named in `DEBATE_MODERATORS`. */
const moderatorProcedure = signedInProcedure.use(({ ctx, next }) => {
  if (!isModerator(ctx.session.user.email)) fail("not_moderator", "FORBIDDEN");
  return next();
});

/** Writing needs a chosen name, which means the rules were accepted. */
const memberProcedure = signedInProcedure.use(async ({ ctx, next }) => {
  const [profile] = await db
    .select({ userId: DebateProfile.userId })
    .from(DebateProfile)
    .where(eq(DebateProfile.userId, ctx.session.user.id));
  if (!profile) fail("profile_required", "PRECONDITION_FAILED");
  return next();
});

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const id = z.string().uuid();

async function billOnRecord(billId: string) {
  const [bill] = await db
    .select({
      id: Bill.id,
      billNumber: Bill.billNumber,
      title: Bill.title,
      status: Bill.status,
      actions: Bill.actions,
      hasText: sql<boolean>`coalesce(length(${Bill.fullText}), 0) > 0`,
    })
    .from(Bill)
    .where(eq(Bill.id, billId));
  if (!bill) throw new TRPCError({ code: "NOT_FOUND" });
  return bill;
}

/** A claim that is used on this bill and can still be answered. */
async function liveClaimOnBill(
  tx: Transaction,
  billId: string,
  claimId: string,
) {
  const [row] = await tx
    .select({ claim: DebateClaim })
    .from(DebateClaim)
    .innerJoin(
      DebateLink,
      and(
        eq(DebateLink.billId, billId),
        or(
          eq(DebateLink.fromId, DebateClaim.id),
          eq(DebateLink.toId, DebateClaim.id),
        ),
      ),
    )
    .where(eq(DebateClaim.id, claimId))
    .limit(1);
  if (!row || goneState(row.claim)) fail("claim_unavailable", "NOT_FOUND");
  return row.claim;
}

async function liveClaim(tx: Transaction, claimId: string) {
  const [claim] = await tx
    .select()
    .from(DebateClaim)
    .where(eq(DebateClaim.id, claimId));
  if (!claim || goneState(claim)) fail("claim_unavailable", "NOT_FOUND");
  return claim;
}

async function refuseSecondChallenge(
  tx: Transaction,
  billId: string,
  targetId: string,
  userId: string,
) {
  const [open] = await tx
    .select({ id: DebateLink.id })
    .from(DebateLink)
    .innerJoin(DebateClaim, eq(DebateClaim.id, DebateLink.fromId))
    .where(
      and(
        eq(DebateLink.billId, billId),
        eq(DebateLink.toId, targetId),
        eq(DebateLink.relation, "challenges"),
        eq(DebateLink.authorId, userId),
        isNull(DebateClaim.withdrawnAt),
        isNull(DebateClaim.deletedAt),
      ),
    )
    .limit(1);
  if (open) fail("already_challenged", "CONFLICT");
}

async function refuseFlood(tx: Transaction, userId: string, adding: number) {
  const since = async (milliseconds: number) => {
    const [row] = await tx
      .select({ total: count() })
      .from(DebateClaim)
      .where(
        and(
          eq(DebateClaim.authorId, userId),
          gt(DebateClaim.createdAt, new Date(Date.now() - milliseconds)),
        ),
      );
    return row?.total ?? 0;
  };
  if (
    (await since(60_000)) + adding > CLAIMS_PER_MINUTE ||
    (await since(86_400_000)) + adding > CLAIMS_PER_DAY
  )
    fail("slow_down", "TOO_MANY_REQUESTS");
}

async function refuseRepeat(tx: Transaction, userId: string, body: string) {
  const [same] = await tx
    .select({ id: DebateClaim.id })
    .from(DebateClaim)
    .where(
      and(
        eq(DebateClaim.authorId, userId),
        sql`lower(${DebateClaim.body}) = lower(${body})`,
        isNull(DebateClaim.deletedAt),
      ),
    )
    .limit(1);
  if (same) fail("duplicate", "CONFLICT");
}

/** One writer's changes happen one at a time, so limits cannot be raced. */
function asWriter<T>(userId: string, work: (tx: Transaction) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 17))`,
    );
    return work(tx);
  });
}

async function hold(
  tx: Transaction,
  userId: string,
  claimId: string,
  holds: boolean,
) {
  await tx
    .insert(DebatePosition)
    .values({ userId, claimId, holds })
    .onConflictDoUpdate({
      target: [DebatePosition.claimId, DebatePosition.userId],
      set: { holds, updatedAt: new Date() },
    });
}

/** How a new link may join a claim to the question or to another claim. */
/** Reads a quote and a link as given, refusing any that cannot be shown. */
async function screenCitation(
  billId: string,
  input: { quote?: string; sourceUrl?: string },
) {
  const quoted = tidyDebateText(input.quote ?? "");
  const quote = quoted.length ? quoted : null;
  const link = input.sourceUrl?.trim();
  const sourceUrl = link?.length ? link : null;
  let quoteChecked = false;
  if (sourceUrl && !isSourceUrl(sourceUrl)) fail("bad_source");
  if (quote) {
    if (!isQuoteLength(quote)) fail("quote_length");
    if (!sourceUrl) {
      // With no outside source, the quote claims to be from the bill.
      const [text] = await db
        .select({ fullText: Bill.fullText })
        .from(Bill)
        .where(eq(Bill.id, billId));
      if (!quoteAppears(text?.fullText ?? "", quote)) fail("quote_not_found");
      quoteChecked = true;
    }
  }
  return { quote, sourceUrl, quoteChecked };
}

const placement = z
  .object({
    billId: id,
    /** `null` argues an answer to the question itself. */
    toId: id.nullable(),
    relation: DebateRelationSchema,
    aim: DebateAimSchema.optional(),
  })
  .refine(
    (value) =>
      value.toId
        ? value.relation === "supports" ||
          value.relation === "condition" ||
          (value.relation === "challenges" && !!value.aim)
        : value.relation === "yes" || value.relation === "no",
    "That link does not fit its target.",
  );

/** Whether this reader asked not to see a claim: blocked writer or report. */
async function hiddenFor(viewerId: string | undefined) {
  const [blocked, reported] = viewerId
    ? await Promise.all([
        db
          .select({ id: DebateBlock.blockedId })
          .from(DebateBlock)
          .where(eq(DebateBlock.blockerId, viewerId)),
        db
          .select({ id: DebateReport.claimId })
          .from(DebateReport)
          .where(eq(DebateReport.reporterId, viewerId)),
      ])
    : [[], []];
  const writers = new Set(blocked.map((row) => row.id));
  const claims = new Set(reported.map((row) => row.id));
  return (claim: { id: string; authorId: string | null }) =>
    claims.has(claim.id) || (!!claim.authorId && writers.has(claim.authorId));
}

async function namesOf(userIds: string[]) {
  const rows = userIds.length
    ? await db
        .select({
          id: DebateProfile.userId,
          name: DebateProfile.displayName,
          mascot: DebateProfile.mascot,
        })
        .from(DebateProfile)
        .where(inArray(DebateProfile.userId, userIds))
    : [];
  return new Map(rows.map(({ id, ...writer }) => [id, writer]));
}

/** What a card needs to show a bill: its plain headline and its picture. */
async function billCards(billIds: string[]) {
  const [bills, briefs] = await Promise.all([
    db
      .select({
        id: Bill.id,
        title: Bill.title,
        description: Bill.description,
        thumbnailUrl: Bill.thumbnailUrl,
      })
      .from(Bill)
      .where(inArray(Bill.id, billIds)),
    db
      .select({ id: ContentBrief.contentId, brief: ContentBrief.brief })
      .from(ContentBrief)
      .where(
        and(
          eq(ContentBrief.contentType, "bill"),
          inArray(ContentBrief.contentId, billIds),
        ),
      ),
  ]);
  const briefOf = new Map(briefs.map((row) => [row.id, row.brief]));
  return new Map(
    bills.map((bill) => {
      const brief = briefOf.get(bill.id);
      return [
        bill.id,
        {
          billId: bill.id,
          title:
            (brief && "headline" in brief ? brief.headline : null) ??
            bill.title,
          description: bill.description,
          thumbnailUrl: bill.thumbnailUrl,
          visual: (brief && "visual" in brief ? brief.visual : null) ?? null,
        },
      ];
    }),
  );
}

export const debateRouter = {
  config: publicProcedure.query(() => ({ open: debateOpen() })),

  map: openProcedure
    .input(z.object({ billId: id }))
    .query(async ({ ctx, input }) => {
      const viewerId = ctx.session?.user.id;
      const bill = await billOnRecord(input.billId);
      const links = await linksOnBills([bill.id]);
      const claims = await claimsById(claimIdsIn(links));
      const authorIds = [
        ...new Set(claims.flatMap((c) => (c.authorId ? [c.authorId] : []))),
      ];

      const [briefRows, names, records, blocked, reported, mine, answers] =
        await Promise.all([
          db
            .select({ brief: ContentBrief.brief })
            .from(ContentBrief)
            .where(
              and(
                eq(ContentBrief.contentType, "bill"),
                eq(ContentBrief.contentId, bill.id),
              ),
            ),
          authorIds.length
            ? db
                .select({
                  userId: DebateProfile.userId,
                  name: DebateProfile.displayName,
                  mascot: DebateProfile.mascot,
                })
                .from(DebateProfile)
                .where(inArray(DebateProfile.userId, authorIds))
            : [],
          recordsFor(authorIds),
          viewerId
            ? db
                .select({ id: DebateBlock.blockedId })
                .from(DebateBlock)
                .where(eq(DebateBlock.blockerId, viewerId))
            : [],
          viewerId
            ? db
                .select({ id: DebateReport.claimId })
                .from(DebateReport)
                .where(eq(DebateReport.reporterId, viewerId))
            : [],
          viewerId
            ? db
                .select()
                .from(DebatePosition)
                .where(eq(DebatePosition.userId, viewerId))
            : [],
          viewerId
            ? db
                .select({ answer: DebateBillAnswer.answer })
                .from(DebateBillAnswer)
                .where(
                  and(
                    eq(DebateBillAnswer.userId, viewerId),
                    eq(DebateBillAnswer.billId, bill.id),
                  ),
                )
            : [],
        ]);

      const pollIds = claims
        .filter((claim) => claim.attachment?.type === "poll")
        .map((claim) => claim.id);
      const votes = pollIds.length
        ? await db
            .select()
            .from(DebatePollVote)
            .where(inArray(DebatePollVote.claimId, pollIds))
        : [];

      const requests = claims.length
        ? await db
            .select()
            .from(DebateProofRequest)
            .where(
              inArray(
                DebateProofRequest.claimId,
                claims.map((claim) => claim.id),
              ),
            )
        : [];

      const writerOf = new Map(names.map((row) => [row.userId, row]));
      const bothSides = commonGround(
        claims.map((claim) => ({
          ...toMapClaim(claim),
          authorId: claim.authorId,
        })),
        links,
      );
      const blockedIds = new Set(blocked.map((row) => row.id));
      const reportedIds = new Set(reported.map((row) => row.id));
      const held = new Map(mine.map((row) => [row.claimId, row.holds]));

      // Standing is the same for everyone: hiding a challenger for yourself
      // does not answer it.
      const statuses = claimStatuses(claims.map(toMapClaim), links);
      const backed = backedClaims(claims, links, statuses);

      const ranked = claims
        .map((claim) => ({
          claim,
          id: claim.id,
          status: statuses.get(claim.id) ?? ("untested" as const),
          backed: backed.has(claim.id),
          record:
            (claim.authorId ? records.get(claim.authorId) : undefined) ??
            EMPTY_RECORD,
          createdAt: claim.createdAt,
        }))
        .sort(compareClaims);

      const brief = briefRows[0]?.brief;
      const unknowns = brief && "unknowns" in brief ? brief.unknowns : [];
      return {
        bill: {
          id: bill.id,
          billNumber: bill.billNumber,
          title:
            (brief && "headline" in brief ? brief.headline : null) ??
            bill.title,
          isLaw: deriveBillLifecycle({
            billNumber: bill.billNumber,
            actions: bill.actions,
            latestAction: bill.status,
          }).isEnacted,
          hasText: bill.hasText,
          openQuestions: unknowns.slice(0, 4),
        },
        answer: answers[0]?.answer ?? null,
        claims: ranked.map(({ claim, status, record }) => {
          const hidden =
            (!!claim.authorId && blockedIds.has(claim.authorId)) ||
            reportedIds.has(claim.id);
          const unreadable = hidden || status === "removed";
          const writer = claim.authorId
            ? writerOf.get(claim.authorId)
            : undefined;
          return {
            id: claim.id,
            kind: claim.kind,
            body: unreadable ? "" : claim.body,
            quote: unreadable ? null : claim.quote,
            sourceUrl: unreadable ? null : claim.sourceUrl,
            attachment: unreadable ? null : claim.attachment,
            poll:
              !unreadable && claim.attachment?.type === "poll"
                ? pollShares(
                    claim.attachment.options.length,
                    votes.filter((vote) => vote.claimId === claim.id),
                    viewerId,
                    !!viewerId && claim.authorId === viewerId,
                  )
                : null,
            quoteChecked: !unreadable && claim.quoteChecked,
            status,
            backed: backed.has(claim.id),
            openChallenges: openChallenges(claim.id, links, statuses),
            createdAt: claim.createdAt,
            byBillion: claim.byBillion,
            author:
              !unreadable && writer
                ? { name: writer.name, mascot: writer.mascot, record }
                : null,
            mine: !!viewerId && claim.authorId === viewerId,
            hidden,
            holds: held.get(claim.id) ?? null,
            // A reader's claim, still standing, with nothing to show for it.
            canProve:
              !unreadable &&
              status !== "given_up" &&
              claim.kind === "point" &&
              !!claim.authorId &&
              !hasProof(claim),
            proofAsked:
              !unreadable &&
              status !== "given_up" &&
              !hasProof(claim) &&
              requests.some((row) => row.claimId === claim.id),
            askedProof: requests.some(
              (row) => row.claimId === claim.id && row.userId === viewerId,
            ),
            withdrawnForId: claim.withdrawnForId,
            // Who changed the writer's mind: the one reply that is credited.
            gaveUpFor: (() => {
              const persuader = claims.find(
                (item) => item.id === claim.withdrawnForId,
              );
              return persuader?.authorId
                ? (writerOf.get(persuader.authorId)?.name ?? null)
                : null;
            })(),
            commonGround: !unreadable && bothSides.has(claim.id),
          };
        }),
        links: links.map((link) => ({
          id: link.id,
          fromId: link.fromId,
          toId: link.toId,
          relation: link.relation,
          aim: link.aim,
          mine: !!viewerId && link.authorId === viewerId,
          // Someone other than the claim's writer put it here.
          borrowed:
            link.authorId !==
            claims.find((claim) => claim.id === link.fromId)?.authorId,
        })),
      };
    }),

  /**
   * For the home page: the most contested debates, each shown by its most
   * challenged reason, leaving out writers this reader blocked and claims they
   * reported.
   */
  highlights: publicProcedure.query(async ({ ctx }) => {
    if (!debateOpen()) return [];
    const viewerId = ctx.session?.user.id;
    const billIds = await debatedBills(40);
    if (!billIds.length) return [];
    const links = await linksOnBills(billIds);
    const [claims, hiddenFrom] = await Promise.all([
      claimsById(claimIdsIn(links)),
      hiddenFor(viewerId),
    ]);
    const claimOf = new Map(claims.map((claim) => [claim.id, claim]));
    const statuses = claimStatuses(claims.map(toMapClaim), links);

    const ranked = billIds
      .flatMap((billId) => {
        const own = links.filter((link) => link.billId === billId);
        const challenges = (claimId: string) =>
          openChallenges(claimId, own, statuses);
        // `own` is newest first, so equals keep the newest.
        const lead = own
          .filter((link) => {
            const claim = claimOf.get(link.fromId);
            return (
              !link.toId && claim && !goneState(claim) && !hiddenFrom(claim)
            );
          })
          .sort((a, b) => challenges(b.fromId) - challenges(a.fromId))[0];
        return lead ? [{ lead, score: controversy(own, statuses), own }] : [];
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
    if (!ranked.length) return [];

    const shownBills = ranked.map((row) => row.lead.billId);
    const [bills, names] = await Promise.all([
      billCards(shownBills),
      namesOf(
        ranked.flatMap((row) => claimOf.get(row.lead.fromId)?.authorId ?? []),
      ),
    ]);

    return ranked.flatMap(({ lead, own }) => {
      const claim = claimOf.get(lead.fromId);
      const bill = bills.get(lead.billId);
      if (!claim || !bill) return [];
      const writer = claim.authorId ? names.get(claim.authorId) : undefined;
      return {
        ...bill,
        claimId: claim.id,
        body: claim.body,
        createdAt: claim.createdAt,
        byBillion: claim.byBillion,
        author: writer?.name ?? null,
        mascot: writer?.mascot ?? null,
        side: lead.relation === "no" ? ("no" as const) : ("yes" as const),
        replies: own.filter((link) => {
          const reply = claimOf.get(link.fromId);
          return link.toId === claim.id && reply && !goneState(reply);
        }).length,
      };
    });
  }),

  /**
   * What waits on this reader, newest first: challenges to their claims that
   * still stand, and claims of theirs that someone asked them to prove.
   */
  yourTurn: publicProcedure.query(async ({ ctx }) => {
    const viewerId = ctx.session?.user.id;
    if (!debateOpen() || !viewerId) return [];
    const authored = await db
      .select({ id: DebateClaim.id })
      .from(DebateClaim)
      .where(eq(DebateClaim.authorId, viewerId));
    if (!authored.length) return [];
    const mine = new Set(authored.map((claim) => claim.id));
    const [used, requests] = await Promise.all([
      db
        .selectDistinct({ billId: DebateLink.billId })
        .from(DebateLink)
        .where(inArray(DebateLink.toId, [...mine])),
      db
        .select()
        .from(DebateProofRequest)
        .where(inArray(DebateProofRequest.claimId, [...mine]))
        .orderBy(desc(DebateProofRequest.createdAt)),
    ]);
    const [links, askedClaims, askedLinks, blocked, hiddenFrom] =
      await Promise.all([
        linksOnBills(used.map((row) => row.billId)),
        claimsById([...new Set(requests.map((row) => row.claimId))]),
        requests.length
          ? db
              .select()
              .from(DebateLink)
              .where(
                inArray(
                  DebateLink.fromId,
                  requests.map((row) => row.claimId),
                ),
              )
          : [],
        db
          .select({ id: DebateBlock.blockedId })
          .from(DebateBlock)
          .where(eq(DebateBlock.blockerId, viewerId)),
        hiddenFor(viewerId),
      ]);
    const claims = links.length ? await claimsById(claimIdsIn(links)) : [];
    const claimOf = new Map(claims.map((claim) => [claim.id, claim]));
    const statuses = claimStatuses(claims.map(toMapClaim), links);
    const challenges = waitingOn(mine, links, statuses).filter((link) => {
      const claim = claimOf.get(link.fromId);
      return claim && !hiddenFrom(claim);
    });

    // One row for each claim, however many asked, and never saying who.
    const blockedIds = new Set(blocked.map((row) => row.id));
    const seen = new Set<string>();
    const proofs = requests.flatMap((request) => {
      if (blockedIds.has(request.userId) || seen.has(request.claimId))
        return [];
      const claim = askedClaims.find((item) => item.id === request.claimId);
      if (!claim || goneState(claim) || hasProof(claim)) return [];
      // Opened on the bill it was written for, while it is still used there.
      const uses = askedLinks.filter((link) => link.fromId === claim.id);
      const use =
        uses.find((link) => link.billId === claim.originBillId) ?? uses[0];
      if (!use) return [];
      seen.add(claim.id);
      return { at: request.createdAt, billId: use.billId, claim };
    });

    const turns = [
      ...challenges.map((link) => ({
        at: link.createdAt,
        billId: link.billId,
        link,
      })),
      ...proofs,
    ]
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, 20);
    if (!turns.length) return [];

    const [bills, names] = await Promise.all([
      billCards(turns.map((turn) => turn.billId)),
      namesOf(
        challenges.flatMap((link) => claimOf.get(link.fromId)?.authorId ?? []),
      ),
    ]);
    return turns.flatMap((turn) => {
      const shared = {
        billId: turn.billId,
        billTitle: bills.get(turn.billId)?.title ?? "",
      };
      if (!("link" in turn))
        return {
          ...shared,
          kind: "proof" as const,
          claimId: turn.claim.id,
          yours: turn.claim.body,
        };
      const challenge = claimOf.get(turn.link.fromId);
      const yours = turn.link.toId ? claimOf.get(turn.link.toId) : undefined;
      if (!challenge || !yours) return [];
      const writer = challenge.authorId
        ? names.get(challenge.authorId)
        : undefined;
      return {
        ...shared,
        kind: "challenge" as const,
        claimId: challenge.id,
        body: challenge.body,
        yours: yours.body,
        byBillion: challenge.byBillion,
        author: writer?.name ?? null,
        mascot: writer?.mascot ?? null,
      };
    });
  }),

  /** The bill's sentences, for a writer to pick one to quote. */
  passages: openProcedure
    .input(z.object({ billId: id, query: z.string().max(60).optional() }))
    .query(async ({ input }) => {
      const [bill] = await db
        .select({ fullText: Bill.fullText })
        .from(Bill)
        .where(eq(Bill.id, input.billId));
      return billPassages(bill?.fullText ?? "", input.query);
    }),

  /** Beliefs already written anywhere, so a writer can reuse one. */
  beliefs: openProcedure
    .input(z.object({ query: z.string().max(80).optional() }))
    .query(async ({ input }) => {
      const query = tidyDebateText(input.query ?? "").replace(/[%_\\]/g, "");
      return db
        .select({
          id: DebateClaim.id,
          body: DebateClaim.body,
          bills: sql<number>`count(distinct ${DebateLink.billId})::int`,
        })
        .from(DebateClaim)
        .innerJoin(DebateLink, eq(DebateLink.fromId, DebateClaim.id))
        .where(
          and(
            eq(DebateClaim.kind, "belief"),
            isNull(DebateClaim.withdrawnAt),
            isNull(DebateClaim.deletedAt),
            isNull(DebateClaim.hiddenAt),
            query ? ilike(DebateClaim.body, `%${query}%`) : undefined,
          ),
        )
        .groupBy(DebateClaim.id)
        .orderBy(desc(DebateClaim.createdAt))
        .limit(20);
    }),

  me: signedInProcedure.query(async ({ ctx }) => {
    const [profile] = await db
      .select({
        name: DebateProfile.displayName,
        mascot: DebateProfile.mascot,
      })
      .from(DebateProfile)
      .where(eq(DebateProfile.userId, ctx.session.user.id));
    return { name: profile?.name ?? null, mascot: profile?.mascot ?? null };
  }),

  saveProfile: signedInProcedure
    .input(
      z.object({
        name: z.string().max(80),
        /** Left out, the picture already chosen stays. */
        mascot: DebateMascotSchema.optional(),
        acceptRules: z.literal(true),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const name = tidyDebateName(input.name);
      if (!isValidDebateName(name)) fail("name_invalid");
      const userId = ctx.session.user.id;
      const [taken] = await db
        .select({ userId: DebateProfile.userId })
        .from(DebateProfile)
        .where(sql`lower(${DebateProfile.displayName}) = lower(${name})`);
      if (taken && taken.userId !== userId) fail("name_taken", "CONFLICT");
      await db
        .insert(DebateProfile)
        .values({
          userId,
          displayName: name,
          mascot: input.mascot,
          rulesAcceptedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: DebateProfile.userId,
          set: { displayName: name, mascot: input.mascot },
        });
      return { name };
    }),

  answer: memberProcedure
    .input(z.object({ billId: id, answer: DebateAnswerSchema.nullable() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      await billOnRecord(input.billId);
      if (input.answer === null) {
        await db
          .delete(DebateBillAnswer)
          .where(
            and(
              eq(DebateBillAnswer.billId, input.billId),
              eq(DebateBillAnswer.userId, userId),
            ),
          );
      } else {
        await db
          .insert(DebateBillAnswer)
          .values({ billId: input.billId, userId, answer: input.answer })
          .onConflictDoUpdate({
            target: [DebateBillAnswer.billId, DebateBillAnswer.userId],
            set: { answer: input.answer, updatedAt: new Date() },
          });
      }
      return { success: true };
    }),

  hold: memberProcedure
    .input(z.object({ claimId: id, holds: z.boolean().nullable() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      await db.transaction(async (tx) => {
        if (input.holds === null) {
          await tx
            .delete(DebatePosition)
            .where(
              and(
                eq(DebatePosition.claimId, input.claimId),
                eq(DebatePosition.userId, userId),
              ),
            );
          return;
        }
        await liveClaim(tx, input.claimId);
        await hold(tx, userId, input.claimId, input.holds);
      });
      return { success: true };
    }),

  /** Writes a new claim and joins it to the map. */
  add: memberProcedure
    .input(
      placement.and(
        z.object({
          body: z.string().max(2000),
          quote: z.string().max(2000).optional(),
          sourceUrl: z.string().max(600).optional(),
          attachment: DebateAttachmentSchema.optional(),
          /** The value a point rests on: one already written, or a new one. */
          restsOn: z
            .union([
              z.object({ claimId: id }),
              z.object({ body: z.string().max(2000) }),
            ])
            .optional(),
        }),
      ),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      await billOnRecord(input.billId);
      const screened = screenText(input.body, DEBATE_CLAIM_MAX);
      if (!screened.ok) fail(screened.error);

      const { quote, sourceUrl, quoteChecked } = await screenCitation(
        input.billId,
        input,
      );

      const attachment = input.attachment ?? null;
      if (attachment) {
        // The same screening as the claim itself: no links hidden in labels.
        const words =
          attachment.type === "poll"
            ? attachment.options
            : [attachment.title, ...attachment.rows.map((row) => row.label)];
        for (const word of words) {
          const result = screenText(word, 60);
          if (!result.ok) fail(result.error);
        }
        if (attachment.type === "chart" && !isSourceUrl(attachment.source))
          fail("bad_source");
        if (
          new Set(words.map((word) => word.toLowerCase())).size < words.length
        )
          fail("bad_attachment");
      }

      let belief: string | null = null;
      if (input.restsOn && "body" in input.restsOn) {
        const result = screenText(input.restsOn.body, DEBATE_CLAIM_MAX);
        if (!result.ok) fail(result.error);
        belief = result.body;
      }

      return asWriter(userId, async (tx) => {
        if (input.toId) {
          const target = await liveClaimOnBill(tx, input.billId, input.toId);
          if (input.relation === "challenges") {
            if (target.authorId === userId) fail("own_claim");
            await refuseSecondChallenge(tx, input.billId, target.id, userId);
          }
        }
        await refuseFlood(tx, userId, belief ? 2 : 1);
        await refuseRepeat(tx, userId, screened.body);

        const [claim] = await tx
          .insert(DebateClaim)
          .values({
            kind: "point",
            body: screened.body,
            authorId: userId,
            originBillId: input.billId,
            quote,
            sourceUrl,
            quoteChecked,
            attachment,
          })
          .returning({ id: DebateClaim.id });
        if (!claim) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        await tx.insert(DebateLink).values({
          billId: input.billId,
          fromId: claim.id,
          toId: input.toId,
          relation: input.relation,
          aim: input.relation === "challenges" ? input.aim : null,
          authorId: userId,
        });
        // Writing a claim is holding it.
        await hold(tx, userId, claim.id, true);

        if (input.restsOn) {
          let beliefId: string;
          if ("claimId" in input.restsOn) {
            const existing = await liveClaim(tx, input.restsOn.claimId);
            if (existing.kind !== "belief") fail("claim_unavailable");
            beliefId = existing.id;
          } else {
            const [created] = await tx
              .insert(DebateClaim)
              .values({
                kind: "belief",
                body: belief ?? "",
                authorId: userId,
                originBillId: input.billId,
              })
              .returning({ id: DebateClaim.id });
            if (!created)
              throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
            beliefId = created.id;
          }
          await tx.insert(DebateLink).values({
            billId: input.billId,
            fromId: beliefId,
            toId: claim.id,
            relation: "supports",
            authorId: userId,
          });
          await hold(tx, userId, beliefId, true);
        }
        return { id: claim.id };
      });
    }),

  /** Asks a claim's writer for proof, or takes the asking back. */
  askProof: memberProcedure
    .input(z.object({ claimId: id, asked: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      await asWriter(userId, async (tx) => {
        if (!input.asked) {
          await tx
            .delete(DebateProofRequest)
            .where(
              and(
                eq(DebateProofRequest.claimId, input.claimId),
                eq(DebateProofRequest.userId, userId),
              ),
            );
          return;
        }
        const claim = await liveClaim(tx, input.claimId);
        if (claim.authorId === userId) fail("own_claim");
        // A value is not proved, and Billion's questions have no writer.
        if (claim.kind !== "point" || !claim.authorId)
          fail("claim_unavailable");
        if (hasProof(claim)) fail("has_proof", "CONFLICT");
        await tx
          .insert(DebateProofRequest)
          .values({ claimId: claim.id, userId })
          .onConflictDoNothing();
      });
      return { success: true };
    }),

  /**
   * Adds a quote or a link to the writer's own claim that had none. Only once:
   * evidence others have answered must not change under them.
   */
  addProof: memberProcedure
    .input(
      z.object({
        claimId: id,
        billId: id,
        quote: z.string().max(2000).optional(),
        sourceUrl: z.string().max(600).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      await billOnRecord(input.billId);
      const citation = await screenCitation(input.billId, input);
      if (!citation.quote && !citation.sourceUrl) fail("empty");
      await asWriter(userId, async (tx) => {
        const claim = await liveClaimOnBill(tx, input.billId, input.claimId);
        if (claim.authorId !== userId) fail("not_yours", "FORBIDDEN");
        if (claim.kind !== "point") fail("claim_unavailable");
        if (hasProof(claim)) fail("has_proof", "CONFLICT");
        await tx
          .update(DebateClaim)
          .set(citation)
          .where(eq(DebateClaim.id, claim.id));
      });
      return { success: true };
    }),

  /** One choice per reader in a claim's poll; picking again moves it. */
  vote: memberProcedure
    .input(z.object({ claimId: id, option: z.number().int().min(0).max(3) }))
    .mutation(({ ctx, input }) =>
      asWriter(ctx.session.user.id, async (tx) => {
        const claim = await liveClaim(tx, input.claimId);
        if (
          claim.attachment?.type !== "poll" ||
          input.option >= claim.attachment.options.length
        )
          fail("claim_unavailable", "NOT_FOUND");
        await tx
          .insert(DebatePollVote)
          .values({ ...input, userId: ctx.session.user.id })
          .onConflictDoUpdate({
            target: [DebatePollVote.claimId, DebatePollVote.userId],
            set: { option: input.option },
          });
      }),
    ),

  /** Joins a claim that is already written to another place in a map. */
  reuse: memberProcedure
    .input(placement.and(z.object({ claimId: id })))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      await billOnRecord(input.billId);
      return asWriter(userId, async (tx) => {
        await liveClaim(tx, input.claimId);
        if (input.toId) {
          if (input.toId === input.claimId) fail("already_linked", "CONFLICT");
          const target = await liveClaimOnBill(tx, input.billId, input.toId);
          if (input.relation === "challenges") {
            if (target.authorId === userId) fail("own_claim");
            await refuseSecondChallenge(tx, input.billId, target.id, userId);
          }
        }
        const [link] = await tx
          .insert(DebateLink)
          .values({
            billId: input.billId,
            fromId: input.claimId,
            toId: input.toId,
            relation: input.relation,
            aim: input.relation === "challenges" ? input.aim : null,
            authorId: userId,
          })
          .onConflictDoNothing()
          .returning({ id: DebateLink.id });
        if (!link) fail("already_linked", "CONFLICT");
        return { id: input.claimId };
      });
    }),

  /** Says openly "I no longer hold this", crediting what changed their mind. */
  giveUp: memberProcedure
    .input(z.object({ claimId: id, becauseId: id.optional() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      await asWriter(userId, async (tx) => {
        const claim = await liveClaim(tx, input.claimId);
        if (claim.authorId !== userId) fail("not_yours", "FORBIDDEN");
        let because: string | null = null;
        if (input.becauseId) {
          const [challenge] = await tx
            .select({ authorId: DebateClaim.authorId })
            .from(DebateLink)
            .innerJoin(DebateClaim, eq(DebateClaim.id, DebateLink.fromId))
            .where(
              and(
                eq(DebateLink.fromId, input.becauseId),
                eq(DebateLink.toId, claim.id),
                eq(DebateLink.relation, "challenges"),
              ),
            )
            .limit(1);
          if (!challenge || challenge.authorId === userId)
            fail("claim_unavailable");
          because = input.becauseId;
        }
        await tx
          .update(DebateClaim)
          .set({ withdrawnAt: new Date(), withdrawnForId: because })
          .where(eq(DebateClaim.id, claim.id));
        await hold(tx, userId, claim.id, false);
      });
      return { success: true };
    }),

  /** Erases the words of one of the reader's own claims. */
  remove: signedInProcedure
    .input(z.object({ claimId: id }))
    .mutation(async ({ ctx, input }) => {
      const [removed] = await db
        .update(DebateClaim)
        .set({
          body: "",
          quote: null,
          sourceUrl: null,
          attachment: null,
          deletedAt: new Date(),
        })
        .where(
          and(
            eq(DebateClaim.id, input.claimId),
            eq(DebateClaim.authorId, ctx.session.user.id),
          ),
        )
        .returning({ id: DebateClaim.id });
      if (!removed) fail("not_yours", "FORBIDDEN");
      return { success: true };
    }),

  report: signedInProcedure
    .input(z.object({ claimId: id, reason: DebateReportReasonSchema }))
    .mutation(async ({ ctx, input }) => {
      const reporterId = ctx.session.user.id;
      await db.transaction(async (tx) => {
        const [claim] = await tx
          .select({
            authorId: DebateClaim.authorId,
            reviewedAt: DebateClaim.reviewedAt,
          })
          .from(DebateClaim)
          .where(eq(DebateClaim.id, input.claimId))
          .for("update");
        if (!claim) fail("claim_unavailable", "NOT_FOUND");
        if (claim.authorId === reporterId) fail("own_claim");
        await tx
          .insert(DebateReport)
          .values({ claimId: input.claimId, reporterId, reason: input.reason })
          .onConflictDoNothing();
        const [row] = await tx
          .select({ total: count() })
          .from(DebateReport)
          .where(
            and(
              eq(DebateReport.claimId, input.claimId),
              // Reports a moderator already read do not count again.
              claim.reviewedAt
                ? gt(DebateReport.createdAt, claim.reviewedAt)
                : undefined,
            ),
          );
        if ((row?.total ?? 0) >= REPORTS_TO_HIDE)
          await tx
            .update(DebateClaim)
            .set({ hiddenAt: new Date() })
            .where(
              and(
                eq(DebateClaim.id, input.claimId),
                isNull(DebateClaim.hiddenAt),
              ),
            );
      });
      return { success: true };
    }),

  /** Whether this reader may open the review screen. */
  moderator: signedInProcedure.query(({ ctx }) => ({
    moderator: isModerator(ctx.session.user.email),
  })),

  /**
   * Reported claims for a moderator. "To review" holds claims with reports
   * nobody has read yet, hidden or not; "Hidden" holds everything out of view
   * so it can be put back. Names are the chosen ones; no ids or emails.
   */
  reports: moderatorProcedure
    .input(z.object({ hidden: z.boolean().default(false) }))
    .query(async ({ input }) => {
      const unread = sql`${DebateReport.createdAt} > coalesce(${DebateClaim.reviewedAt}, 'epoch'::timestamptz)`;
      const rows = await db
        .select({
          id: DebateClaim.id,
          body: DebateClaim.body,
          quote: DebateClaim.quote,
          sourceUrl: DebateClaim.sourceUrl,
          hidden: sql<boolean>`${DebateClaim.hiddenAt} is not null`,
          writer: DebateProfile.displayName,
          reports: count(DebateReport.reporterId),
          reasons: sql<
            string[]
          >`coalesce(array_agg(${DebateReport.reason}) filter (where ${DebateReport.reporterId} is not null), '{}')`,
          latest: sql<Date | null>`max(${DebateReport.createdAt})`.mapWith(
            DebateReport.createdAt,
          ),
        })
        .from(DebateClaim)
        .leftJoin(DebateReport, eq(DebateReport.claimId, DebateClaim.id))
        .leftJoin(DebateProfile, eq(DebateProfile.userId, DebateClaim.authorId))
        .where(
          and(
            isNull(DebateClaim.deletedAt),
            input.hidden ? isNotNull(DebateClaim.hiddenAt) : unread,
          ),
        )
        .groupBy(DebateClaim.id, DebateProfile.displayName)
        .orderBy(
          desc(sql`max(${DebateReport.createdAt})`),
          desc(DebateClaim.createdAt),
        )
        .limit(50);
      if (rows.length === 0) return [];
      const places = await db
        .select({
          claimId: DebateLink.fromId,
          billNumber: Bill.billNumber,
          title: Bill.title,
        })
        .from(DebateLink)
        .innerJoin(Bill, eq(Bill.id, DebateLink.billId))
        .where(
          inArray(
            DebateLink.fromId,
            rows.map((row) => row.id),
          ),
        )
        .orderBy(DebateLink.createdAt);
      const bills = new Map<string, string>();
      for (const place of places)
        if (!bills.has(place.claimId))
          bills.set(place.claimId, `${place.billNumber} · ${place.title}`);
      return rows.map(({ reasons, ...row }) => ({
        ...row,
        bill: bills.get(row.id) ?? null,
        reasons: DEBATE_REPORT_REASONS.map((reason) => ({
          reason,
          count: reasons.filter((r) => r === reason).length,
        })).filter((entry) => entry.count > 0),
      }));
    }),

  /**
   * A moderator's call. `keep` and `hide` change only what readers see and can
   * be undone by the other; `hideWriter` hides all of one writer's claims, each
   * of which can then be put back one at a time.
   */
  review: moderatorProcedure
    .input(
      z.object({
        claimId: id,
        action: z.enum(["keep", "hide", "hideWriter"]),
      }),
    )
    .mutation(async ({ input }) => {
      const now = new Date();
      const [claim] = await db
        .select({ authorId: DebateClaim.authorId })
        .from(DebateClaim)
        .where(
          and(eq(DebateClaim.id, input.claimId), isNull(DebateClaim.deletedAt)),
        );
      if (!claim) fail("claim_unavailable", "NOT_FOUND");
      if (input.action === "hideWriter") {
        if (!claim.authorId) fail("claim_unavailable", "NOT_FOUND");
        const hidden = await db
          .update(DebateClaim)
          .set({ hiddenAt: now, reviewedAt: now })
          .where(
            and(
              eq(DebateClaim.authorId, claim.authorId),
              isNull(DebateClaim.deletedAt),
              isNull(DebateClaim.hiddenAt),
            ),
          )
          .returning({ id: DebateClaim.id });
        return { changed: hidden.length };
      }
      await db
        .update(DebateClaim)
        .set({
          hiddenAt: input.action === "hide" ? now : null,
          reviewedAt: now,
        })
        .where(eq(DebateClaim.id, input.claimId));
      return { changed: 1 };
    }),

  block: signedInProcedure
    .input(z.object({ claimId: id }))
    .mutation(async ({ ctx, input }) => {
      const blockerId = ctx.session.user.id;
      const [claim] = await db
        .select({ authorId: DebateClaim.authorId })
        .from(DebateClaim)
        .where(eq(DebateClaim.id, input.claimId));
      if (!claim?.authorId) fail("claim_unavailable", "NOT_FOUND");
      if (claim.authorId === blockerId) fail("own_claim");
      await db
        .insert(DebateBlock)
        .values({ blockerId, blockedId: claim.authorId })
        .onConflictDoNothing();
      return { success: true };
    }),

  blocked: signedInProcedure.query(({ ctx }) =>
    db
      .select({ id: DebateBlock.id, name: DebateProfile.displayName })
      .from(DebateBlock)
      .leftJoin(DebateProfile, eq(DebateProfile.userId, DebateBlock.blockedId))
      .where(eq(DebateBlock.blockerId, ctx.session.user.id))
      .orderBy(desc(DebateBlock.createdAt)),
  ),

  unblock: signedInProcedure
    .input(z.object({ id }))
    .mutation(async ({ ctx, input }) => {
      await db
        .delete(DebateBlock)
        .where(
          and(
            eq(DebateBlock.id, input.id),
            eq(DebateBlock.blockerId, ctx.session.user.id),
          ),
        );
      return { success: true };
    }),

  /** The reader's own page: record, clashes and the beliefs they hold. */
  thinking: memberProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const [held, records, [profile]] = await Promise.all([
      positionsFor([userId]).then((map) => map.get(userId)),
      recordsFor([userId]),
      db
        .select({
          name: DebateProfile.displayName,
          mascot: DebateProfile.mascot,
        })
        .from(DebateProfile)
        .where(eq(DebateProfile.userId, userId)),
    ]);
    const positions = held?.positions ?? new Map<string, boolean>();
    const heldIds = [...positions].filter(([, h]) => h).map(([key]) => key);
    const clashes = held?.clashes ?? [];
    const claimIds = [
      ...new Set([
        ...heldIds,
        ...clashes.flatMap((clash) =>
          clash.kind === "both"
            ? [clash.claimId, clash.challengeId]
            : [clash.beliefId, clash.pointId],
        ),
      ]),
    ];
    const claims = await claimsById(claimIds);
    const claimOf = new Map(claims.map((claim) => [claim.id, claim]));
    const beliefIds = claims
      .filter(
        (c) => c.kind === "belief" && positions.get(c.id) && !goneState(c),
      )
      .map((c) => c.id);
    const uses = claimIds.length
      ? await db
          .select({ fromId: DebateLink.fromId, billId: DebateLink.billId })
          .from(DebateLink)
          .where(inArray(DebateLink.fromId, claimIds))
      : [];
    const billIds = [
      ...new Set([
        ...uses.map((use) => use.billId),
        ...(held?.answers.keys() ?? []),
      ]),
    ];
    const bills = billIds.length
      ? await db
          .select({
            id: Bill.id,
            billNumber: Bill.billNumber,
            title: Bill.title,
            brief: ContentBrief.brief,
          })
          .from(Bill)
          .leftJoin(
            ContentBrief,
            and(
              eq(ContentBrief.contentType, "bill"),
              eq(ContentBrief.contentId, Bill.id),
            ),
          )
          .where(inArray(Bill.id, billIds))
      : [];
    const billOf = new Map(
      bills.map((bill) => [
        bill.id,
        {
          id: bill.id,
          billNumber: bill.billNumber,
          title:
            (bill.brief && "headline" in bill.brief
              ? bill.brief.headline
              : null) ?? bill.title,
        },
      ]),
    );
    const words = (claimId: string) => ({
      id: claimId,
      body: claimOf.get(claimId)?.body ?? "",
      billId: uses.find((use) => use.fromId === claimId)?.billId ?? null,
    });

    return {
      name: profile?.name ?? "",
      mascot: profile?.mascot ?? null,
      record: records.get(userId) ?? EMPTY_RECORD,
      clashes: clashes.map((clash) => {
        const explanation = held?.explanations.get(clash.key) ?? null;
        return clash.kind === "both"
          ? {
              kind: clash.kind,
              key: clash.key,
              explanation,
              claim: words(clash.claimId),
              challenge: words(clash.challengeId),
            }
          : {
              kind: clash.kind,
              key: clash.key,
              explanation,
              belief: words(clash.beliefId),
              point: words(clash.pointId),
              argues: clash.argues,
              bill: billOf.get(clash.billId) ?? null,
            };
      }),
      beliefs: beliefIds.map((beliefId) => ({
        ...words(beliefId),
        bills: [
          ...new Set(
            uses
              .filter((use) => use.fromId === beliefId)
              .map((use) => use.billId),
          ),
        ].flatMap((billId) => billOf.get(billId) ?? []),
      })),
      answers: [...(held?.answers ?? [])].flatMap(([billId, answer]) => {
        const bill = billOf.get(billId);
        return bill ? [{ ...bill, answer }] : [];
      }),
    };
  }),

  /** Says why two positions that look like they clash do not. */
  explain: memberProcedure
    .input(z.object({ key: z.string().max(160), body: z.string().max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const screened = screenText(input.body, DEBATE_CLAIM_MAX);
      if (!screened.ok) fail(screened.error);
      const held = (await positionsFor([userId])).get(userId);
      if (!held?.clashes.some((clash) => clash.key === input.key))
        fail("claim_unavailable", "NOT_FOUND");
      await db
        .insert(DebateExplanation)
        .values({ userId, clashKey: input.key, body: screened.body })
        .onConflictDoUpdate({
          target: [DebateExplanation.userId, DebateExplanation.clashKey],
          set: { body: screened.body },
        });
      return { success: true };
    }),

  /**
   * Erases the account and everything attached to it. Left open even when
   * debates are closed, so switching them off never traps an account.
   */
  deleteAccount: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const email = ctx.session.user.email;
    await db.transaction(async (tx) => {
      await tx
        .update(DebateClaim)
        .set({
          body: "",
          quote: null,
          sourceUrl: null,
          attachment: null,
          deletedAt: new Date(),
        })
        .where(eq(DebateClaim.authorId, userId));
      await tx.delete(SavedArticle).where(eq(SavedArticle.userId, userId));
      await tx.delete(UserPreference).where(eq(UserPreference.userId, userId));
      await tx.delete(UserSettings).where(eq(UserSettings.userId, userId));
      await tx.delete(BlockedContent).where(eq(BlockedContent.userId, userId));
      await tx
        .update(PushDevice)
        .set({ userId: null })
        .where(eq(PushDevice.userId, userId));
      await tx
        .delete(verification)
        .where(
          ilike(
            verification.identifier,
            `%${email.replace(/[%_\\]/g, "\\$&")}`,
          ),
        );
      // Sessions, the profile, positions, answers, reports and blocks cascade.
      await tx.delete(user).where(eq(user.id, userId));
    });
    return { success: true };
  }),
} satisfies TRPCRouterRecord;
