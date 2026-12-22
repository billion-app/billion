import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { eq, inArray } from "@acme/db";
import { Bill, BillTextVersion } from "@acme/db/schema";

const FLOOR_PASSAGE = {
  date: "2026-12-19",
  text: "Submitted in the Senate, considered, and agreed to without amendment by Unanimous Consent.",
  source: "floor-log" as const,
};

void test(
  "bill detail says only what the floor record says until an explanation exists",
  { skip: !process.env.CONTENT_PROJECTION_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.CONTENT_PROJECTION_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();
    const { db } = await import("@acme/db/client");
    const { loadContentDetail } = await import("../src/lib/content-detail");

    const loadBill = async (id: string) => {
      const detail = await loadContentDetail({ id });
      assert.ok("explanation" in detail);
      return detail;
    };

    const billIds: string[] = [];
    const insertBill = async (values: Partial<typeof Bill.$inferInsert>) => {
      const id = randomUUID();
      billIds.push(id);
      await db.insert(Bill).values({
        id,
        title: "A Resolution Honoring Example",
        billNumber: `S.Res. ${id}`,
        sourceWebsite: "congress.gov",
        url: "https://www.congress.gov/bill/119th-congress/senate-resolution/1011",
        ...values,
      });
      return id;
    };
    t.after(async () => {
      await db.delete(Bill).where(inArray(Bill.id, billIds));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    await t.test(
      "a passed bill with no text is pending, and old builds read floor facts",
      async () => {
        const detail = await loadBill(
          await insertBill({ actions: [FLOOR_PASSAGE] }),
        );
        assert.equal(detail.explanation.state, "pending");
        assert.equal(detail.text, null);
        assert.equal(detail.isAIGenerated, false);
        assert.match(
          detail.articleContent,
          /^The Senate agreed to this on Saturday, December 19\. It was approved by unanimous consent\./,
        );
        assert.match(detail.articleContent, /The text is not published yet\./);
        assert.ok(!detail.articleContent.includes("No content available"));
        assert.equal(detail.actions[0]?.source, "floor-log");
      },
    );

    await t.test(
      "Record text is labelled by origin and never shown as an explanation",
      async () => {
        const fullText = "Resolved, That the Senate honors Example.";
        const id = await insertBill({ actions: [FLOOR_PASSAGE], fullText });
        const [version] = await db
          .insert(BillTextVersion)
          .values({
            billId: id,
            code: "crec",
            label: "Congressional Record, December 19, 2026, page S6823",
            versionDate: "2026-12-19",
            url: "https://www.govinfo.gov/content/pkg/CREC-2026-12-19",
            structure: "flat",
            textHash: "0".repeat(64),
            sectionCount: 1,
            charCount: fullText.length,
          })
          .returning({ id: BillTextVersion.id });
        assert.ok(version);
        await db
          .update(Bill)
          .set({ textVersionId: version.id })
          .where(eq(Bill.id, id));

        const detail = await loadBill(id);
        assert.equal(detail.text?.origin, "congressional-record");
        assert.equal(detail.explanation.state, "pending");
        assert.equal(detail.explanation.awaiting, "explanation");
        assert.equal(detail.originalContent, fullText);
        assert.ok(!detail.articleContent.includes("Resolved"));
        assert.match(detail.articleContent, /The text is out\./);
      },
    );

    await t.test(
      "a described bill with no floor action reads exactly as before",
      async () => {
        const fullText = "A BILL to do a thing.";
        const detail = await loadBill(
          await insertBill({
            description: "This bill does a thing.",
            fullText,
            actions: [{ date: "2026-12-01", text: "Introduced in House" }],
          }),
        );
        assert.deepEqual(detail.explanation, { state: "ready" });
        assert.equal(detail.articleContent, fullText);
        assert.equal(detail.actions[0]?.source, undefined);
      },
    );

    await t.test(
      "a bill with an explanation is ready even after a floor action",
      async () => {
        const detail = await loadBill(
          await insertBill({
            actions: [FLOOR_PASSAGE],
            aiGeneratedArticle: "Plain explanation.",
          }),
        );
        assert.deepEqual(detail.explanation, { state: "ready" });
        assert.equal(detail.articleContent, "Plain explanation.");
        assert.equal(detail.isAIGenerated, true);
      },
    );
  },
);
