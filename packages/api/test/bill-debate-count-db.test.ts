import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

void test(
  "a bill's argument count leaves out posts held for review or removed",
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
    const { Bill, DebatePost, DebateProfile, user } =
      await import("@acme/db/schema");
    const { createCaller } = await import("../src/root");
    const writes = await import("../src/lib/debate/writes");
    const { loadViewer } = await import("../src/lib/debate/store");

    const billId = randomUUID();
    const userId = `debate-test-${randomUUID()}`;
    t.after(async () => {
      await db.delete(Bill).where(eq(Bill.id, billId));
      await db.delete(user).where(inArray(user.id, [userId]));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    const billNumber = `H.R. ${Math.floor(Math.random() * 90000) + 10000}`;
    await db.insert(Bill).values({
      id: billId,
      title: "To amend title 23, United States Code, and for other purposes.",
      billNumber,
      contentHash: "h",
      sourceWebsite: "congress.gov",
      url: `https://example.org/bill/${billId}`,
    });
    await db.insert(user).values({
      id: userId,
      name: "Rosa M.",
      email: `${userId}@example.test`,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await db.insert(DebateProfile).values({
      userId,
      stats: {
        karma: false,
        mindsChanged: false,
        ownMindChanges: false,
        wellArgued: false,
        frameworks: false,
      },
      checkPassedAt: new Date(),
    });

    const signedOut = createCaller({
      authApi: { getSession: () => Promise.resolve(null) },
      session: null,
      db,
    });
    const { id: debateId } = await signedOut.debate.forBill({ billId });
    const writer = { ...(await loadViewer(userId)), userId };
    const post = (body: string, side: "yes" | "no") =>
      writes.postArgument({ debateId, side, body, steps: [] }, writer);

    await post(
      "Fixing bridges now costs less than fixing them after they fail.",
      "yes",
    );
    const held = await post(
      "The states already pay for this, so the money would go twice.",
      "no",
    );
    const removed = await post(
      "Most of the money goes to roads that already work well enough.",
      "no",
    );
    await db
      .update(DebatePost)
      .set({ heldAt: new Date() })
      .where(eq(DebatePost.id, held.id));
    await db
      .update(DebatePost)
      .set({ removedAt: new Date(), removedBy: "moderator" })
      .where(eq(DebatePost.id, removed.id));

    assert.deepEqual(await signedOut.debate.billArguments({ billId }), {
      argumentCount: 1,
    });
    const row = (await signedOut.debate.billDebates({ limit: 50 })).items.find(
      (item) => item.id === debateId,
    );
    assert.equal(row?.argumentCount, 1, "the debates list agrees");
  },
);
