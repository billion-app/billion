import type { TRPCRouterRecord } from "@trpc/server";
import { TRPCError } from "@trpc/server";
import { z } from "zod/v4";

import type { PuzzleStreak } from "@acme/validators";
import { FRAMEWORKS, MAX_POST_CHARS } from "@acme/validators";

import type { PuzzleCheck } from "../lib/skills-check/puzzle";
import type { SkillsCheckDeps } from "../lib/skills-check/service";
import { CHECK_LANGUAGES } from "../lib/skills-check/bank";
import { defaultGrader } from "../lib/skills-check/grader";
import {
  checkPuzzle,
  publicPuzzle,
  PUZZLE_TRIES,
  puzzleDate,
} from "../lib/skills-check/puzzle";
import { checkMyPuzzle, myPuzzle } from "../lib/skills-check/puzzle-service";
import {
  answerLesson,
  answerQuestion,
  finishSitting,
  getStatus,
  publicLessons,
  startSitting,
} from "../lib/skills-check/service";
import { protectedProcedure, publicProcedure } from "../trpc";

const language = z.enum(CHECK_LANGUAGES);

const deps = (ctx: { db: SkillsCheckDeps["db"] }): SkillsCheckDeps => ({
  db: ctx.db,
  grader: defaultGrader,
});

/** The skills check that unlocks challenging, backing up and arguing. */
export const skillsCheckRouter = {
  lessons: publicProcedure
    .input(z.object({ language }))
    .query(({ input }) => publicLessons(input.language)),

  status: protectedProcedure.query(({ ctx }) =>
    getStatus(deps(ctx), ctx.session.user.id),
  ),

  answerLesson: protectedProcedure
    .input(
      z.object({
        lessonId: z.string().min(1).max(64),
        optionId: z.string().min(1).max(64),
      }),
    )
    .mutation(({ ctx, input }) =>
      answerLesson(deps(ctx), ctx.session.user.id, input),
    ),

  start: protectedProcedure
    .input(z.object({ mode: z.enum(["full", "retry"]), language }))
    .mutation(({ ctx, input }) =>
      startSitting(deps(ctx), ctx.session.user.id, input),
    ),

  answer: protectedProcedure
    .input(
      z.object({
        attemptId: z.uuid(),
        questionId: z.string().min(1).max(64),
        choiceId: z.string().min(1).max(64).optional(),
        text: z.string().max(MAX_POST_CHARS).optional(),
        framework: z.enum(FRAMEWORKS).optional(),
        language,
      }),
    )
    .mutation(({ ctx, input }) =>
      answerQuestion(deps(ctx), ctx.session.user.id, input),
    ),

  finish: protectedProcedure
    .input(z.object({ attemptId: z.uuid(), language }))
    .mutation(({ ctx, input }) =>
      finishSitting(deps(ctx), ctx.session.user.id, input),
    ),
} satisfies TRPCRouterRecord;

type MaybePromise<T> = T | Promise<T>;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The daily missing-step puzzle. Playing needs no account. A signed-in person
 * has their tries counted and their streak kept here; a signed-out one is
 * graded the same way but counted on their device.
 */
export const puzzleRouter = {
  today: publicProcedure
    .input(z.object({ language }))
    .query(({ input }) => publicPuzzle(puzzleDate(new Date()), input.language)),

  /** Where today stands for the signed-in person; null when signed out. */
  mine: publicProcedure
    .input(z.object({ language }))
    .query(({ ctx, input }) =>
      ctx.session?.user
        ? myPuzzle(
            ctx.db,
            ctx.session.user.id,
            puzzleDate(new Date()),
            input.language,
          )
        : null,
    ),

  check: publicProcedure
    .input(
      z.object({
        date: z.iso.date(),
        choiceId: z.string().min(1).max(64),
        try: z.number().int().min(1).max(PUZZLE_TRIES),
        language,
      }),
    )
    .mutation(
      ({
        ctx,
        input,
      }): MaybePromise<PuzzleCheck & { streak: PuzzleStreak | null }> => {
        const today = puzzleDate(new Date());
        // A day ahead covers time zones east of the puzzle's clock.
        if (input.date > puzzleDate(new Date(Date.now() + DAY_MS))) {
          throw new TRPCError({ code: "BAD_REQUEST" });
        }
        // Only today is recorded, so an old day can't be played later to
        // extend a streak.
        if (ctx.session?.user && input.date === today) {
          return checkMyPuzzle(
            ctx.db,
            ctx.session.user.id,
            today,
            input.choiceId,
            input.language,
          );
        }
        return {
          ...checkPuzzle(input.date, input.choiceId, input.try, input.language),
          streak: null,
        };
      },
    ),
} satisfies TRPCRouterRecord;
