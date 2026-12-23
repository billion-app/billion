import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

void test(
  "every bill opens a debate that anyone can read and only members can write in",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();

    const { eq, inArray } = await import("@acme/db");
    const { db } = await import("@acme/db/client");
    const { Bill, Debate, DebateProfile, user } =
      await import("@acme/db/schema");
    const { createCaller } = await import("../src/root");
    const writes = await import("../src/lib/debate/writes");
    const { loadViewer } = await import("../src/lib/debate/store");

    const billIds: string[] = [];
    const userIds: string[] = [];
    t.after(async () => {
      await db.delete(Bill).where(inArray(Bill.id, billIds));
      await db.delete(user).where(inArray(user.id, userIds));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    const insertBill = async (headline: string | null) => {
      const id = randomUUID();
      const number = `H.R. ${Math.floor(Math.random() * 90000) + 10000}`;
      billIds.push(id);
      await db.insert(Bill).values({
        id,
        title: "To amend title 23, United States Code, and for other purposes.",
        billNumber: number,
        headline,
        headlineContentHash: headline ? "h" : null,
        contentHash: "h",
        sourceWebsite: "congress.gov",
        url: `https://example.org/bill/${id}`,
      });
      return { id, number };
    };
    const signedOut = createCaller({
      authApi: { getSession: () => Promise.resolve(null) },
      session: null,
      db,
    });
    const debatesOf = (billId: string) =>
      db.select().from(Debate).where(eq(Debate.billId, billId));

    const bill = await insertBill("Pays states to fix bridges");

    await t.test("the reader's count creates nothing", async () => {
      assert.deepEqual(
        await signedOut.debate.billArguments({ billId: bill.id }),
        { argumentCount: 0 },
      );
      assert.equal((await debatesOf(bill.id)).length, 0);
    });

    let debateId = "";
    await t.test(
      "opening it signed out creates the bill's debate",
      async () => {
        const view = await signedOut.debate.forBill({ billId: bill.id });
        debateId = view.id;
        assert.equal(view.kind, "bill");
        assert.equal(view.question, `Is ${bill.number} a good idea?`);
        assert.deepEqual(view.bill, {
          id: bill.id,
          number: bill.number,
          title: "Pays states to fix bridges",
        });
        assert.equal(view.measure, null);
        assert.deepEqual(view.arguments, [], "opens with no seeded arguments");
        assert.equal(view.viewer.signedIn, false);
      },
    );

    await t.test("opening it again reuses the same debate", async () => {
      const again = await signedOut.debate.forBill({ billId: bill.id });
      assert.equal(again.id, debateId);
      assert.equal((await debatesOf(bill.id)).length, 1);
    });

    const plain = await insertBill(null);
    await t.test(
      "a bill without a current headline shows its title",
      async () => {
        const view = await signedOut.debate.forBill({ billId: plain.id });
        assert.equal(
          view.bill?.title,
          "To amend title 23, United States Code, and for other purposes.",
        );
      },
    );

    await t.test("a bill that does not exist has no debate", async () => {
      await assert.rejects(
        signedOut.debate.forBill({ billId: randomUUID() }),
        (e: Error) => e.message === "NOT_FOUND",
      );
    });

    await t.test("signed out, writing is refused", async () => {
      await assert.rejects(
        signedOut.debate.postArgument({
          debateId,
          side: "yes",
          body: "Fixing bridges now costs less than fixing them after they fail.",
          steps: [],
        }),
        (e: Error & { code?: string }) => e.code === "UNAUTHORIZED",
      );
    });

    await t.test("a member's argument shows up everywhere", async () => {
      const id = `debate-test-${randomUUID()}`;
      userIds.push(id);
      await db.insert(user).values({
        id,
        name: "Rosa M.",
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
      const card = await writes.postArgument(
        {
          debateId,
          side: "yes",
          body: "Fixing bridges now costs less than fixing them after they fail.",
          steps: [],
        },
        { ...(await loadViewer(id)), userId: id },
      );

      assert.deepEqual(
        await signedOut.debate.billArguments({ billId: bill.id }),
        { argumentCount: 1 },
      );
      const view = await signedOut.debate.forBill({ billId: bill.id });
      assert.deepEqual(
        view.arguments.map((a) => [a.id, a.side]),
        [[card.id, "yes"]],
      );
      const thread = await signedOut.debate.thread({ postId: card.id });
      assert.equal(thread.debate.bill?.id, bill.id);

      const list = await signedOut.debate.billDebates({ limit: 50 });
      const row = list.items.find((item) => item.id === debateId);
      assert.ok(row, "the argued bill is listed");
      assert.equal(row.argumentCount, 1);
      assert.equal(row.bill.number, bill.number);
      assert.ok(
        !list.items.some((item) => item.bill.id === plain.id),
        "a debate nobody has argued in is not listed",
      );
      assert.ok(row.lastPostAt instanceof Date);

      const starters = await signedOut.debate.starters();
      assert.equal(
        starters.find((item) => item.id === debateId)?.bill?.number,
        bill.number,
        "a newcomer can start in an argued bill debate",
      );
      assert.ok(
        !starters.some((item) => item.bill?.id === plain.id),
        "a bill nobody has argued about is not offered",
      );

      const topics = await signedOut.debate.topics();
      const topic = topics.find(
        (d) => d.open.kind === "debate" && d.open.id === debateId,
      );
      assert.deepEqual(topic && [topic.question, topic.source], [
        "Pays states to fix bridges",
        { kind: "bill", number: bill.number },
      ]);
      assert.ok(
        !topics.some((d) => d.source.number === plain.number),
        "the Debates tab leaves out a debate nobody has argued in",
      );

      const paged: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await signedOut.debate.billDebates({ limit: 1, cursor });
        paged.push(...page.items.map((item) => item.id));
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      assert.deepEqual(
        paged,
        list.items.map((item) => item.id),
        "paging one at a time walks the same list",
      );

      const found = await signedOut.debate.searchDebates({ q: bill.number });
      assert.deepEqual(
        found.map((r) => r.id),
        [debateId],
      );
      assert.deepEqual(
        await signedOut.debate.searchDebates({ q: plain.number }),
        [],
      );
    });

    await t.test("deleting the bill deletes its debate", async () => {
      await db.delete(Bill).where(eq(Bill.id, bill.id));
      assert.equal((await debatesOf(bill.id)).length, 0);
    });
  },
);
