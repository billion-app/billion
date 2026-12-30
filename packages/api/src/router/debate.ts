import type { TRPCRouterRecord } from "@trpc/server";
import { z } from "zod/v4";

import {
  argumentInputSchema,
  changeMindInputSchema,
  DebateMascotSchema,
  FRAMEWORKS,
  MAX_POST_CHARS,
  MAX_STEPS,
  POST_KINDS,
  profileSettingsInputSchema,
  quotedWordsSchema,
  respondInputSchema,
  reviewInputSchema,
} from "@acme/validators";

import { llm } from "../lib/ai-provider";
import {
  llmAdvisoryModel,
  llmGuideSplitter,
  llmStepSplitter,
} from "../lib/debate/ai";
import * as blocks from "../lib/debate/blocks";
import {
  uploadScreenshot,
  uploadScreenshotInputSchema,
} from "../lib/debate/evidence-files";
import * as moderation from "../lib/debate/moderation";
import * as reads from "../lib/debate/reads";
import { debateError } from "../lib/debate/rules";
import { blockedBy, loadViewer } from "../lib/debate/store";
import { debateTopics } from "../lib/debate/topics";
import { DEBATE_PAGE, DEBATE_PAGE_MAX } from "../lib/debate/views";
import * as writes from "../lib/debate/writes";
import { localModel } from "../lib/local-model";
import { protectedProcedure, publicProcedure } from "../trpc";

const splitter = llm ? llmStepSplitter(llm) : null;
// A guide splits once per wording, so it runs on the free local model when there is one.
const guideModel = localModel ?? llm;
const guides = guideModel ? llmGuideSplitter(guideModel) : null;
// Advice runs only on the owner's local model, so a post costs no model fees.
const advisory = localModel ? llmAdvisoryModel(localModel) : null;
const gate = { advisory };

interface SessionCtx {
  session: { user: { id: string; name: string } } | null;
}
const viewerOf = (ctx: SessionCtx) => loadViewer(ctx.session?.user.id ?? null);
const writerOf = async (ctx: { session: { user: { id: string } } }) => ({
  ...(await loadViewer(ctx.session.user.id)),
  userId: ctx.session.user.id,
});

/** Only people an operator granted moderation to; see `debate-moderator` CLI. */
const moderatorProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (!(await moderation.isModerator(ctx.session.user.id)))
    throw debateError("NOT_MODERATOR");
  return next();
});

const measureNumber = z.string().regex(/^\d+[A-Z]?$/);
const postId = z.object({ postId: z.uuid() });
/** How many arguments to return; the app asks for more as the reader scrolls. */
const limit = z.number().int().min(1).max(DEBATE_PAGE_MAX).default(DEBATE_PAGE);

/**
 * The Trillion debate. Reads are public and viewer-aware; every write rule is
 * enforced here, never only in the app.
 */
