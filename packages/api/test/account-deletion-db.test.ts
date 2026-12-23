import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { eq, inArray } from "@acme/db";
import {
  Debate,
  DebateMindChange,
  DebatePost,
  DebateScreenshot,
  DebateStep,
  rateLimit,
  SavedArticle,
  user,
  verification,
} from "@acme/db/schema";

void test(
  "deleting an account erases its words and email but keeps the replies others wrote",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();
    const { db } = await import("@acme/db/client");
    const { initAuth } = await import("@acme/auth");
    const { emailCodeLimitKey } = await import("@acme/auth/email-code");

    const auth = initAuth({
      baseUrl: "http://localhost:3000",
      productionUrl: "http://localhost:3000",
      secret: "account-deletion-test-secret-account-deletion",
      providers: {
        passkey: null,
        apple: null,
        emailCode: () => Promise.resolve(),
        devPasswordLogin: true,
      },
    });

    const signUp = async (name: string) => {
      const email = `${randomUUID()}@example.test`;
      const { headers, response } = await auth.api.signUpEmail({
        body: {
          name,
          email,
          password: "correct horse battery",
        },
        returnHeaders: true,
      });
      const cookie = headers.get("set-cookie")?.split(";")[0];
      assert.ok(cookie);
      return { id: response.user.id, cookie, email };
    };
    const leaving = await signUp("Leaving Person");
    const staying = await signUp("Staying Person");
    const racing = await signUp("Racing Person");

    const [debate] = await db
      .insert(Debate)
      .values({
        kind: "measure",
        question: "Should the test pass?",
        electionDate: "2099-01-01",
        measureNumber: "T",
        cruxId: randomUUID(),
      })
      .returning();
    assert.ok(debate);
    t.after(async () => {
      await db.delete(Debate).where(eq(Debate.id, debate.id));
      await db
        .delete(user)
        .where(inArray(user.id, [leaving.id, staying.id, racing.id]));
    });

    const post = async (
      authorId: string,
      body: string,
      parentId: string | null = null,
    ) => {
      const [row] = await db
        .insert(DebatePost)
        .values({
          debateId: debate.id,
          kind: parentId ? "challenge" : "argument",
          authorId,
          parentId,
          body,
          side: parentId ? null : "yes",
          flags: [
            {
              fallacy: "hasty_generalization",
              words: "my county",
              line: "One county can't show what most cities do.",
              reason: `${body}: my county is the biggest one.`,
            },
          ],
        })
        .returning();
      assert.ok(row);
      return row.id;
    };

    const answered = await post(leaving.id, "Leaving's answered argument");
    const challenge = await post(staying.id, "Staying's challenge", answered);
    const lonely = await post(leaving.id, "Leaving's lonely argument");
    const selfReply = await post(leaving.id, "Leaving answers self", lonely);
    const deep = await post(leaving.id, "Leaving's deep argument");
    const deepReply = await post(leaving.id, "Leaving's reply", deep);
    const deepAnswer = await post(staying.id, "Staying answers", deepReply);
    const stayingArgument = await post(staying.id, "Staying's argument");

    await db.insert(DebateStep).values({
      postId: answered,
      position: 0,
      text: "Leaving's own step",
      wordedBy: "author",
    });
    await db.insert(DebateMindChange).values([
      {
        userId: leaving.id,
        postId: stayingArgument,
        parts: [],
        changerChecked: false,
      },
      { userId: staying.id, postId: answered, parts: [], changerChecked: true },
    ]);
    await db.insert(SavedArticle).values({
      userId: leaving.id,
      contentId: randomUUID(),
      contentType: "bill",
    });

    await db.insert(DebateScreenshot).values(
      [leaving.id, staying.id].map((ownerId) => ({
        ownerId,
        contentType: "image/jpeg" as const,
        byteSize: 3,
        data: Buffer.from([0xff, 0xd8, 0xff]),
      })),
    );

    await auth.api.sendVerificationOTP({
      body: { email: leaving.email, type: "sign-in" },
    });
    const codeRows = () =>
      db
        .select({ id: verification.id })
        .from(verification)
        .where(eq(verification.identifier, `sign-in-otp-${leaving.email}`));
    const sendCount = () =>
      db
        .select({ id: rateLimit.id })
        .from(rateLimit)
        .where(eq(rateLimit.key, emailCodeLimitKey(leaving.email)));
    assert.equal((await codeRows()).length, 1);
    assert.equal((await sendCount()).length, 1);

    const result = await auth.api.deleteUser({
      body: {},
      headers: new Headers({ cookie: leaving.cookie }),
    });
    assert.equal(result.success, true);

    const posts = await db
      .select()
      .from(DebatePost)
      .where(eq(DebatePost.debateId, debate.id));
    const byId = new Map(posts.map((row) => [row.id, row]));

    for (const id of [answered, deep, deepReply]) {
      const placeholder = byId.get(id);
      assert.ok(placeholder, "an answered post keeps its place");
      assert.equal(placeholder.authorId, null);
      assert.equal(placeholder.official, null);
      assert.equal(placeholder.body, "");
      assert.deepEqual(
        placeholder.flags,
        [],
        "the writer's flag answers go too",
      );
      assert.ok(placeholder.removedAt);
    }
    assert.equal(byId.has(lonely), false, "an unanswered post is deleted");
    assert.equal(byId.has(selfReply), false);
    for (const id of [challenge, deepAnswer, stayingArgument]) {
      assert.equal(byId.get(id)?.authorId, staying.id, "others' posts stay");
    }

    const screenshots = await db
      .select({ ownerId: DebateScreenshot.ownerId })
      .from(DebateScreenshot)
      .where(inArray(DebateScreenshot.ownerId, [leaving.id, staying.id]));
    assert.deepEqual(
      screenshots,
      [{ ownerId: staying.id }],
      "a deleted account's screenshots go with it",
    );

    const steps = await db
      .select()
      .from(DebateStep)
      .where(eq(DebateStep.postId, answered));
    assert.deepEqual(steps, []);
    const mindChanges = await db
      .select({ userId: DebateMindChange.userId })
      .from(DebateMindChange)
      .where(inArray(DebateMindChange.postId, [answered, stayingArgument]));
    assert.deepEqual(mindChanges, [{ userId: staying.id }]);
    assert.deepEqual(
      await db
        .select()
        .from(SavedArticle)
        .where(eq(SavedArticle.userId, leaving.id)),
      [],
    );
    assert.deepEqual(
      await db.select().from(user).where(eq(user.id, leaving.id)),
      [],
    );
    assert.deepEqual(
      await db.select().from(user).where(eq(user.email, leaving.email)),
      [],
      "the email goes with the account",
    );
    assert.deepEqual(await codeRows(), [], "so does a code sent to it");
    assert.deepEqual(await sendCount(), [], "and its send count");

    // A post written while the account is being deleted: its transaction
    // holds a lock on the user row until it commits, mid-deletion.
    let commitPost = () => undefined as void;
    const held = new Promise<void>((resolve) => {
      commitPost = resolve;
    });
    let inserted = () => undefined as void;
    const written = new Promise<void>((resolve) => {
      inserted = resolve;
    });
    const racingPost = db.transaction(async (tx) => {
      await tx.insert(DebatePost).values({
        debateId: debate.id,
        kind: "argument",
        authorId: racing.id,
        body: "Written during deletion",
        side: "yes",
      });
      inserted();
      await held;
    });
    await written;
    const deleting = auth.api.deleteUser({
      body: {},
      headers: new Headers({ cookie: racing.cookie }),
    });
    await new Promise((resolve) => setTimeout(resolve, 200));
    commitPost();
    await racingPost;
    assert.equal((await deleting).success, true);
    assert.deepEqual(
      await db
        .select({ id: DebatePost.id })
        .from(DebatePost)
        .where(eq(DebatePost.body, "Written during deletion")),
      [],
      "a post written mid-deletion is erased with the rest",
    );
    assert.deepEqual(
      await db.select().from(user).where(eq(user.id, racing.id)),
      [],
    );
  },
);
