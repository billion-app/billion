import type { TRPCRouterRecord } from "@trpc/server";

import { resolveAuthProviders, signInMethods } from "@acme/auth/providers";

import { protectedProcedure, publicProcedure } from "../trpc";

export const authRouter = {
  getSession: publicProcedure.query(({ ctx }) => {
    return ctx.session;
  }),
  /** The sign-in buttons the app may show: only methods this server will accept. */
  methods: publicProcedure.query(() => {
    return signInMethods(resolveAuthProviders(process.env));
  }),
  getSecretMessage: protectedProcedure.query(() => {
    return "you can see this secret message!";
  }),
} satisfies TRPCRouterRecord;
