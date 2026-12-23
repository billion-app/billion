/**
 * Blocking in the debate. A block is private: the blocked person is never
 * told and nothing they see changes. The blocker stops seeing the blocked
 * person's posts and replies anywhere the debate shows them (see `removed`
 * in views.ts, and `owedRequests` and `profile` in reads.ts).
 */
import { and, desc, eq } from "@acme/db";
import { db } from "@acme/db/client";
import { DebateBlock, DebateProfile, user } from "@acme/db/schema";
import { DebateMascotSchema, publicName } from "@acme/validators";

import { debateError } from "./rules";

/** Billion's and the guides' posts have no author, so only people can be blocked. */
export async function block(blockerId: string, blockedId: string) {
  if (blockerId === blockedId) throw debateError("OWN_POST");
  const [person] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, blockedId));
  if (!person) throw debateError("NOT_FOUND");
  await db
    .insert(DebateBlock)
    .values({ blockerId, blockedId })
    .onConflictDoNothing();
  return { blocked: true as const };
}

export async function unblock(blockerId: string, blockedId: string) {
  await db
    .delete(DebateBlock)
    .where(
      and(
        eq(DebateBlock.blockerId, blockerId),
        eq(DebateBlock.blockedId, blockedId),
      ),
    );
  return { blocked: false as const };
}

/** The people `blockerId` blocked, most recent first, for Settings. */
export async function blockedPeople(blockerId: string) {
  const rows = await db
    .select({
      id: DebateBlock.blockedId,
      name: user.name,
      mascot: DebateProfile.mascot,
      blockedAt: DebateBlock.createdAt,
    })
    .from(DebateBlock)
    .innerJoin(user, eq(user.id, DebateBlock.blockedId))
    .leftJoin(DebateProfile, eq(DebateProfile.userId, DebateBlock.blockedId))
    .where(eq(DebateBlock.blockerId, blockerId))
    .orderBy(desc(DebateBlock.createdAt));
  return rows.map((r) => ({
    id: r.id,
    name: publicName(r.name),
    mascot: DebateMascotSchema.safeParse(r.mascot).data ?? null,
    blockedAt: r.blockedAt,
  }));
}
