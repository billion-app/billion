import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { SourceQuoteInput, TrillionGraph } from "@acme/validators";

import type { PageRead } from "../src/lib/debate/fetch-page";

const evidence = (name: string) =>
  JSON.parse(
    readFileSync(
      new URL(`../../../docs/evidence/455/${name}`, import.meta.url),
      "utf8",
    ),
  ) as unknown;

const ARTICLE = `${"Background on the state budget and its history. ".repeat(12)}
The Legislative Analyst’s Office estimates the tax would raise “tens of billions of dollars” over five years — though some of the wealthiest residents could move before it takes effect.`;

void test(
  "a quoted source is stored with what Billion could establish, and never blocks a post",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();

    const { and, eq, inArray, sql } = await import("@acme/db");
    const { db } = await import("@acme/db/client");
    const {
      CivicApiCache,
      Debate,
      DebateAiUsage,
      DebatePost,
      DebateProfile,
      DebateSourceSnapshot,
      user,
    } = await import("@acme/db/schema");
    const { SOURCE_FETCH_BUDGET } = await import("../src/lib/debate/evidence");
    const reads = await import("../src/lib/debate/reads");
    const writes = await import("../src/lib/debate/writes");
    const files = await import("../src/lib/debate/evidence-files");
    const { loadViewer } = await import("../src/lib/debate/store");

    const graph = evidence("prop40-graph.json") as TrillionGraph;
    const corpus = evidence("prop40-corpus.json") as {
      guide: Record<string, unknown>;
    };
    const sorted = (o: Record<string, string>) =>
      JSON.stringify(o, Object.keys(o).sort());
    const cacheRows = [
      {
        endpoint: "ca-official-guide-v1",
        params: sorted({ electionDate: "2026-11-03", jurisdiction: "CA" }),
        responseData: {
          ...corpus.guide,
          relationshipSources: graph.sources.map((s) => ({
            url: s.url,
            hash: s.documentHash,
          })),
        },
      },
      {
        endpoint: "trillion-v1",
        params: sorted({ electionDate: "2026-11-03", number: "40" }),
        responseData: graph,
      },
    ];
    const clearCache = () =>
      db.delete(CivicApiCache).where(
        and(
          eq(CivicApiCache.addressHash, "__global__"),
          inArray(
            CivicApiCache.endpoint,
            cacheRows.map((r) => r.endpoint),
          ),
        ),
      );
    const clearDebates = () =>
      db
        .delete(Debate)
        .where(
          and(
            eq(Debate.electionDate, "2026-11-03"),
            eq(Debate.measureNumber, "40"),
          ),
        );
    const testUrl = (path: string) => `https://evidence-test.example/${path}`;
    const snapshotUrls: string[] = [];
    await clearCache();
    await clearDebates();
    await db.insert(CivicApiCache).values(
      cacheRows.map((r) => ({
        ...r,
        addressHash: "__global__",
        expiresAt: new Date(Date.now() + 3_600_000),
      })),
    );

    const userIds: string[] = [];
    const person = async (name: string, checked = true) => {
      const id = `evidence-test-${randomUUID()}`;
      userIds.push(id);
      await db.insert(user).values({
        id,
        name,
        email: `${id}@example.test`,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await db.insert(DebateProfile).values({
        userId: id,
        stats: {
          karma: false,
          mindsChanged: false,
          ownMindChanges: false,
          wellArgued: false,
          frameworks: false,
        },
        checkPassedAt: checked ? new Date() : null,
      });
      return id;
    };
    const as = async (id: string) => ({
      ...(await loadViewer(id)),
      userId: id,
    });
    t.after(async () => {
      await clearDebates();
      await clearCache();
      await db
        .delete(DebateSourceSnapshot)
        .where(inArray(DebateSourceSnapshot.url, snapshotUrls));
      await db.delete(user).where(inArray(user.id, userIds));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    const priya = await person("Priya Sharma");
    const devon = await person("Devon King");
    const debate = await reads.forCrux(
      { number: "40", cruxId: "x-revenue" },
      await loadViewer(null),
    );

    const fetched: string[] = [];
    const fakeWeb = (pages: Record<string, PageRead>) => ({
      fetchPage(url: string) {
        fetched.push(url);
        return Promise.resolve(
          pages[url] ?? {
            kind: "unread" as const,
            reason: "timeout" as const,
            finalUrl: url,
            httpStatus: null,
            contentType: null,
          },
        );
      },
    });
    const page = (url: string, text: string): PageRead => ({
      kind: "read",
      finalUrl: url,
      httpStatus: 200,
      contentType: "text/html",
      text,
      paywalled: false,
    });
    const web = fakeWeb({
      [testUrl("article")]: page(testUrl("article"), ARTICLE),
      [testUrl("other")]: page(testUrl("other"), ARTICLE),
    });
    let posted = 0;
    // These tests post far more than a person may in an hour, so earlier
    // posts are moved out of the write cap's window first.
    const forgetRecentPosts = (writer: string) =>
      db
        .update(DebatePost)
        .set({ createdAt: sql`${DebatePost.createdAt} - interval '2 days'` })
        .where(eq(DebatePost.authorId, writer));
    const post = async (source: SourceQuoteInput, writer = priya) => {
      if (source.url) snapshotUrls.push(source.url);
      await forgetRecentPosts(writer);
      return as(writer).then((w) =>
        writes.postArgument(
          {
            debateId: debate.id,
            side: "no",
            // New words each time: the same words twice in a debate are refused.
            body: `The money it raises depends on who stays (${++posted}).`,
            steps: [],
            source,
          },
          w,
          { evidence: web },
        ),
      );
    };
    const jpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      Buffer.alloc(2000, 7),
    ]);
    const upload = async (owner: string) =>
      (
        await files.uploadScreenshot(
          { contentType: "image/jpeg", data: jpeg.toString("base64") },
          owner,
        )
      ).id;

    await t.test(
      "pasted words found on the page are checked against a saved copy",
      async () => {
        const card = await post({
          via: "pasted",
          url: testUrl("article"),
          text: `estimates the tax would raise "tens of billions of dollars" over five years - though`,
        });
        assert.equal(card.source?.check, "checked");
        assert.equal(card.source.label, "evidence-test.example");
        assert.ok(
          card.source.checkedAt &&
            Date.now() - new Date(card.source.checkedAt).getTime() < 60_000,
          "a checked quote says when Billion read the page",
        );
        assert.ok(card.source.snapshotId);
        const copy = await files.readSnapshot(card.source.snapshotId);
        assert.equal(copy?.text, ARTICLE);
      },
    );

    await t.test("a page read moments ago is not fetched again", async () => {
      const before = fetched.length;
      const card = await post({
        via: "pasted",
        url: testUrl("article"),
        text: "some of the wealthiest residents could move",
      });
      assert.equal(card.source?.check, "checked");
      assert.equal(fetched.length, before);
    });

    await t.test(
      "words missing from a page Billion read are posted as not found",
      async () => {
        const card = await post({
          via: "pasted",
          url: testUrl("other"),
          text: "the tax would raise exactly forty billion dollars",
        });
        assert.equal(card.source?.check, "not_found");
        assert.ok(
          card.source.snapshotId,
          "readers can see the page it was checked against",
        );
      },
    );

    await t.test(
      "a quote stitched from short fragments is posted unchecked, never checked or not found",
      async () => {
        const before = fetched.length;
        const onThePage = await post({
          via: "pasted",
          url: testUrl("article"),
          text: "the tax … raise … billions",
        });
        assert.equal(onThePage.source?.check, "unchecked");
        const notOnThePage = await post({
          via: "pasted",
          url: testUrl("article"),
          text: "the tax would raise … exactly forty billion dollars … every single year",
        });
        assert.equal(notOnThePage.source?.check, "unchecked");
        const fourParts = await post({
          via: "pasted",
          url: testUrl("article"),
          text: "The Legislative Analyst’s Office … estimates the tax would raise … tens of billions of dollars … over five years",
        });
        assert.equal(fourParts.source?.check, "unchecked");
        assert.equal(fetched.length, before, "nothing fetched to check it");
      },
    );

    await t.test("a page Billion can't read is posted unchecked", async () => {
      const card = await post({
        via: "pasted",
        url: testUrl("paywalled-or-down"),
        text: "the tax would raise tens of billions",
      });
      assert.equal(card.source?.check, "unchecked");
      assert.equal(card.source.snapshotId, null);
      const [kept] = await db
        .select()
        .from(DebateSourceSnapshot)
        .where(eq(DebateSourceSnapshot.url, testUrl("paywalled-or-down")));
      assert.deepEqual(
        [kept?.status, kept?.reason, kept?.text],
        ["unread", "timeout", null],
      );
    });

    await t.test(
      "a screenshot of a page that can't be read is posted unchecked, with the screenshot as evidence, dated by the post",
      async () => {
        const screenshotId = await upload(priya);
        const card = await post({
          via: "screenshot",
          url: testUrl("screenshot-only"),
          screenshotId,
          text: "Residents worth more than one billion dollars would pay once.",
        });
        assert.deepEqual(
          [card.source?.check, card.source?.screenshotId, card.source?.url],
          ["unchecked", screenshotId, testUrl("screenshot-only")],
        );
        assert.ok(
          card.source?.checkedAt,
          "an unchecked source still shows when it was added",
        );
        const image = await files.readScreenshot(screenshotId);
        assert.equal(image?.contentType, "image/jpeg");
        assert.deepEqual(image.data, jpeg);
      },
    );

    await t.test(
      "words read from a screenshot match through OCR misreads",
      async () => {
        const card = await post({
          via: "screenshot",
          url: testUrl("article"),
          screenshotId: await upload(priya),
          text: "estimates the tax wou1d raise tens of bi11ions of dollars over five years though",
        });
        assert.equal(card.source?.check, "checked");
      },
    );

    await t.test(
      "the measure's own documents are matched against their captured copies",
      async () => {
        const [passage] = await reads.debatePassages(debate.id, "firefighters");
        assert.ok(passage);
        const before = fetched.length;
        const card = await post({
          via: "pasted",
          url: passage.url,
          text: passage.text,
        });
        assert.equal(
          fetched.length,
          before,
          "no fetch for a captured document",
        );
        assert.equal(card.source?.check, "checked");
        assert.equal(card.source.label, passage.label);
        assert.ok(card.source.snapshotId);
        const notThere = await post({
          via: "pasted",
          url: passage.url,
          text: "firefighters would be paid twice as much as teachers",
        });
        assert.equal(notThere.source?.check, "not_found");
      },
    );

    await t.test(
      "Add proof carries a checked source the same way",
      async () => {
        const ask = await writes.respond(
          {
            targetPostId: (
              await post({
                via: "pasted",
                url: testUrl("article"),
                text: "some of the wealthiest residents could move",
              })
            ).id,
            verb: "ask_proof",
            quote: { start: 0, end: 9, text: "The money" },
            body: "Where does that number come from?",
          },
          await as(devon),
        );
        const proof = await writes.respond(
          {
            targetPostId: ask.id,
            verb: "proof",
            quote: { start: 0, end: 5, text: "Where" },
            body: "From the analyst's estimate.",
            source: {
              via: "pasted",
              url: testUrl("article"),
              text: "tens of billions of dollars over five years",
            },
          },
          await as(priya),
          { evidence: web },
        );
        assert.equal(proof.source?.check, "checked");
      },
    );

    await t.test("a response the rules refuse fetches nothing", async () => {
      const target = await post({
        via: "pasted",
        url: testUrl("article"),
        text: "some of the wealthiest residents could move",
      });
      const newcomer = await person("Nia Brooks", false);
      const ask = (n: number) =>
        as(newcomer).then((w) =>
          writes.respond(
            {
              targetPostId: target.id,
              verb: "ask_proof",
              quote: { start: 0, end: 9, text: "The money" },
              body: `Where does that number come from? (${n})`,
              source: {
                via: "pasted",
                url: testUrl(`ask-${n}`),
                text: "the tax would raise tens of billions",
              },
            },
            w,
            { evidence: web },
          ),
        );
      for (const n of [1, 2, 3]) {
        snapshotUrls.push(testUrl(`ask-${n}`));
        await ask(n);
      }
      const before = fetched.length;
      await assert.rejects(ask(4), (e: Error) => e.message === "ASK_PROOF_CAP");
      await assert.rejects(
        as(priya).then((w) =>
          writes.respond(
            {
              targetPostId: target.id,
              verb: "back_up",
              quote: { start: 0, end: 9, text: "Not there" },
              body: "Backing my own words.",
              source: {
                via: "pasted",
                url: testUrl("own"),
                text: "the tax would raise tens of billions",
              },
            },
            w,
            { evidence: web },
          ),
        ),
        (e: Error) => e.message === "OWN_POST",
      );
      assert.equal(fetched.length, before);
    });

    await t.test(
      "past a person's fetch budget, a link is stored unchecked and the post still goes up",
      async () => {
        const sam = await person("Sam Lee");
        const usedFetches = () =>
          db
            .select()
            .from(DebateAiUsage)
            .where(
              and(
                eq(DebateAiUsage.userId, sam),
                eq(DebateAiUsage.purpose, "fetch"),
              ),
            );
        snapshotUrls.push(testUrl("budget-1"), testUrl("budget-2"));
        const first = await post(
          {
            via: "pasted",
            url: testUrl("budget-1"),
            text: "the tax would raise tens of billions",
          },
          sam,
        );
        assert.equal(first.source?.check, "unchecked");
        assert.equal((await usedFetches()).length, 1, "a fetch is counted");
        await db.insert(DebateAiUsage).values(
          Array.from({ length: SOURCE_FETCH_BUDGET.perHour - 1 }, () => ({
            userId: sam,
            purpose: "fetch" as const,
          })),
        );
        const before = fetched.length;
        const over = await post(
          {
            via: "pasted",
            url: testUrl("budget-2"),
            text: "the tax would raise tens of billions",
          },
          sam,
        );
        assert.equal(over.source?.check, "unchecked");
        assert.equal(fetched.length, before, "no fetch past the hourly budget");
        const reused = await post(
          {
            via: "pasted",
            url: testUrl("article"),
            text: "some of the wealthiest residents could move",
          },
          sam,
        );
        assert.equal(reused.source?.check, "checked", "a recent read is free");

        await db.delete(DebateAiUsage).where(eq(DebateAiUsage.userId, sam));
        await db.insert(DebateAiUsage).values(
          Array.from({ length: SOURCE_FETCH_BUDGET.perDay }, () => ({
            userId: sam,
            purpose: "fetch" as const,
            createdAt: new Date(Date.now() - 2 * 3_600_000),
          })),
        );
        await post(
          {
            via: "pasted",
            url: testUrl("budget-2"),
            text: "the tax would raise tens of billions",
          },
          sam,
        );
        assert.equal(fetched.length, before, "no fetch past the daily budget");
      },
    );

    await t.test("only your own screenshot can be attached", async () => {
      const devons = await upload(devon);
      await assert.rejects(
        post({
          via: "screenshot",
          url: testUrl("article"),
          screenshotId: devons,
          text: "Words someone else captured.",
        }),
        (e: Error) => e.message === "SCREENSHOT_NOT_FOUND",
      );
    });

    await t.test(
      "uploads must be small images, and are capped per person",
      async () => {
        await assert.rejects(
          files.uploadScreenshot(
            { contentType: "image/png", data: jpeg.toString("base64") },
            devon,
          ),
          (e: Error) => e.message === "SCREENSHOT_INVALID",
        );
        const huge = Buffer.concat([
          jpeg,
          Buffer.alloc(files.MAX_SCREENSHOT_BYTES),
        ]);
        await assert.rejects(
          files.uploadScreenshot(
            { contentType: "image/jpeg", data: huge.toString("base64") },
            devon,
          ),
          (e: Error) => e.message === "SCREENSHOT_TOO_LARGE",
        );
        const sam = await person("Sam Lee");
        for (let i = 0; i < files.SCREENSHOTS_PER_HOUR; i++) await upload(sam);
        await assert.rejects(
          upload(sam),
          (e: Error) => e.message === "SCREENSHOT_CAP",
        );
      },
    );
  },
);
