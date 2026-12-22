import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { eq, inArray } from "@acme/db";
import { Bill, BillTextSection, BillTextVersion } from "@acme/db/schema";

void test(
  "bill detail sends a bill's text whole or says plainly that it has not",
  { skip: !process.env.CONTENT_PROJECTION_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.CONTENT_PROJECTION_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();
    const { db } = await import("@acme/db/client");
    const { loadContentDetail, ORIGINAL_TEXT_MAX_CHARS } =
      await import("../src/lib/content-detail");

    const billIds: string[] = [];
    const insertBill = async (fullText: string, url?: string) => {
      const id = randomUUID();
      billIds.push(id);
      await db.insert(Bill).values({
        id,
        title: "Example Act",
        description:
          "A described bill, so it reads as it did before floor logs.",
        billNumber: `H.R. ${id}`,
        sourceWebsite: "congress.gov",
        fullText,
        url: url ?? `https://example.org/bill/${id}`,
      });
      return id;
    };
    const opening = "OPENING WORDS OF THE BILL. ";
    const textOf = (chars: number) =>
      opening + "x".repeat(chars - opening.length);
    t.after(async () => {
      await db.delete(Bill).where(inArray(Bill.id, billIds));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    await t.test("a bill at the limit is sent whole", async () => {
      const fullText = textOf(ORIGINAL_TEXT_MAX_CHARS);
      const detail = await loadContentDetail({
        id: await insertBill(fullText),
      });
      assert.equal(detail.originalContent, fullText);
      assert.equal(detail.articleContent, fullText);
    });

    await t.test(
      "a bill over the limit gets a notice with its sections and official link",
      async () => {
        const billUrl =
          "https://www.congress.gov/bill/119th-congress/house-bill/8800";
        const id = await insertBill(
          textOf(ORIGINAL_TEXT_MAX_CHARS + 1),
          billUrl,
        );
        const versionUrl = `https://example.org/BILLS-119hr1eh.xml?${id}`;
        const [version] = await db
          .insert(BillTextVersion)
          .values({
            billId: id,
            code: "eh",
            label: "Engrossed in House",
            url: versionUrl,
            structure: "xml",
            textHash: "0".repeat(64),
            sectionCount: 2,
            charCount: ORIGINAL_TEXT_MAX_CHARS + 1,
          })
          .returning({ id: BillTextVersion.id });
        assert.ok(version);
        const section = {
          versionId: version.id,
          kind: "section" as const,
          path: [],
          enum: null,
          text: "text",
          textHash: "0".repeat(64),
          anchors: [],
        };
        // Inserted out of order: the outline follows the bill, not the heap.
        await db.insert(BillTextSection).values([
          {
            ...section,
            ordinal: 1,
            key: "div-a/sec-101",
            heading: "Farm loans",
            locator: "Div. A, Sec. 101",
          },
          {
            ...section,
            ordinal: 0,
            key: "sec-1",
            heading: "Short title",
            locator: "Sec. 1",
          },
        ]);
        await db
          .update(Bill)
          .set({ textVersionId: version.id })
          .where(eq(Bill.id, id));

        const detail = await loadContentDetail({ id });

        assert.equal(
          detail.originalContent,
          [
            "This bill is too long to show here: 300,001 characters in 2 sections (Engrossed in House).",
            // The page a person reads, not the XML the scraper parsed.
            `Read the complete official text: ${billUrl}/text`,
            "",
            "Sections of this bill:",
            "Sec. 1. Short title",
            "Div. A, Sec. 101. Farm loans",
          ].join("\n"),
        );
        assert.equal(detail.articleContent, detail.originalContent);
      },
    );

    await t.test(
      "an oversized bill with no stored sections still gets a notice, never its opening",
      async () => {
        const id = await insertBill(textOf(ORIGINAL_TEXT_MAX_CHARS + 500));
        const detail = await loadContentDetail({ id });
        assert.equal(
          detail.originalContent,
          `This bill is too long to show here: 300,500 characters.\nRead the complete official text: https://example.org/bill/${id}`,
        );
        assert.ok(!detail.articleContent.includes(opening.trim()));
      },
    );
  },
);
