import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { MockLanguageModelV3 } from "ai/test";

import { eq, like } from "@acme/db";
import { CourtFeedEntry, CourtWatch } from "@acme/db/schema";

import type { CourtFeedItem } from "../scrapers/federal-courts-feed.js";

const DAY_MS = 24 * 60 * 60 * 1000;

void test(
  "the scout watches the cases a model rates highest, once a day, and never reopens a closed watch",
  { skip: !process.env.FEDERAL_COURTS_TEST_POSTGRES_URL },
  async () => {
    const url = process.env.FEDERAL_COURTS_TEST_POSTGRES_URL!;
    assert.ok(
      ["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname),
      "This fixture test only writes to a local database",
    );
    process.env.POSTGRES_URL = url;
    const { db } = await import("@acme/db/client");
    const store = await import("../scrapers/federal-courts-store.js");
    const { runScout } = await import("./run.js");

    const run = randomUUID().slice(0, 8);
    const guidBase = `https://ecf.dcd.uscourts.gov/cgi-bin/DktRpt.pl?scout-${run}`;
    const number = (n: number) => `9:97-cv-${run}${n}`;
    const now = new Date();
    const notice = (
      caseNumber: string,
      caption: string,
      entryType: string,
      ageDays: number,
    ): CourtFeedItem => ({
      guid: `${guidBase}&${caseNumber}&${entryType}`,
      entryType,
      courtCode: "dcd",
      caseNumber,
      caption,
      documentUrl: null,
      docketUrl: `${guidBase}&${caseNumber}`,
      defendant: null,
      publishedAt: new Date(now.valueOf() - ageDays * DAY_MS),
    });

    const cases = {
      top: number(1),
      second: number(2),
      lowScore: number(3),
      closed: number(4),
      manual: number(5),
      pension: number(6),
      staleScout: number(7),
      quietScout: number(8),
      quietManual: number(9),
      readded: number(10),
      quietNews: number(11),
    };
    const caption = {
      top: "STATE OF OHIO et al v. U.S. DEPARTMENT OF ENERGY",
      second: "WATCHDOG GROUP v. U.S. DEPARTMENT OF DEFENSE",
      lowScore: "ACME LLC v. U.S. DEPARTMENT OF COMMERCE",
      closed: "STATE OF TEXAS v. U.S. DEPARTMENT OF THE INTERIOR",
      manual: "STATE OF IOWA v. U.S. DEPARTMENT OF LABOR",
      pension: "CARPENTERS PENSION FUND v. BUILDER LLC",
    };
    const scores: Record<string, number> = {
      [cases.top]: 95,
      [cases.second]: 80,
      [cases.lowScore]: 60,
      [cases.closed]: 99,
    };
    let modelCalls = 0;
    let modelsDown = false;
    const model = new MockLanguageModelV3({
      doGenerate: async ({ prompt }) => {
        modelCalls++;
        const text = JSON.stringify(prompt);
        if (modelsDown && !new RegExp(`${cases.top}(?!\\d)`).test(text))
          throw new Error("Fixture model is down");
        // Cases from other fixtures in this database get no interest.
        const sent = [...text.matchAll(/9:\d+-cv-[0-9a-z]+/g)].map((m) => m[0]);
        const answers = [...new Set(sent)].map((caseNumber) => ({
          courtCode: "dcd",
          caseNumber,
          publicInterest: scores[caseNumber] ?? 0,
          reason: `Reason for ${caseNumber}.`,
        }));
        return {
          content: [
            { type: "text" as const, text: JSON.stringify({ cases: answers }) },
          ],
          finishReason: { unified: "stop" as const, raw: "stop" },
          usage: {
            inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
            outputTokens: { total: 1, text: 1, reasoning: 0 },
          },
          warnings: [],
        };
      },
    });
    const models = [{ model, modelVersion: "fixture:scout" }];
    const settings = { minScore: 75, maxNew: 1 };
    const watches = async () =>
      new Map(
        (
          await db
            .select()
            .from(CourtWatch)
            .where(like(CourtWatch.caseNumber, `9:97-cv-${run}%`))
        ).map((row) => [row.caseNumber, row]),
      );
    const olderThan = async (caseNumber: string, days: number) =>
      db
        .update(CourtWatch)
        .set({ createdAt: new Date(now.valueOf() - days * DAY_MS) })
        .where(eq(CourtWatch.caseNumber, caseNumber));

    try {
      await store.storeFeedItems([
        notice(cases.top, caption.top, "Complaint", 1),
        notice(cases.second, caption.second, "Complaint", 2),
        notice(cases.lowScore, caption.lowScore, "Complaint", 1),
        notice(cases.closed, caption.closed, "Complaint", 1),
        notice(cases.manual, caption.manual, "Complaint", 1),
        notice(cases.pension, caption.pension, "Complaint", 1),
        notice(cases.staleScout, "STATE OF OHIO v. EPA", "Complaint", 61),
        // Enough cases for three scoring batches.
        ...Array.from({ length: 60 }, (_, n) =>
          notice(
            number(100 + n),
            "WIDGET LLC v. U.S. DEPARTMENT OF COMMERCE",
            "Complaint",
            3,
          ),
        ),
      ]);
      const watch = (
        caseNumber: string,
        addedBy: "scout" | "manual" | "news",
      ) =>
        store.addWatch({
          courtCode: "dcd",
          caseNumber,
          caption: "x",
          reason: "Fixture",
          addedBy,
        });
      await watch(cases.closed, "manual");
      assert.equal(await store.closeWatch("dcd", cases.closed), true);
      await watch(cases.manual, "manual");
      await watch(cases.staleScout, "scout");
      await watch(cases.quietScout, "scout");
      await watch(cases.quietManual, "manual");
      await watch(cases.readded, "scout");
      await olderThan(cases.readded, 70);
      await watch(cases.readded, "manual");
      await watch(cases.quietNews, "news");
      await olderThan(cases.staleScout, 200);
      await olderThan(cases.quietScout, 70);
      await olderThan(cases.quietManual, 70);
      await olderThan(cases.quietNews, 70);

      // A dry run reports the pick and the closings and writes nothing.
      const dry = await runScout({ apply: false, now, settings, models });
      assert.deepEqual(
        dry.picked.map((entry) => entry.candidate.caseNumber),
        [cases.top],
      );
      assert.ok(
        dry.closed.some((entry) => entry.caseNumber === cases.quietScout),
      );
      assert.equal((await watches()).has(cases.top), false);
      assert.equal((await watches()).get(cases.quietScout)?.status, "active");

      // When the models fail most batches, the few cases scored are not the
      // day's best, so nothing is added and a retry scores everything again.
      modelsDown = true;
      const outage = await runScout({ apply: true, now, settings, models });
      modelsDown = false;
      assert.ok(outage.failedBatches * 2 > outage.batches);
      assert.deepEqual(outage.picked, []);
      assert.equal((await watches()).has(cases.top), false);

      // Applying watches the best case, in the model's words, and closes the quiet scout watches.
      const first = await runScout({ apply: true, now, settings, models });
      assert.deepEqual(
        first.picked.map((entry) => entry.candidate.caseNumber),
        [cases.top],
      );
      let rows = await watches();
      assert.equal(rows.get(cases.top)?.addedBy, "scout");
      assert.equal(rows.get(cases.top)?.status, "active");
      assert.equal(rows.get(cases.top)?.reason, `Reason for ${cases.top}.`);
      assert.equal(rows.get(cases.top)?.caption, caption.top);
      assert.equal(rows.get(cases.second), undefined);
      assert.equal(rows.get(cases.lowScore), undefined);
      assert.equal(rows.get(cases.pension), undefined);
      assert.equal(rows.get(cases.staleScout)?.status, "closed");
      assert.equal(rows.get(cases.quietScout)?.status, "closed");
      assert.equal(rows.get(cases.quietNews)?.status, "closed");
      // A person's watch is never closed by the scout, however quiet.
      assert.equal(rows.get(cases.quietManual)?.status, "active");
      assert.equal(rows.get(cases.manual)?.addedBy, "manual");
      // A scout watch a person re-adds becomes theirs and is not closed.
      assert.equal(rows.get(cases.readded)?.addedBy, "manual");
      assert.equal(rows.get(cases.readded)?.status, "active");

      // The same day again: the allowance is used, so nothing is scored or
      // added, even after a person takes over the scout's pick.
      await watch(cases.top, "manual");
      const callsBefore = modelCalls;
      const again = await runScout({ apply: true, now, settings, models });
      assert.deepEqual(again.picked, []);
      assert.equal(modelCalls, callsBefore);

      // Tomorrow the next best case is watched. The closed case scored 99
      // and stays closed.
      const tomorrow = new Date(now.valueOf() + DAY_MS);
      await runScout({ apply: true, now: tomorrow, settings, models });
      rows = await watches();
      assert.equal(rows.get(cases.second)?.addedBy, "scout");
      assert.equal(rows.get(cases.closed)?.status, "closed");
      assert.equal(rows.get(cases.closed)?.addedBy, "manual");
      assert.equal(rows.get(cases.lowScore), undefined);
      assert.equal(
        await store.addAutomaticWatch({
          addedBy: "scout",
          courtCode: "dcd",
          caseNumber: cases.closed,
          caption: "x",
          reason: "y",
        }),
        false,
      );
      assert.equal((await watches()).get(cases.closed)?.status, "closed");
    } finally {
      try {
        await db
          .delete(CourtWatch)
          .where(like(CourtWatch.caseNumber, `9:97-cv-${run}%`));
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
