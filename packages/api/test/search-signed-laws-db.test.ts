import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { inArray } from "@acme/db";
import { Bill } from "@acme/db/schema";

void test(
  "search finds a law signed months ago while Browse leaves it out",
  { skip: !process.env.BILL_DISCOVERY_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.BILL_DISCOVERY_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = databaseUrl;
    const { db } = await import("@acme/db/client");
    const { createCaller } = await import("../src/root");

    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
    const law = randomUUID();
    const proposal = randomUUID();
    t.after(async () => {
      await db.delete(Bill).where(inArray(Bill.id, [law, proposal]));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });
    await db.insert(Bill).values([
      {
        id: law,
        billNumber: "CA AB 1609 (2025-2026)",
        title: "Customer service chatbots.",
        status: "Chaptered into law",
        actions: [
          {
            date: daysAgo(93).toISOString(),
            text: "Chaptered into law",
            type: "became-law",
          },
        ],
        lastActionAt: daysAgo(93),
        sourceWebsite: "openstates.org",
        url: "https://example.org/ab1609",
      },
      {
        id: proposal,
        billNumber: "CA AB 77 (2027-2028)",
        title: "Customer service chatbots: health plans.",
        status: "Introduced",
        lastActionAt: daysAgo(1),
        sourceWebsite: "openstates.org",
        url: "https://example.org/ab77",
      },
    ]);

    const caller = createCaller({
      db,
      session: null,
      authApi: { getSession: () => Promise.resolve(null) },
    });
    const search = async (query: string, type: "all" | "bill") =>
      (await caller.content.search({ query, type, jurisdiction: "ca" })).map(
        (card) => card.id,
      );

    for (const type of ["all", "bill"] as const) {
      assert.equal((await search("AB 1609", type))[0], law, type);
      assert.deepEqual(
        new Set(await search("chatbots", type)),
        new Set([law, proposal]),
      );
    }
    const browse = await caller.content.getByType({
      type: "bill",
      jurisdiction: "ca",
    });
    assert.deepEqual(
      browse.items.map((card) => card.id),
      [proposal],
    );
  },
);
