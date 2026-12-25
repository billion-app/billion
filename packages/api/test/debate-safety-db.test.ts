import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

void test(
  "blocking hides a person from the blocker, and a suspended account can only read",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();

    const { inArray } = await import("@acme/db");
    const { db } = await import("@acme/db/client");
    const { Bill, DebateModerator, DebateProfile, user } =
      await import("@acme/db/schema");
    const { createCaller } = await import("../src/root");
    const moderation = await import("../src/lib/debate/moderation");

    const billIds: string[] = [];
    const userIds: string[] = [];
    t.after(async () => {
      await db.delete(Bill).where(inArray(Bill.id, billIds));
      await db.delete(user).where(inArray(user.id, userIds));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    const member = async (name: string) => {
      const id = `debate-test-${randomUUID()}`;
      userIds.push(id);
      await db.insert(user).values({
        id,
        name,
        email: `${id}@example.test`,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await db.insert(DebateProfile).values({
        userId: id,
        stats: {
          karma: true,
          mindsChanged: true,
          ownMindChanges: true,
          wellArgued: true,
          frameworks: true,
        },
        checkPassedAt: new Date(),
      });
      return {
        id,
        api: createCaller({
          authApi: { getSession: () => Promise.resolve(null) },
          session: { user: { id, name } } as never,
          db,
        }),
      };
    };
    const rejectsWith = (promise: Promise<unknown>, code: string) =>
      assert.rejects(promise, (e: Error) => {
        assert.equal(e.message, code);
        return true;
      });

    const billId = randomUUID();
    billIds.push(billId);
    await db.insert(Bill).values({
      id: billId,
      title: "To repair bridges, and for other purposes.",
      billNumber: `H.R. ${Math.floor(Math.random() * 90000) + 10000}`,
      contentHash: "h",
      sourceWebsite: "congress.gov",
      url: `https://example.org/bill/${billId}`,
    });

    const ana = await member("Ana Ruiz");
    const ben = await member("Ben Ortiz");
    const cy = await member("Cy Wong");
    const debate = await ana.api.debate.forBill({ billId });
    const argue = (who: typeof ana, side: "yes" | "no", body: string) =>
      who.api.debate.postArgument({
        debateId: debate.id,
        side,
        body,
        steps: [],
      });
    const anaArg = await argue(
      ana,
      "yes",
      "Old bridges cost more to patch every year than to rebuild once.",
    );
    const benArg = await argue(
      ben,
      "no",
      "States already have bridge money they have not spent yet.",
    );
    const benLone = await argue(
      ben,
      "no",
      "Federal rules add years before any repair can start.",
    );
    const words = "Old bridges cost more";
    const benChallenge = await ben.api.debate.respond({
      targetPostId: anaArg.id,
      verb: "challenge",
      quote: { start: 0, end: words.length, text: words },
      body: "Rebuilding costs far more up front than a patch does.",
    });
    const cyReply = await cy.api.debate.respond({
      targetPostId: benArg.id,
      verb: "challenge",
      quote: { start: 0, end: 6, text: "States" },
      body: "Most states spent theirs on roads, not on bridges.",
    });

    const argumentsSeenBy = async (who: typeof ana) =>
      (await who.api.debate.get({ id: debate.id })).arguments;

    await t.test("before a block, everyone sees everyone", async () => {
      const seen = await argumentsSeenBy(ana);
      assert.ok(seen.some((a) => a.id === benLone.id));
      assert.equal((await ana.api.debate.viewer()).owedCount, 1);
    });

    await t.test(
      "a block hides the person's posts from the blocker everywhere",
      async () => {
        await ana.api.debate.block({ userId: ben.id });

        const seen = await argumentsSeenBy(ana);
        assert.equal(
          seen.find((a) => a.id === benLone.id),
          undefined,
          "a post with no replies leaves the list",
        );
        const withReplies = seen.find((a) => a.id === benArg.id);
        assert.ok(withReplies, "a post others answered stays as a placeholder");
        assert.equal(withReplies.removed, true);
        assert.equal(withReplies.body, "");
        assert.deepEqual(withReplies.author, { kind: "blocked" });

        const thread = await ana.api.debate.thread({ postId: anaArg.id });
        assert.ok(!thread.replies.some((r) => r.id === benChallenge.id));
        const cyThread = await ana.api.debate.thread({ postId: benArg.id });
        assert.deepEqual(
          cyThread.replies.map((r) => r.id),
          [cyReply.id],
          "other people's replies under it stay readable",
        );

        const map = await ana.api.debate.map({ debateId: debate.id });
        assert.ok(
          map
            .filter((n) => n.id === benArg.id || n.id === benChallenge.id)
            .every((n) => n.removed && n.author.kind === "blocked"),
        );
        assert.ok(!map.some((n) => n.id === benLone.id));

        assert.equal((await ana.api.debate.viewer()).owedCount, 0);
        assert.deepEqual((await ana.api.debate.inbox()).owed, []);

        const topic = (await ana.api.debate.topics()).find(
          (row) => row.open.kind === "debate" && row.open.id === debate.id,
        );
        assert.ok(topic);
        assert.ok(!topic.people.some((p) => p.id === ben.id));

        const profile = await ana.api.debate.profile({ userId: ben.id });
        assert.equal(profile.blockedByYou, true);
        assert.deepEqual(profile.recent.posts, []);

        assert.deepEqual(
          (await ana.api.debate.blockedPeople()).map((p) => [p.id, p.name]),
          [[ben.id, "Ben O."]],
        );
      },
    );

    await t.test(
      "a post that changed your mind goes from your profile once you block its writer",
      async () => {
        await cy.api.debate.changeMind({
          postId: benArg.id,
          parts: [{ type: "sentence", index: 0 }],
        });
        const changesSeenBy = async (who: typeof ana) =>
          (await who.api.debate.profile({ userId: cy.id })).recent.mindChanges;
        assert.equal((await changesSeenBy(cy)).length, 1);
        assert.deepEqual(await changesSeenBy(ana), [], "ana blocked ben");
      },
    );

    await t.test(
      "nobody else's view changes, and the blocked person is not told",
      async () => {
        assert.ok((await argumentsSeenBy(cy)).some((a) => a.id === benLone.id));
        const own = (await argumentsSeenBy(ben)).find(
          (a) => a.id === benLone.id,
        );
        assert.equal(own?.removed, false);
        assert.equal(
          (await ben.api.debate.profile({ userId: ana.id })).blockedByYou,
          false,
        );
      },
    );

    await t.test(
      "only another person can be blocked, and unblocking restores them",
      async () => {
        await rejectsWith(ana.api.debate.block({ userId: ana.id }), "OWN_POST");
        await rejectsWith(
          ana.api.debate.block({ userId: "nobody-here" }),
          "NOT_FOUND",
        );
        await ana.api.debate.block({ userId: ben.id }); // twice is fine
        await ana.api.debate.unblock({ userId: ben.id });
        assert.ok(
          (await argumentsSeenBy(ana)).some(
            (a) => a.id === benLone.id && !a.removed,
          ),
        );
        assert.deepEqual(await ana.api.debate.blockedPeople(), []);
        assert.equal((await ana.api.debate.viewer()).owedCount, 1);
      },
    );

    await t.test(
      "a moderator can remove a post and suspend its author, who can then only read",
      async () => {
        const mod = await member("Mo Diaz");
        await db
          .insert(DebateModerator)
          .values({ userId: mod.id, grantedBy: "test" });
        await cy.api.debate.report({ postId: benLone.id, reason: "abuse" });
        const queued = (await mod.api.debate.moderationQueue({})).items.find(
          (i) => i.post.id === benLone.id,
        );
        assert.equal(queued?.author.suspended, false);

        const decided = await mod.api.debate.moderate({
          postId: benLone.id,
          outcome: "remove",
          suspend: true,
        });
        assert.deepEqual(decided, {
          outcome: "removed",
          closedReports: 1,
          suspended: true,
        });
        assert.equal((await ben.api.debate.viewer()).suspended, true);

        await rejectsWith(
          argue(ben, "no", "Another try at posting after the suspension."),
          "SUSPENDED",
        );
        await rejectsWith(
          ben.api.debate.respond({
            targetPostId: anaArg.id,
            verb: "challenge",
            quote: { start: 0, end: words.length, text: words },
            body: "Trying to reply while suspended from the debate.",
          }),
          "SUSPENDED",
        );
        await rejectsWith(
          ben.api.debate.report({ postId: anaArg.id, reason: "spam" }),
          "SUSPENDED",
        );
        await rejectsWith(
          ben.api.debate.changeMind({
            postId: anaArg.id,
            parts: [{ type: "sentence", index: 0 }],
          }),
          "SUSPENDED",
        );
        assert.ok(
          (await argumentsSeenBy(ben)).length > 0,
          "a suspended account still reads",
        );
        await ben.api.debate.remove({ postId: benArg.id });

        assert.equal(await moderation.liftSuspension(ben.id), true);
        assert.equal(await moderation.liftSuspension(ben.id), false);
        await argue(ben, "no", "Back again after the suspension was lifted.");
      },
    );

    await t.test("keeping a post never suspends, even when asked", async () => {
      const mod = await member("Mia Diaz");
      await db
        .insert(DebateModerator)
        .values({ userId: mod.id, grantedBy: "test" });
      await cy.api.debate.report({ postId: anaArg.id, reason: "spam" });
      const kept = await mod.api.debate.moderate({
        postId: anaArg.id,
        outcome: "keep",
        suspend: true,
      });
      assert.equal(kept.suspended, false);
      assert.equal((await ana.api.debate.viewer()).suspended, false);
    });

    await t.test(
      "a post held after reports is out of view and out of reach until a moderator keeps it",
      async () => {
        const mod = await member("Max Diaz");
        await db
          .insert(DebateModerator)
          .values({ userId: mod.id, grantedBy: "test" });
        const dee = await member("Dee Park");
        const eli = await member("Eli Stone");
        const heldArg = await argue(
          dee,
          "yes",
          "Steel lasts longer than paint on a rusted beam.",
        );
        const challenge = {
          targetPostId: heldArg.id,
          verb: "challenge" as const,
          quote: { start: 0, end: 5, text: "Steel" },
        };
        const waiting = await cy.api.debate.respond({
          ...challenge,
          body: "Steel rusts too when nobody repaints it.",
        });
        const deeOwes = async () => [
          (await dee.api.debate.viewer()).owedCount,
          ...(await dee.api.debate.inbox()).owed.map((o) => o.request.id),
        ];
        const onProfile = async () =>
          (await eli.api.debate.profile({ userId: dee.id })).recent.posts.map(
            (p) => p.id,
          );
        assert.deepEqual(await deeOwes(), [1, waiting.id]);
        assert.deepEqual(await onProfile(), [heldArg.id]);

        for (const who of [cy, eli, mod])
          await who.api.debate.report({ postId: heldArg.id, reason: "abuse" });

        assert.deepEqual(await onProfile(), []);
        assert.deepEqual(await deeOwes(), [0]);
        await rejectsWith(
          eli.api.debate.respond({
            ...challenge,
            body: "Replying to words nobody else can read.",
          }),
          "TARGET_REMOVED",
        );
        await rejectsWith(
          dee.api.debate.concede({ requestId: waiting.id }),
          "TARGET_REMOVED",
        );

        await mod.api.debate.moderate({ postId: heldArg.id, outcome: "keep" });
        assert.deepEqual(await onProfile(), [heldArg.id]);
        assert.deepEqual(await deeOwes(), [1, waiting.id]);
      },
    );
  },
);
