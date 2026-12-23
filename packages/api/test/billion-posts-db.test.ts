import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

void test(
  "Billion's posts in a bill debate work like any post and count for nothing",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();

    const { and, eq, inArray, isNotNull, sql } = await import("@acme/db");
    const { db } = await import("@acme/db/client");
    const {
      Bill,
      ContentLens,
      ContentTranslation,
      Debate,
      DebatePost,
      DebateProfile,
      user,
    } = await import("@acme/db/schema");
    const { createCaller } = await import("../src/root");
    const writes = await import("../src/lib/debate/writes");
    const { loadViewer } = await import("../src/lib/debate/store");

    const billIds: string[] = [];
    const userIds: string[] = [];
    t.after(async () => {
      await db
        .delete(ContentLens)
        .where(inArray(ContentLens.contentId, billIds));
      await db
        .delete(ContentTranslation)
        .where(inArray(ContentTranslation.contentId, billIds));
      await db.delete(Bill).where(inArray(Bill.id, billIds));
      await db.delete(user).where(inArray(user.id, userIds));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    type Lens = (typeof ContentLens.$inferInsert)["lensData"];
    const lensOf = (yes: string[], no: string[]): Lens => ({
      framing: "proponent_opponent",
      left: {
        stance: "Proponents argue",
        points: yes.map((text) => ({ text, sourceIds: [1] })),
      },
      right: {
        stance: "Opponents counter",
        points: no.map((text) => ({ text, sourceIds: [] })),
      },
      sources: [{ id: 1, title: "Report", url: "https://example.org/1" }],
      generatedAt: new Date().toISOString(),
      modelVersion: "test",
    });
    const insertBill = async (lens: Lens | null) => {
      const id = randomUUID();
      billIds.push(id);
      const number = `H.R. ${Math.floor(Math.random() * 90000) + 10000}`;
      await db.insert(Bill).values({
        id,
        title: "To repair bridges, and for other purposes.",
        billNumber: number,
        contentHash: "h",
        sourceWebsite: "congress.gov",
        url: `https://example.org/bill/${id}`,
      });
      if (lens)
        await db.insert(ContentLens).values({
          contentType: "bill",
          contentId: id,
          contentHash: "h",
          lensData: lens,
          modelVersion: "test",
        });
      return { id, number };
    };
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
          karma: false,
          mindsChanged: false,
          ownMindChanges: false,
          wellArgued: false,
          frameworks: false,
        },
        checkPassedAt: new Date(),
      });
      return { ...(await loadViewer(id)), userId: id };
    };
    const signedOut = createCaller({
      authApi: { getSession: () => Promise.resolve(null) },
      session: null,
      db,
    });
    const listed = async (debateId: string) => ({
      billDebates: (
        await signedOut.debate.billDebates({ limit: 50 })
      ).items.find((d) => d.id === debateId),
      topics: (await signedOut.debate.topics()).find(
        (d) => d.open.kind === "debate" && d.open.id === debateId,
      ),
      starters: (await signedOut.debate.starters()).find(
        (d) => d.id === debateId,
      ),
    });

    const bill = await insertBill(
      lensOf(
        ["Bridges are failing across the country.", "Repairs now cost less."],
        ["The states already pay for this."],
      ),
    );
    const view = await signedOut.debate.forBill({ billId: bill.id });
    const [yes, no] = view.arguments;
    assert.ok(yes && no);

    await t.test("opening the debate writes one post per side", async () => {
      assert.deepEqual(
        view.arguments.map((a) => [a.author.kind, a.side]),
        [
          ["billion", "yes"],
          ["billion", "no"],
        ],
      );
      assert.equal(
        yes.body,
        "Bridges are failing across the country.\n\nRepairs now cost less.",
      );
      await signedOut.debate.forBill({ billId: bill.id });
      const rows = await db
        .select({ id: DebatePost.id })
        .from(DebatePost)
        .where(eq(DebatePost.debateId, view.id));
      assert.equal(rows.length, 2, "opening it again adds nothing");
    });

    await t.test(
      "Billion's posts don't make a debate look argued",
      async () => {
        assert.deepEqual(view.totals, {
          arguments: 0,
          posts: 0,
          mindChanges: 0,
        });
        assert.deepEqual(
          await signedOut.debate.billArguments({ billId: bill.id }),
          { argumentCount: 0 },
        );
        const where = await listed(view.id);
        assert.equal(
          where.billDebates,
          undefined,
          "not in the bill debates list",
        );
        assert.equal(where.topics, undefined, "not on the Debates tab or Feed");
        assert.equal(where.starters, undefined, "not offered to newcomers");
        assert.deepEqual(
          await signedOut.debate.searchDebates({ q: bill.number }),
          [],
        );
      },
    );

    const rosa = await member("Rosa M.");
    const words = "Bridges are failing";
    const challenge = await writes.respond(
      {
        targetPostId: yes.id,
        verb: "challenge",
        quote: { start: 0, end: words.length, text: words },
        body: "Most bridges were rated fair or better in the last inspection.",
      },
      rosa,
    );

    await t.test("a reply hangs under Billion's post", async () => {
      const thread = await signedOut.debate.thread({ postId: yes.id });
      assert.equal(thread.post.author.kind, "billion");
      assert.deepEqual(
        thread.replies.map((r) => [r.id, r.quote?.text]),
        [[challenge.id, words]],
      );
      assert.equal(thread.replies[0]?.quote?.reworded, undefined);
      assert.equal(
        thread.post.openChallenges,
        0,
        "nobody owes an answer for Billion",
      );
    });

    await t.test("a reply to Billion is a person arguing", async () => {
      const after = await signedOut.debate.forBill({ billId: bill.id });
      assert.deepEqual(after.totals, {
        arguments: 0,
        posts: 1,
        mindChanges: 0,
      });
      const where = await listed(view.id);
      assert.equal(where.billDebates?.argumentCount, 0);
      assert.deepEqual(
        where.topics && [where.topics.argumentCount, where.topics.replyCount],
        [0, 1],
      );
      assert.ok(where.starters, "a newcomer can join it");
    });

    await t.test("Agree and Changed my mind work on it", async () => {
      const sam = await member("Sam K.");
      await writes.position({ postId: yes.id, holds: true }, sam);
      const changed = await writes.changeMind(
        { postId: yes.id, parts: [{ type: "sentence", index: 0 }] },
        sam,
      );
      assert.equal(changed.viewer.position, true);
      assert.equal(changed.viewer.mindChanged, true);
      // One part per point, so a part names the same words in any language.
      await assert.rejects(
        writes.changeMind(
          { postId: yes.id, parts: [{ type: "sentence", index: 2 }] },
          sam,
        ),
        (e: Error) => e.message === "PART_MISSING",
      );
      await writes.changeMind(
        { postId: challenge.id, parts: [{ type: "sentence", index: 0 }] },
        sam,
      );
      const after = await signedOut.debate.forBill({ billId: bill.id });
      assert.equal(
        after.totals.mindChanges,
        1,
        "only the mind changed by a person counts",
      );
    });

    await t.test("words quoted from a translation are found", async () => {
      await db.insert(ContentTranslation).values({
        contentType: "bill",
        contentId: bill.id,
        language: "es",
        sourceHash: "h",
        modelVersion: "test",
        payload: {
          "lensData.left.points.0.text":
            "Los puentes están fallando en todo el país.",
          "lensData.left.points.1.text": "Repararlos ahora cuesta menos.",
        },
      });
      const spanish = "Repararlos ahora cuesta menos.";
      const start = "Los puentes están fallando en todo el país.\n\n".length;
      const reply = await writes.respond(
        {
          targetPostId: yes.id,
          verb: "ask_proof",
          quote: { start, end: start + spanish.length, text: spanish },
          body: "Which estimate says repairs cost less now?",
        },
        rosa,
      );
      assert.equal(reply.quote?.text, spanish);
      assert.equal(reply.quote.reworded, undefined, "still in a wording");
      await assert.rejects(
        writes.respond(
          {
            targetPostId: yes.id,
            verb: "ask_proof",
            quote: { start: 0, end: 9, text: "Invented " },
            body: "Where does it say that, exactly?",
          },
          rosa,
        ),
        (e: Error) => e.message === "QUOTE_MISMATCH",
      );
    });

    await t.test("Billion's posts can't be reported", async () => {
      await assert.rejects(
        writes.report({ postId: yes.id, reason: "abuse" }, rosa),
        (e: Error) => e.message === "NOT_REPORTABLE",
      );
    });

    await t.test(
      "a regenerated lens changes the words, not the thread",
      async () => {
        await db
          .update(ContentLens)
          .set({
            lensData: lensOf(["Half the country's bridges need work."], []),
          })
          .where(eq(ContentLens.contentId, bill.id));
        const thread = await signedOut.debate.thread({ postId: yes.id });
        assert.equal(thread.post.body, "Half the country's bridges need work.");
        const kept = thread.replies.find((r) => r.id === challenge.id);
        assert.deepEqual(
          kept?.quote && [kept.quote.text, kept.quote.reworded],
          [words, true],
          "the reply keeps its words and says Billion reworded them",
        );
        const after = await signedOut.debate.forBill({ billId: bill.id });
        assert.equal(
          after.arguments.find((a) => a.id === no.id),
          undefined,
          "a side the lens no longer argues, with no replies, is gone",
        );
        await assert.rejects(
          writes.position({ postId: no.id, holds: true }, rosa),
          (e: Error) => e.message === "TARGET_REMOVED",
        );
      },
    );

    await t.test("a bill without a lens opens with no posts", async () => {
      const plain = await insertBill(null);
      const empty = await signedOut.debate.forBill({ billId: plain.id });
      assert.deepEqual(empty.arguments, []);
    });

    await t.test(
      "the migration backfills debates opened before it",
      async () => {
        const earlier = await insertBill(
          lensOf(["Old yes point."], ["Old no."]),
        );
        const [debate] = await db
          .insert(Debate)
          .values({
            kind: "bill",
            billId: earlier.id,
            question: `Is ${earlier.number} a good idea?`,
          })
          .returning({ id: Debate.id });
        assert.ok(debate);
        const migration = readFileSync(
          new URL("../../db/drizzle/0058_billion_posts.sql", import.meta.url),
          "utf8",
        );
        const backfill = migration
          .split("--> statement-breakpoint")
          .find((statement) => statement.includes("INSERT INTO"));
        assert.ok(backfill);
        await db.execute(sql.raw(backfill));
        await db.execute(sql.raw(backfill));
        const rows = await db
          .select({ side: DebatePost.side, lens: DebatePost.billionLens })
          .from(DebatePost)
          .where(
            and(
              eq(DebatePost.debateId, debate.id),
              isNotNull(DebatePost.billionLens),
            ),
          );
        assert.deepEqual(
          rows.map((r) => [r.side, r.lens]).sort(),
          [
            ["no", "right"],
            ["yes", "left"],
          ],
          "one per side, and running it twice adds nothing",
        );
      },
    );
  },
);
