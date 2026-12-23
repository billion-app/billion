import "server-only";

import { cache } from "react";
import { TRPCError } from "@trpc/server";

import { createCaller } from "@acme/api";
import { db } from "@acme/db/client";

import type { SharedDebate } from "./debate-copy";
import { auth } from "~/auth/server";
import { debateIdFromSegment } from "./debate-copy";

/**
 * Like the `/b/` page, a shared debate is public and the same for everyone,
 * so it reads with no session: a link preview never pays for a session
 * lookup, and nothing viewer-specific can leak into a cached page.
 */
const caller = createCaller({ authApi: auth.api, session: null, db });

/** The debate a share URL names, or `null` when there isn't one. */
export const getSharedDebate = cache(
  async (segment: string): Promise<SharedDebate | null> => {
    const id = debateIdFromSegment(segment);
    if (!id) return null;
    try {
      return await caller.debate.get({ id });
    } catch (error) {
      if (error instanceof TRPCError && error.code === "NOT_FOUND") return null;
      throw error;
    }
  },
);
