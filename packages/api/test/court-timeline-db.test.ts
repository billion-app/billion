import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { inArray } from "@acme/db";
import { CourtCase } from "@acme/db/schema";

void test(
  "a docket-feed case reads back its timeline and plain description; a court document gets neither",
  { skip: !process.env.SCOTUS_TEST_POSTGRES_URL },
  async () => {
    const url = process.env.SCOTUS_TEST_POSTGRES_URL;
    assert.ok(url);
    const database = new URL(url);
    assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(database.hostname));
    assert.match(database.pathname, /_test$/);
    process.env.POSTGRES_URL = url;
    const { db } = await import("@acme/db/client");
    const { createCaller } = await import("../src/root.js");
    const api = createCaller({ db, session: null, authApi: {} as never });
    const feedId = randomUUID();
    const documentId = randomUUID();
    const steps = [
      {
        date: "2026-12-10",
        plain: "The judge decided whether to pause the challenged action.",
        rawType: "Order on Motion for Preliminary Injunction",
        significance: "major" as const,
        documentUrl: "https://ecf.dcd.uscourts.gov/doc1/9",
        caseEffect: null,
      },
      {
        date: "2026-12-01",
        plain: "Someone filed the lawsuit.",
        rawType: "Complaint",
        significance: "major" as const,
        documentUrl: null,
        caseEffect: null,
      },
    ];
    try {
      await db.insert(CourtCase).values([
        {
          id: feedId,
          caseNumber: `TEST-FEED-${feedId}`,
          title: "Doe v. U.S. Department of Testing",
          court: "U.S. District Court for the District of Columbia",
          status: steps[0]?.plain,
          description: `Latest: ${steps[0]?.plain}`,
          fullText: "Source: https://ecf.dcd.uscourts.gov/x\n- 2026-12-10: ...",
          url: "https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1",
          filedDate: new Date("2026-12-10T15:00:00Z"),
          sourceKind: "docket_feed",
          timeline: steps,
        },
        {
          id: documentId,
          caseNumber: `TEST-DOC-${documentId}`,
          title: "Roe v. Example",
          court: "Supreme Court of the United States",
          fullText: "A long opinion that no brief has explained yet.",
          url: "https://www.supremecourt.gov/opinions/26pdf/example.pdf",
          filedDate: new Date("2026-12-09T15:00:00Z"),
        },
      ]);

      const feed = await api.content.getById({ id: feedId });
      assert.equal(feed.type, "court_case");
      assert.deepEqual(feed.courtTimeline, {
        courtName: "U.S. District Court for the District of Columbia",
        caseNumber: `TEST-FEED-${feedId}`,
        docketUrl: "https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?1",
        parties: {
          kind: "versus",
          first: "Doe",
          firstHasOthers: false,
          second: "U.S. Department of Testing",
          secondHasOthers: false,
        },
        isAppeal: false,
        hasEnded: false,
        steps,
      });
      assert.equal(feed.courtBrief, null);
      assert.equal(feed.sourceDate?.kind, "latestDocketEntry");

      const document = await api.content.getById({ id: documentId });
      assert.equal(document.type, "court_case");
      assert.equal(document.courtTimeline, undefined);
      assert.equal(document.courtBrief, null);

      const list = await api.content.getByType({
        type: "court_case",
        jurisdiction: "federal",
        limit: 50,
      });
      assert.equal(
        list.items.find((item) => item.id === feedId)?.description,
        `Latest: ${steps[0]?.plain}`,
      );
    } finally {
      await db
        .delete(CourtCase)
        .where(inArray(CourtCase.id, [feedId, documentId]));
    }
  },
);
