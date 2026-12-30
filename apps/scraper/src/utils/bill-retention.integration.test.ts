import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";

import { eq, inArray } from "@acme/db";
import { db } from "@acme/db/client";
import {
  Bill,
  BillInterest,
  Debate,
  DebatePost,
  DebateStep,
} from "@acme/db/schema";

import {
  billRetentionInventory,
  pruneBillJurisdiction,
} from "./bill-retention";

const databaseUrl = process.env.RETENTION_TEST_DATABASE_URL;

class Rollback extends Error {}

if (databaseUrl) {
  const target = new URL(databaseUrl);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(target.hostname));
  assert.match(target.pathname, /_test$/);
  process.env.POSTGRES_URL = databaseUrl;
  after(async () => {
    await (
      db as unknown as { $client: { end(): Promise<void> } }
    ).$client.end();
  });
}

void test(
  "retention keeps bills that people have argued about",
  { skip: !databaseUrl },
  async () => {
    await assert.rejects(
      db.transaction(async (tx) => {
        // Old, scored and unsaved: each would be pruned for its own sake.
        const insertBill = async (score: number) => {
          const id = randomUUID();
          await tx.insert(Bill).values({
            id,
            title: "To amend title 23, United States Code.",
            billNumber: `H.R. ${Math.floor(Math.random() * 90000) + 10000}`,
            contentHash: "h",
            lastActionAt: new Date("2001-01-01"),
            sourceWebsite: "congress.gov",
            url: `https://example.org/bill/${id}`,
          });
          await tx.insert(BillInterest).values({
            billId: id,
            contentHash: "h",
            interestScore: score,
            controversyScore: score,
            attentionScore: score,
            reason: "test",
            modelVersion: "test",
          });
          return id;
        };
        const openDebate = async (billId: string) => {
          const [debate] = await tx
            .insert(Debate)
            .values({ kind: "bill", billId, question: "Is it a good idea?" })
            .returning({ id: Debate.id });
          return debate!.id;
        };
        // Takes the single top slot in every ranking.
        await insertBill(100);
        const argued = await insertBill(0);
        const cited = await insertBill(0);
        const empty = await insertBill(0);
        const [post] = await tx
          .insert(DebatePost)
          .values({
            debateId: await openDebate(argued),
            kind: "argument",
            side: "yes",
            body: "Fixing bridges now costs less.",
            removedAt: new Date(),
          })
          .returning({ id: DebatePost.id });
        await tx.insert(DebateStep).values({
          postId: post!.id,
          position: 0,
          text: "Repairs get dearer as bridges age.",
          linkedDebateId: await openDebate(cited),
          wordedBy: "author",
        });
        await openDebate(empty);

        await pruneBillJurisdiction(
          "US",
          { activeDays: 30, topPerCategory: 1 },
          tx,
        );

        const left = await tx
          .select({ id: Bill.id })
          .from(Bill)
          .where(inArray(Bill.id, [argued, cited, empty]));
        assert.deepEqual(
          new Set(left.map((b) => b.id)),
          new Set([argued, cited]),
        );
        assert.deepEqual(
          await tx.select().from(Debate).where(eq(Debate.billId, empty)),
          [],
        );
        throw new Rollback();
      }),
      Rollback,
    );
  },
);

void test(
  "retention keeps a signed law for a year and still drops stale bills",
  { skip: !databaseUrl },
  async () => {
    await assert.rejects(
      db.transaction(async (tx) => {
        const insertBill = async (
          status: string,
          daysAgo: number,
          options: {
            score?: number;
            action?: { text: string; type?: string };
            billNumber?: string;
          } = {},
        ) => {
          const id = randomUUID();
          const score = options.score ?? 0;
          await tx.insert(Bill).values({
            id,
            title: "Customer service chatbots.",
            billNumber:
              options.billNumber ??
              `CA AB ${Math.floor(Math.random() * 90000) + 10000} (2025-2026)`,
            contentHash: "h",
            status,
            actions: options.action
              ? [{ date: "2026-09-28", ...options.action }]
              : [],
            lastActionAt: new Date(Date.now() - daysAgo * 86_400_000),
            sourceWebsite: "openstates.org",
            url: `https://example.org/bill/${id}`,
          });
          await tx.insert(BillInterest).values({
            billId: id,
            contentHash: "h",
            interestScore: score,
            controversyScore: score,
            attentionScore: score,
            reason: "test",
            modelVersion: "test",
          });
          return id;
        };
        // Takes the single top slot in every ranking.
        await insertBill("Read first time", 1, { score: 100 });
        const kept = [
          await insertBill("Chaptered into law", 93),
          await insertBill("Signed by the governor", 364),
          await insertBill("Approved.", 93, {
            action: { text: "Approved.", type: "executive-signature" },
          }),
          await insertBill("Filed.", 93, {
            action: { text: "Signed by Governor." },
          }),
          await insertBill("Chaptered into law", 450, {
            billNumber: "CA AB 56 (2025-2026)",
          }),
          await insertBill("Chaptered into law", 450, {
            billNumber: "CA AB 566 (2025-2026)",
          }),
        ];
        const dropped = [
          await insertBill("Chaptered into law", 366),
          await insertBill("Vetoed by the governor", 93),
          await insertBill("Ordered to third reading.", 93),
          await insertBill("Enrolled and presented to the Governor", 93),
        ];

        const policy = { activeDays: 90, topPerCategory: 1 };
        const before = (await billRetentionInventory(policy, tx)).find(
          (row) => row.jurisdiction === "CA",
        );
        const result = await pruneBillJurisdiction("CA", policy, tx);
        assert.equal(result.bills, before?.evict);

        const left = await tx
          .select({ id: Bill.id })
          .from(Bill)
          .where(inArray(Bill.id, [...kept, ...dropped]));
        assert.deepEqual(new Set(left.map((b) => b.id)), new Set(kept));
        throw new Rollback();
      }),
      Rollback,
    );
  },
);
