import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { and, eq } from "@acme/db";
import { ContentBrief, ContentLens, CourtCase } from "@acme/db/schema";

import { generateCourtBrief } from "../utils/ai/court-brief.js";
import {
  emergency,
  emergencyOutput,
  fixtureModel,
} from "../utils/ai/fixtures/court-brief-fixtures.js";
import { createNewItemLimiter } from "../utils/new-item-limit.js";

void test(
  "a court source refresh keeps the current explanation until its new brief is written, then preserves the legacy ID",
  {
    skip: !process.env.SCOTUS_TEST_POSTGRES_URL,
  },
  async () => {
    const url = process.env.SCOTUS_TEST_POSTGRES_URL!;
    assert.ok(
      ["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname),
      "This fixture test only writes to a local database",
    );
    process.env.POSTGRES_URL = url;
    // Test-controlled constant, not an input to Turbo's cache.
    // eslint-disable-next-line turbo/no-undeclared-env-vars
    process.env.SCRAPER_SKIP_DUAL_LENS = "1";
    const { upsertContent } = await import("../utils/db/operations.js");
    const { db } = await import("@acme/db/client");
    const id = randomUUID();
    const caseNumber = `26A${Date.now()}`;
    const legacy = {
      court: "HTTPS://WWW.COURTLISTENER.COM/API/REST/V4/COURTS/SCOTUS/",
      description: "Old fixture summary",
      aiGeneratedArticle: "Old fixture article",
      url: "https://www.courtlistener.com/fixture/",
      contentHash: "old-hash",
    };
    const stored = () =>
      db
        .select({
          id: CourtCase.id,
          court: CourtCase.court,
          description: CourtCase.description,
          aiGeneratedArticle: CourtCase.aiGeneratedArticle,
          fullText: CourtCase.fullText,
          url: CourtCase.url,
          filedDate: CourtCase.filedDate,
          contentHash: CourtCase.contentHash,
        })
        .from(CourtCase)
        .where(eq(CourtCase.caseNumber, caseNumber));
    const lenses = () =>
      db
        .select({ id: ContentLens.id })
        .from(ContentLens)
        .where(eq(ContentLens.contentId, id));
    try {
      await db.insert(CourtCase).values({
        id,
        caseNumber,
        title: "Local identity test fixture",
        ...legacy,
      });
      await db.insert(ContentLens).values({
        contentType: "court_case",
        contentId: id,
        contentHash: "old-hash",
        modelVersion: "fixture",
        lensData: {
          left: { stance: "Old ruling supported", points: [] },
          right: { stance: "Old ruling opposed", points: [] },
          sources: [],
          generatedAt: new Date().toISOString(),
          modelVersion: "fixture",
        },
      });
      const input = {
        type: "court_case" as const,
        data: { ...emergency.data, caseNumber },
      };

      assert.deepEqual(
        await upsertContent(input, {
          newItemLimiter: createNewItemLimiter(0),
        }),
        { status: "deferred", reason: "run budget reached" },
      );
      const [kept] = await stored();
      assert.ok(kept);
      assert.deepEqual(
        {
          id: kept.id,
          court: kept.court,
          description: kept.description,
          aiGeneratedArticle: kept.aiGeneratedArticle,
          url: kept.url,
          contentHash: kept.contentHash,
        },
        { id, ...legacy },
      );
      assert.equal((await lenses()).length, 1);

      assert.deepEqual(
        await upsertContent(input, {
          newItemLimiter: createNewItemLimiter(1),
          courtBriefGenerator: (args) =>
            generateCourtBrief(args, fixtureModel([emergencyOutput])),
        }),
        { status: "written", id, created: false },
      );
      const rows = await stored();
      assert.equal(rows.length, 1);
      assert.ok(rows[0]);
      assert.equal(rows[0].id, id);
      assert.equal(rows[0].court, input.data.court);
      assert.equal(rows[0].description, emergencyOutput.takeaway.text);
      assert.equal(rows[0].aiGeneratedArticle, null);
      assert.equal(rows[0].fullText, input.data.fullText);
      assert.equal(rows[0].url, input.data.url);
      assert.deepEqual(rows[0].filedDate, input.data.filedDate);
      assert.deepEqual(await lenses(), []);
    } finally {
      // Only the UUID created by this test is removed. No user rows are touched.
      try {
        await db.delete(ContentLens).where(eq(ContentLens.contentId, id));
        await db
          .delete(ContentBrief)
          .where(
            and(
              eq(ContentBrief.contentId, id),
              eq(ContentBrief.contentType, "court_case"),
            ),
          );
        await db.delete(CourtCase).where(eq(CourtCase.id, id));
      } finally {
        await (
          db as typeof db & { $client: { end(): Promise<void> } }
        ).$client.end();
      }
    }
  },
);
