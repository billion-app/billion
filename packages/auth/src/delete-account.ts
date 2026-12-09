import type { db } from "@acme/db/client";
import { eq, inArray, sql } from "@acme/db";
import {
  BlockedContent,
  CandidateResearchEditor,
  DebatePost,
  DebateStep,
  PushDevice,
  SavedArticle,
  UserPreference,
  UserSettings,
} from "@acme/db/schema";

type Database = typeof db;

/**
 * Erases what a person wrote and saved before their user row is deleted.
 * Rows with a foreign key to the user (sessions, accounts, reviews, mind
 * changes, reports, the skills check) go with it by cascade.
 *
 * A post that someone else has answered, at any depth, stays in the thread
 * as a wordless placeholder with no author, so other people's replies keep
 * their place. Every other post of theirs is deleted. Running it twice
 * leaves the same state.
 */
export async function eraseAccountData(database: Database, userId: string) {
  await database.transaction(async (tx) => {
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
  });
}
