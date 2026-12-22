import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { and, eq, inArray, like } from "@acme/db";
import {
  ContentBrief,
  ContentLens,
  CourtCase,
  CourtFeedEntry,
  CourtWatch,
} from "@acme/db/schema";

import type { CourtFeedItem } from "./federal-courts-feed.js";

const DAY_MS = 24 * 60 * 60 * 1000;

void test(
  "court notices are stored once, pruned by their window, and shown as an unexplained timeline for watched cases",
  { skip: !process.env.FEDERAL_COURTS_TEST_POSTGRES_URL },
  async () => {
    const url = process.env.FEDERAL_COURTS_TEST_POSTGRES_URL!;
    assert.ok(
      ["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname),
      "This fixture test only writes to a local database",
    );
    process.env.POSTGRES_URL = url;
    const { db } = await import("@acme/db/client");
    const { upsertContent } = await import("../utils/db/operations.js");
    const store = await import("./federal-courts-store.js");
    const { materializeWatchedCases } = await import("./federal-courts.js");

    // Docket numbers no court issues, unique to this run.
    const run = randomUUID().slice(0, 8);
    const guidBase = `https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?test-${run}`;
    const watched = `9:99-cv-${run}`;
    const unwatched = `9:98-cv-${run}`;
    const charged = `9:97-cr-${run}`;
    const now = new Date();
    const notice = (
      caseNumber: string,
      sequence: number,
      entryType: string,
      ageDays: number,
      defendant: number | null = null,
    ): CourtFeedItem => ({
      guid: `${guidBase}&${caseNumber}&${sequence}`,
      entryType,
      courtCode: "dcd",
      caseNumber,
      caption: "DOE v. U.S. DEPARTMENT OF TESTING",
      documentUrl: null,
      docketUrl: `${guidBase}&${caseNumber}`,
      defendant,
      publishedAt: new Date(now.valueOf() - ageDays * DAY_MS),
    });
    const storedTypes = async (caseNumber: string) =>
      (await store.storedFeedItems("dcd", caseNumber))
        .map((item) => item.entryType)
        .sort();
    const caseRows = (caseNumber = watched) =>
      db.select().from(CourtCase).where(eq(CourtCase.caseNumber, caseNumber));
    // A brief here would be invented from a caption, so generating one fails the test.
    let writes = 0;
    const write: typeof upsertContent = (input) => {
      writes++;
      return upsertContent(input, {
        courtBriefGenerator: () => {
          throw new Error("a docket-feed case must not get a brief");
        },
      });
    };

    try {
      const feed = [
        notice(watched, 1, "Complaint", 40),
        notice(watched, 2, "Status Report", 10),
        notice(watched, 3, "Notice of Appearance", 1),
        notice(unwatched, 1, "Complaint", 40),
        notice(unwatched, 2, "Order on Motion to Dismiss", 10),
        notice(unwatched, 3, "Status Report", 10),
        notice(unwatched, 4, "Status Report", 1),
      ];
      // The feed repeats itself every hour; a second read adds nothing.
      assert.equal(await store.storeFeedItems([...feed, feed[0]!]), 6);
      assert.equal(await store.storeFeedItems(feed), 0);
      assert.deepEqual(await storedTypes(watched), [
        "Complaint",
        "Status Report",
      ]);

      await store.addWatch({
        courtCode: "dcd",
        caseNumber: watched,
        caption: "DOE v. U.S. DEPARTMENT OF TESTING",
        reason: "Fixture",
        addedBy: "manual",
      });
      await store.pruneFeedEntries(now);
      // A watched case keeps its whole timeline; an unwatched one keeps a
      // major step for 30 days and a minor one for 3.
      assert.deepEqual(await storedTypes(watched), [
        "Complaint",
        "Status Report",
      ]);
      assert.deepEqual(await storedTypes(unwatched), [
        "Order on Motion to Dismiss",
        "Status Report",
      ]);

      await materializeWatchedCases(write);
      const [first, ...extra] = await caseRows();
      assert.deepEqual(extra, []);
      assert.ok(first);
      assert.equal(first.sourceKind, "docket_feed");
      assert.equal(first.title, "Doe v. U.S. Department of Testing");
      assert.equal(
        first.court,
        "U.S. District Court for the District of Columbia",
      );
      assert.equal(first.status, "Someone filed the lawsuit.");
      assert.equal(first.description, "Latest: Someone filed the lawsuit.");
      assert.deepEqual(
        first.timeline?.map((step) => step.rawType),
        ["Status Report", "Complaint"],
      );
      assert.equal(first.aiGeneratedArticle, null);
      assert.match(first.fullText ?? "", /^Source: https:\/\/ecf\.dcd\./);
      for (const table of [ContentBrief, ContentLens])
        assert.deepEqual(
          await db
            .select({ id: table.id })
            .from(table)
            .where(
              and(
                eq(table.contentType, "court_case"),
                eq(table.contentId, first.id),
              ),
            ),
          [],
        );
      assert.equal(writes, 1);
      assert.ok(first.timeline?.every((step) => step.caseEffect === null));

      // Nothing new in the feed: the row is not rewritten.
      await materializeWatchedCases(write);
      assert.equal(writes, 1);

      // A row the base branch wrote has the same text and no timeline; it is
      // filled in, not skipped.
      await db
        .update(CourtCase)
        .set({ timeline: null })
        .where(eq(CourtCase.id, first.id));
      await materializeWatchedCases(write);
      assert.equal(writes, 2);
      assert.equal((await caseRows())[0]?.timeline?.length, 2);
      await materializeWatchedCases(write);
      assert.equal(writes, 2);

      // A row stored with the old closes flag is rewritten with caseEffect.
      const current = (await caseRows())[0]?.timeline ?? [];
      await db
        .update(CourtCase)
        .set({
          timeline: current.map(({ caseEffect: _effect, ...step }) => ({
            ...step,
            closes: false,
          })) as never,
        })
        .where(eq(CourtCase.id, first.id));
      await materializeWatchedCases(write);
      assert.equal(writes, 3);
      assert.deepEqual((await caseRows())[0]?.timeline, current);

      // The case moves: same row, new timeline and status.
      await store.storeFeedItems([notice(watched, 4, "Judgment", 0)]);
      await materializeWatchedCases(write);
      assert.equal(writes, 4);
      const [second, ...duplicates] = await caseRows();
      assert.deepEqual(duplicates, []);
      assert.equal(second?.id, first.id);
      assert.equal(second?.status, "The court gave its final decision.");
      assert.equal(second?.timeline?.[0]?.caseEffect, "closes");
      assert.equal(second?.fullText?.match(/^- /gm)?.length, 3);

      // A closed watch keeps its case but is no longer refreshed.
      assert.equal(await store.closeWatch("dcd", watched), true);
      assert.equal(await store.closeWatch("dcd", unwatched), false);
      await store.storeFeedItems([notice(watched, 5, "Notice of Appeal", 0)]);
      await materializeWatchedCases(write);
      assert.equal(writes, 4);
      // Watching it again picks the case back up.
      await store.addWatch({
        courtCode: "dcd",
        caseNumber: watched,
        caption: "DOE v. U.S. DEPARTMENT OF TESTING",
        reason: "Fixture, reopened",
        addedBy: "manual",
      });
      assert.deepEqual(
        (await store.listWatches("active"))
          .filter((watch) => watch.caseNumber === watched)
          .map((watch) => watch.reason),
        ["Fixture, reopened"],
      );
      await materializeWatchedCases(write);
      assert.equal(writes, 5);

      // A second party's docket under the same number turns a dismissal that
      // read as the whole case into a partial one, and the row is rewritten.
      const dismissal = async () =>
        (await caseRows())[0]?.timeline?.find(
          (step) => step.rawType === "Notice of Voluntary Dismissal",
        );
      await store.storeFeedItems([
        notice(watched, 6, "Notice of Voluntary Dismissal", 0),
      ]);
      await materializeWatchedCases(write);
      assert.equal(writes, 6);
      assert.equal((await dismissal())?.caseEffect, "closes");
      await store.storeFeedItems([
        {
          ...notice(watched, 7, "Status Report", 0),
          docketUrl: `${guidBase}&${watched}&second-party`,
        },
      ]);
      await materializeWatchedCases(write);
      assert.equal(writes, 7);
      const lowered = await dismissal();
      assert.equal(
        lowered?.plain,
        "Some claims or parties were dropped from the case.",
      );
      assert.equal(lowered?.caseEffect, null);

      // Only the second defendant's judgment is stored, and it decides only
      // that person's part.
      await store.storeFeedItems([notice(charged, 1, "Judgment", 0, 2)]);
      await store.addWatch({
        courtCode: "dcd",
        caseNumber: charged,
        caption: "USA v. DOE",
        reason: "Fixture",
        addedBy: "manual",
      });
      await materializeWatchedCases(write);
      assert.equal(
        (await caseRows(charged))[0]?.status,
        "The court sentenced or decided one person's part of the case.",
      );
    } finally {
      // Only rows this run created are removed.
      try {
        await db
          .delete(CourtCase)
          .where(inArray(CourtCase.caseNumber, [watched, charged]));
        await db
          .delete(CourtWatch)
          .where(inArray(CourtWatch.caseNumber, [watched, charged]));
        await db
          .delete(CourtFeedEntry)
          .where(like(CourtFeedEntry.guid, `${guidBase}%`));
      } finally {
        await (
          db as typeof db & { $client: { end(): Promise<void> } }
        ).$client.end();
      }
    }
  },
);
