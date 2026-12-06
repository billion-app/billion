import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

import { eq } from "@acme/db";
import { db } from "@acme/db/client";
import { Bill, BillTextSection, BillTextVersion } from "@acme/db/schema";

import type { BillSourceMeta } from "./parse";
import { parseBillXml, parseFlatText } from "./parse";
import {
  billIdentity,
  loadBillSource,
  renderFullText,
  writeBillText,
} from "./store";

const databaseUrl = process.env.BILL_TEXT_TEST_DATABASE_URL;

const fixture = (name: string) =>
  readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8");

const meta = (code: string, label: string): BillSourceMeta => ({
  bill: billIdentity("H.R. 7008", 119),
  version: {
    code,
    label,
    date: "2026-07-22",
    url: `https://www.congress.gov/119/bills/hr7008/BILLS-119hr7008${code}.xml`,
  },
});

test(
  "real Postgres stores a bill's text as sections and reads it back",
  { skip: !databaseUrl },
  async (t) => {
    const target = new URL(databaseUrl!);
    assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(target.hostname));
    assert.match(target.pathname, /^\/billion_bill_sections.*_test$/);
    process.env.POSTGRES_URL = databaseUrl;

    const billIds: string[] = [];
    const insertBill = async () => {
      const id = randomUUID();
      billIds.push(id);
      await db.insert(Bill).values({
        id,
        billNumber: "H.R. 7008",
        title: "Stop Insider Trading Act",
        congress: 119,
        url: `https://www.congress.gov/bill/119th-congress/house-bill/7008?${id}`,
        sourceWebsite: `fixture-${id}`,
      });
      return id;
    };
    const stored = async (billId: string) => {
      const [bill] = await db
        .select({
          fullText: Bill.fullText,
          textVersionId: Bill.textVersionId,
        })
        .from(Bill)
        .where(eq(Bill.id, billId));
      const versions = await db
        .select()
        .from(BillTextVersion)
        .where(eq(BillTextVersion.billId, billId));
      return { bill: bill!, versions };
    };
    t.after(async () => {
      for (const id of billIds) await db.delete(Bill).where(eq(Bill.id, id));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    await t.test("round trip", async () => {
      const billId = await insertBill();
      assert.equal(await loadBillSource(billId), null);

      const source = parseBillXml(
        fixture("hr_7008.xml"),
        meta("eh", "Engrossed in House"),
      );
      assert.deepEqual(await writeBillText(db, billId, source), {
        changed: true,
      });

      assert.deepEqual(await loadBillSource(billId), source);
      const { bill, versions } = await stored(billId);
      assert.equal(bill.fullText, renderFullText(source));
      assert.equal(versions.length, 1);
      assert.equal(bill.textVersionId, versions[0]!.id);
      assert.equal(versions[0]!.sectionCount, 3);
    });

    await t.test("writing the same text again changes nothing", async () => {
      const billId = await insertBill();
      const source = parseBillXml(
        fixture("hr_7008.xml"),
        meta("eh", "Engrossed in House"),
      );
      await writeBillText(db, billId, source);
      const before = await stored(billId);

      assert.deepEqual(await writeBillText(db, billId, source), {
        changed: false,
      });
      assert.deepEqual(await stored(billId), before);
    });

    await t.test("a re-published version replaces its sections", async () => {
      const billId = await insertBill();
      const first = parseBillXml(
        fixture("hr_8800.excerpt.xml"),
        meta("eh", "Engrossed in House"),
      );
      const second = parseBillXml(
        fixture("hr_7008.xml"),
        meta("eh", "Engrossed in House"),
      );
      assert.ok(first.sections.length > second.sections.length);
      await writeBillText(db, billId, first);

      assert.deepEqual(await writeBillText(db, billId, second), {
        changed: true,
      });

      assert.deepEqual(await loadBillSource(billId), second);
      const { versions } = await stored(billId);
      assert.equal(versions.length, 1);
      const rows = await db
        .select({ ordinal: BillTextSection.ordinal })
        .from(BillTextSection)
        .where(eq(BillTextSection.versionId, versions[0]!.id));
      assert.equal(rows.length, second.sections.length);
    });

    await t.test(
      "a newer version becomes current and the older one is kept",
      async () => {
        const billId = await insertBill();
        const introduced = parseBillXml(
          fixture("omnibus.xml"),
          meta("ih", "Introduced in House"),
        );
        const engrossed = parseBillXml(
          fixture("hr_7008.xml"),
          meta("eh", "Engrossed in House"),
        );
        await writeBillText(db, billId, introduced);
        await writeBillText(db, billId, engrossed);

        assert.deepEqual(await loadBillSource(billId), engrossed);
        assert.equal((await stored(billId)).versions.length, 2);

        // Pointing back at stored text is a change to the bill, not a no-op.
        assert.deepEqual(await writeBillText(db, billId, introduced), {
          changed: true,
        });
        assert.deepEqual(await loadBillSource(billId), introduced);
        assert.equal(
          (await stored(billId)).bill.fullText,
          renderFullText(introduced),
        );
      },
    );

    await t.test("a failed caller transaction stores nothing", async () => {
      const billId = await insertBill();
      const source = parseFlatText("The whole text of a state bill.", {
        ...meta("stored", "Stored text"),
      });
      await assert.rejects(
        db.transaction(async (tx) => {
          await writeBillText(tx, billId, source);
          throw new Error("caller failed");
        }),
        /caller failed/,
      );

      assert.equal(await loadBillSource(billId), null);
      const { bill, versions } = await stored(billId);
      assert.equal(bill.fullText, null);
      assert.equal(versions.length, 0);
    });

    await t.test("deleting the bill deletes its text", async () => {
      const billId = await insertBill();
      await writeBillText(
        db,
        billId,
        parseBillXml(fixture("hr_7008.xml"), meta("eh", "Engrossed in House")),
      );
      const [version] = (await stored(billId)).versions;

      await db.delete(Bill).where(eq(Bill.id, billId));

      const rows = await db
        .select({ ordinal: BillTextSection.ordinal })
        .from(BillTextSection)
        .where(eq(BillTextSection.versionId, version!.id));
      assert.equal(rows.length, 0);
    });
  },
);

test("renderFullText names each container once and every section under its locator", () => {
  const source = parseBillXml(
    fixture("omnibus.xml"),
    meta("ih", "Introduced in House"),
  );
  const text = renderFullText(source);

  assert.ok(text.startsWith("Sec. 1. Short title\nThis Act may be cited"));
  assert.equal(text.split("Division A—Agriculture Appropriations").length, 2);
  assert.ok(
    text.includes(
      "Division A—Agriculture Appropriations\nTitle I—Agricultural programs\n\nDiv. A, Sec. 101. Farm loans\n(a) In general.—",
    ),
  );
  assert.ok(text.includes("\n\nTitle II—Conservation\n\nDiv. A, Sec. 201."));
  for (const section of source.sections) {
    assert.ok(text.includes(section.text), section.key);
  }
});

test("renderFullText returns a flat source's text unlabelled", () => {
  const source = parseFlatText(
    "The whole text.",
    meta("stored", "Stored text"),
  );
  assert.equal(renderFullText(source), "The whole text.");
});