export const debateRouter = {
  forCrux: publicProcedure
    .input(
      z.object({
        number: measureNumber,
        cruxId: z
          .string()
          .regex(/^[a-z0-9-]+$/)
          .max(80),
        electionDate: z.iso.date().optional(),
        limit,
      }),
    )
    .query(async ({ ctx, input }) =>
      reads.forCrux(input, await viewerOf(ctx), guides),
    ),

  /** A bill's debate, created on first open. Yes argues for the bill. */
  forBill: publicProcedure
    .input(z.object({ billId: z.uuid(), limit }))
    .query(async ({ ctx, input }) => reads.forBill(input, await viewerOf(ctx))),

  /** The argument count a bill's reader shows; creates nothing. */
  billArguments: publicProcedure
    .input(z.object({ billId: z.uuid() }))
    .query(({ input }) => reads.billArguments(input.billId)),

  /** Bill debates with arguments, most recently argued first, for a list of debates. */
  billDebates: publicProcedure
    .input(
      z.object({
        cursor: z.string().max(100).regex(reads.BILL_DEBATES_CURSOR).optional(),
        limit: z.number().int().min(1).max(50).default(20),
      }),
    )
    .query(({ input }) => reads.billDebates(input)),

  forFramework: publicProcedure
    .input(z.object({ framework: z.enum(FRAMEWORKS), limit }))
    .query(async ({ ctx, input }) =>
      reads.forFramework(input.framework, await viewerOf(ctx), input.limit),
    ),

  get: publicProcedure
    .input(z.object({ id: z.uuid(), limit }))
    .query(async ({ ctx, input }) =>
      reads.getDebate(input.id, await viewerOf(ctx), input.limit, guides),
    ),

  thread: publicProcedure.input(postId).query(async ({ ctx, input }) => ({
    ...(await reads.thread(input.postId, await viewerOf(ctx))),
    /** Without a model, an official argument has no steps to offer. */
    stepsOffered: splitter !== null,
  })),

  steps: publicProcedure
    .input(postId)
    .query(async ({ ctx, input }) =>
      reads.steps(input.postId, await viewerOf(ctx), splitter),
    ),

  stepThread: publicProcedure
    .input(z.object({ stepId: z.uuid() }))
    .query(async ({ ctx, input }) =>
      reads.stepThread(input.stepId, await viewerOf(ctx)),
    ),

  why: publicProcedure
    .input(postId)
    .query(async ({ ctx, input }) =>
      reads.why(input.postId, await viewerOf(ctx)),
    ),

  topics: publicProcedure.query(async ({ ctx }) =>
    debateTopics(
      ctx.session ? await blockedBy(ctx.session.user.id) : new Set(),
    ),
  ),

  viewer: publicProcedure.query(({ ctx }) =>
    reads.viewerSummary(ctx.session?.user ?? null),
  ),

  /** Reported posts waiting for a moderator, most urgent first. */
  moderationQueue: moderatorProcedure
    .input(z.object({ cursor: z.number().int().min(0).default(0) }))
    .query(({ input }) => moderation.queue(input.cursor)),

  /** Remove can also suspend the post's author from writing. */
  moderate: moderatorProcedure
    .input(
      z.object({
        postId: z.uuid(),
        outcome: z.enum(["keep", "remove"]),
        suspend: z.boolean().optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      moderation.decide(input, ctx.session.user.id),
    ),

  inbox: protectedProcedure.query(async ({ ctx }) =>
    reads.inbox(await writerOf(ctx)),
  ),

  profile: publicProcedure
    .input(z.object({ userId: z.string().min(1).max(200) }))
    .query(async ({ ctx, input }) =>
      reads.profile(input.userId, await viewerOf(ctx)),
    ),

  profileSettings: protectedProcedure.query(({ ctx }) =>
    reads.profileSettings(ctx.session.user.id),
  ),

  setProfileSettings: protectedProcedure
    .input(profileSettingsInputSchema)
    .mutation(({ ctx, input }) =>
      reads.setProfileSettings(ctx.session.user.id, input),
    ),

  setMascot: protectedProcedure
    .input(z.object({ mascot: DebateMascotSchema.nullable() }))
    .mutation(({ ctx, input }) =>
      reads.setMascot(ctx.session.user.id, input.mascot),
    ),

  map: publicProcedure
    .input(z.object({ debateId: z.uuid() }))
    .query(async ({ ctx, input }) =>
      reads.map(input.debateId, await viewerOf(ctx)),
    ),

  position: protectedProcedure
    .input(z.object({ postId: z.uuid(), holds: z.boolean().nullable() }))
    .mutation(async ({ ctx, input }) =>
      writes.position(input, await writerOf(ctx), advisory),
    ),

  starters: publicProcedure.query(() => reads.starterDebates()),

  searchDebates: publicProcedure
    .input(z.object({ q: z.string().max(200) }))
    .query(({ input }) => reads.searchDebates(input.q)),

  sourcePassages: publicProcedure
    .input(z.object({ debateId: z.uuid(), q: z.string().max(200).optional() }))
    .query(({ input }) => reads.debatePassages(input.debateId, input.q)),

  postArgument: protectedProcedure
    .input(argumentInputSchema)
    .mutation(async ({ ctx, input }) =>
      writes.postArgument(input, await writerOf(ctx), { gate }),
    ),

  respond: protectedProcedure
    .input(respondInputSchema)
    .mutation(async ({ ctx, input }) =>
      writes.respond(input, await writerOf(ctx), { gate }),
    ),

  /** After posting: a private prompt if the new post contradicts what the writer holds. */
  clashAfterPost: protectedProcedure
    .input(postId)
    .mutation(async ({ ctx, input }) =>
      writes.clashAfterPost(input.postId, await writerOf(ctx), advisory),
    ),

  concede: protectedProcedure
    .input(z.object({ requestId: z.uuid() }))
    .mutation(async ({ ctx, input }) =>
      writes.concede(input, await writerOf(ctx)),
    ),

  changeMind: protectedProcedure
    .input(changeMindInputSchema)
    .mutation(async ({ ctx, input }) =>
      writes.changeMind(input, await writerOf(ctx)),
    ),

  review: protectedProcedure
    .input(reviewInputSchema)
    .mutation(async ({ ctx, input }) =>
      writes.review(input, await writerOf(ctx)),
    ),

  report: protectedProcedure
    .input(
      z.object({
        postId: z.uuid(),
        reason: z.enum(["abuse", "private_info", "spam", "other"]),
        note: z.string().trim().min(5).max(1000).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) =>
      writes.report(input, await writerOf(ctx)),
    ),

  /** Private: the blocked person is never told. */
  block: protectedProcedure
    .input(z.object({ userId: z.string().min(1).max(200) }))
    .mutation(({ ctx, input }) =>
      blocks.block(ctx.session.user.id, input.userId),
    ),

  unblock: protectedProcedure
    .input(z.object({ userId: z.string().min(1).max(200) }))
    .mutation(({ ctx, input }) =>
      blocks.unblock(ctx.session.user.id, input.userId),
    ),

  blockedPeople: protectedProcedure.query(({ ctx }) =>
    blocks.blockedPeople(ctx.session.user.id),
  ),

  remove: protectedProcedure
    .input(postId)
    .mutation(async ({ ctx, input }) =>
      writes.remove(input.postId, await writerOf(ctx)),
    ),

  suggest: protectedProcedure
    .input(
      z.object({
        debateId: z.uuid(),
        targetPostId: z.uuid().optional(),
        targetStepId: z.uuid().optional(),
        verb: z.enum(POST_KINDS),
        body: z.string().trim().min(2).max(1200),
        quote: quotedWordsSchema.optional(),
        sourceText: z.string().trim().min(8).max(600).optional(),
        argumentSteps: z
          .array(z.string().trim().max(MAX_POST_CHARS))
          .max(MAX_STEPS)
          .optional(),
      }),
    )
    .mutation(async ({ ctx, input }) =>
      writes.suggest(input, await writerOf(ctx), advisory),
    ),

  /** A screenshot of a quoted passage, resized on the device first. */
  uploadScreenshot: protectedProcedure
    .input(uploadScreenshotInputSchema)
    .mutation(({ ctx, input }) => uploadScreenshot(input, ctx.session.user.id)),
} satisfies TRPCRouterRecord;
