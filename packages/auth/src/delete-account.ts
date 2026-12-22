import type { db } from "@acme/db/client";
import { eq, inArray, like, or, sql } from "@acme/db";
import {
  BlockedContent,
  CandidateResearchEditor,
  DebatePost,
  DebateStep,
  PushDevice,
  rateLimit,
  SavedArticle,
  user,
  UserPreference,
  UserSettings,
  verification,
} from "@acme/db/schema";

import { emailCodeLimitKey } from "./email-code";

type Database = typeof db;

/**
 * Erases what a person wrote and saved, and deletes their user row, in one
 * transaction. Rows with a foreign key to the user (sessions, accounts,
 * passkeys, reviews, mind changes, reports, the skills check) go with it by cascade.
 * Their email goes with the user row; its unused codes and send count go too.
 *
 * A post that someone else has answered, at any depth, stays in the thread
 * as a wordless placeholder with no author, so other people's replies keep
 * their place. Every other post of theirs is deleted. Running it twice
 * leaves the same state.
 *
 * The user row is locked first. A post insert locks that row too (its
 * foreign key), so a post being written now is committed before the erase
 * reads, and one written later fails. Otherwise a post could land between
 * the erase and the delete, have its author set null, and break
 * `debate_post_shape`. Better Auth deletes the user after `beforeDelete`
 * in a separate query and offers no shared transaction, so the delete
 * happens here and its own delete finds nothing left.
 */
export async function deleteAccount(database: Database, userId: string) {
  await database.transaction(async (tx) => {
    const locked = await tx.execute<{ email: string }>(
      sql`select email from "user" where id = ${userId} for update`,
    );
    const email = locked.rows[0]?.email;
    const answered = await tx.execute<{ id: string }>(sql`
      with recursive thread as (
        select id as root, id from debate_post where author_id = ${userId}
        union all
        select thread.root, reply.id
        from debate_post reply
        join thread on reply.parent_id = thread.id
      )
      select distinct thread.root as id
      from thread
      join debate_post post on post.id = thread.id
      where post.author_id is distinct from ${userId}
    `);
    const answeredIds = answered.rows.map((row) => row.id);

    if (answeredIds.length > 0) {
      await tx
        .delete(DebateStep)
        .where(inArray(DebateStep.postId, answeredIds));
      await tx
        .update(DebatePost)
        .set({
          authorId: null,
          body: "",
          quote: null,
          source: null,
          framework: null,
          flags: [],
          removedAt: sql`coalesce(${DebatePost.removedAt}, now())`,
        })
        .where(inArray(DebatePost.id, answeredIds));
    }
    await tx.delete(DebatePost).where(eq(DebatePost.authorId, userId));

    await tx.delete(SavedArticle).where(eq(SavedArticle.userId, userId));
    await tx.delete(UserPreference).where(eq(UserPreference.userId, userId));
    await tx.delete(BlockedContent).where(eq(BlockedContent.userId, userId));
    await tx.delete(UserSettings).where(eq(UserSettings.userId, userId));
    await tx
      .delete(CandidateResearchEditor)
      .where(eq(CandidateResearchEditor.userId, userId));
    await tx
      .update(PushDevice)
      .set({ userId: null })
      .where(eq(PushDevice.userId, userId));
    if (email) {
      await tx
        .delete(verification)
        .where(
          or(
            eq(verification.identifier, `sign-in-otp-${email.toLowerCase()}`),
            like(verification.identifier, `change-email-otp-${userId}:%`),
          ),
        );
      await tx
        .delete(rateLimit)
        .where(eq(rateLimit.key, emailCodeLimitKey(email)));
    }
    await tx.delete(user).where(eq(user.id, userId));
  });
}
