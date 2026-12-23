import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { TrillionGraph } from "@acme/validators";

import type { AdvisoryModel, ContradictionInput } from "../src/lib/debate/ai";
import type { Clash } from "../src/lib/debate/positions";

const evidence = (name: string) =>
  JSON.parse(
    readFileSync(
      new URL(`../../../docs/evidence/455/${name}`, import.meta.url),
      "utf8",
    ),
  ) as unknown;

/** Every value stored under `key`, at any depth. */
function valuesOf(json: unknown, key: string): unknown[] {
  if (Array.isArray(json))
    return (json as unknown[]).flatMap((j) => valuesOf(j, key));
  if (json && typeof json === "object")
    return Object.entries(json as Record<string, unknown>).flatMap(([k, v]) =>
      k === key ? [v, ...valuesOf(v, key)] : valuesOf(v, key),
    );
  return [];
}

void test(
  "private positions, contradictions and mascots against a real database",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();

    const { and, eq, inArray } = await import("@acme/db");
    const { db } = await import("@acme/db/client");
    const { CivicApiCache, Debate, DebatePosition, DebateProfile, user } =
      await import("@acme/db/schema");
    const reads = await import("../src/lib/debate/reads");
    const writes = await import("../src/lib/debate/writes");
    const { loadViewer } = await import("../src/lib/debate/store");
    const { createCaller } = await import("../src/root");

    const graph = evidence("prop40-graph.json") as TrillionGraph;
    const corpus = evidence("prop40-corpus.json") as {
      guide: Record<string, unknown>;
    };
    const guide = {
      ...corpus.guide,
      relationshipSources: graph.sources.map((s) => ({
        url: s.url,
        hash: s.documentHash,
      })),
    };
    const sorted = (o: Record<string, string>) =>
      JSON.stringify(o, Object.keys(o).sort());
    const cacheRows = [
      {
        endpoint: "ca-official-guide-v1",
        params: sorted({ electionDate: "2026-11-03", jurisdiction: "CA" }),
        responseData: guide,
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
    const names = new Map<string, string>();
    const person = async (name: string) => {
      const id = `debate-test-${randomUUID()}`;
      userIds.push(id);
      names.set(id, name);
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
        checkPassedAt: new Date(),
      });
      return id;
    };
    const as = async (id: string) => ({
      ...(await loadViewer(id)),
      userId: id,
    });
    const caller = (id: string) =>
      createCaller({
        db,
        session: { user: { id, name: names.get(id) ?? "" } },
        authApi: {},
      } as never);
    const rejectsWith = (promise: Promise<unknown>, code: string) =>
      assert.rejects(promise, (e: Error) => {
        assert.equal(e.message, code);
        return true;
      });

    t.after(async () => {
      await clearDebates();
      await clearCache();
      await db.delete(user).where(inArray(user.id, userIds));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    const priya = await person("Priya Sharma");
    const devon = await person("Devon King");
    const sam = await person("Sam Lee");

    const opened = await reads.forCrux(
      { number: "40", cruxId: "x-revenue" },
      await loadViewer(null),
    );
    const debateId = opened.id;
    const official = opened.arguments[0]?.id ?? "";

    const claim = await writes.postArgument(
      {
        debateId,
        side: "no",
        body: "Rich people can move away before the tax starts. Then the state collects far less.",
        steps: [],
      },
      await as(priya),
    );
    const challenge = await writes.respond(
      {
        targetPostId: claim.id,
        verb: "challenge",
        quote: { start: 0, end: 10, text: "Rich peopl" },
        body: "Most of their wealth is counted where they lived last year.",
      },
      await as(sam),
    );
    await writes.respond(
      {
        targetPostId: claim.id,
        verb: "condition",
        quote: { start: 0, end: 10, text: "Rich peopl" },
        body: "That holds only if the tax has no exit rule.",
      },
      await as(sam),
    );

    await t.test(
      "positions are private to the reader who holds them",
      async () => {
        const set = await caller(devon).debate.position({
          postId: claim.id,
          holds: true,
        });
        assert.equal(set.clash, null);

        const mineList = await reads.getDebate(debateId, await as(devon));
        const mineThread = await reads.thread(claim.id, await as(devon));
        assert.equal(
          mineList.arguments.find((a) => a.id === claim.id)?.viewer.position,
          true,
        );
        assert.equal(mineThread.post.viewer.position, true);
        assert.equal(
          mineThread.replies.find((r) => r.id === challenge.id)?.viewer
            .position,
          null,
        );

        const theirs = {
          list: await reads.getDebate(debateId, await as(sam)),
          thread: await reads.thread(claim.id, await as(sam)),
          map: await caller(sam).debate.map({ debateId }),
        };
        for (const response of [theirs.list, theirs.thread, theirs.map])
          assert.ok(
            valuesOf(response, "position").every((p) => p === null),
            "another reader sees no position",
          );
        assert.equal(
          JSON.stringify(await caller(devon).debate.map({ debateId })),
          JSON.stringify(await reads.map(debateId, await loadViewer(null))),
          "the holder's map is the signed-out map",
        );
        assert.deepEqual(
          valuesOf(mineThread, "position").length,
          valuesOf(theirs.thread, "position").length,
          "the response has the same shape for every reader",
        );
        assert.equal(
          valuesOf(
            await reads.getDebate(debateId, await loadViewer(null)),
            "position",
          ).filter((p) => p !== null).length,
          0,
        );
      },
    );

    const contradictions = (pairs: [string, string][]) => {
      const read: ContradictionInput[] = [];
      const advisory: AdvisoryModel = {
        check: () => Promise.resolve({ problems: [], moveToStep: null }),
        sourceFit: () => Promise.resolve(null),
        contradiction: (input) => {
          read.push(input);
          const index = input.others.findIndex((o) =>
            pairs.some(
              ([a, b]) =>
                (a === input.item.body && b === o.body) ||
                (b === input.item.body && a === o.body),
            ),
          );
          return Promise.resolve(
            index >= 0 ? { index, line: "both can't be true." } : null,
          );
        },
      };
      return { advisory, read };
    };
    const officialBody =
      opened.arguments.find((a) => a.id === official)?.body ?? "";
    const held = (id: string, how: "agreed" | "posted", body: string) => ({
      postId: id,
      body,
      how,
    });
    const shape = (clash: Clash | null) =>
      clash && {
        line: clash.line,
        item: held(clash.item.postId, clash.item.how, clash.item.body),
        other: held(clash.other.postId, clash.other.how, clash.other.body),
      };

    await t.test(
      "an agree that can't be true alongside another held post returns a private clash, linked or not",
      async () => {
        const { advisory, read } = contradictions([
          [officialBody.slice(0, 600), claim.body],
        ]);
        const first = await writes.position(
          { postId: claim.id, holds: true },
          await as(devon),
          advisory,
        );
        assert.equal(first.clash, null);
        assert.equal(read.length, 0, "nothing else held, no model call");

        const found = await writes.position(
          { postId: official, holds: true },
          await as(devon),
          advisory,
        );
        assert.equal(read.length, 1);
        assert.deepEqual(
          read[0]?.others.map((o) => o.body),
          [claim.body],
        );
        assert.equal(found.clash?.item.postId, official);
        assert.deepEqual(shape(found.clash)?.other, {
          postId: claim.id,
          how: "agreed",
          body: claim.body,
        });
        assert.equal(found.clash.line, "both can't be true.");
        assert.equal(found.clash.other.name, "Priya S.");

        const disagree = await writes.position(
          { postId: official, holds: false },
          await as(devon),
          advisory,
        );
        assert.equal(disagree.clash, null);
        assert.equal(read.length, 1, "a disagree asks nothing");

        const unchecked = await writes.position(
          { postId: official, holds: true },
          await as(devon),
          null,
        );
        assert.equal(unchecked.clash, null, "no model, no prompt");
        const broken: AdvisoryModel = {
          ...advisory,
          contradiction: () => Promise.reject(new Error("model down")),
        };
        const failed = await writes.position(
          { postId: official, holds: true },
          await as(devon),
          broken,
        );
        assert.equal(failed.clash, null, "a failed check is no prompt");
        await writes.position(
          { postId: official, holds: null },
          await as(devon),
          null,
        );
      },
    );

    await t.test(
      "a new post is checked against what its writer agreed with",
      async () => {
        const mine = await writes.postArgument(
          {
            debateId,
            side: "yes",
            body: "Nobody can move their wealth away fast enough to dodge it.",
            steps: [],
          },
          await as(devon),
        );
        const { advisory, read } = contradictions([[mine.body, claim.body]]);
        const after = await writes.clashAfterPost(
          mine.id,
          await as(devon),
          advisory,
        );
        assert.deepEqual(shape(after.clash), {
          line: "both can't be true.",
          item: { postId: mine.id, how: "posted", body: mine.body },
          other: { postId: claim.id, how: "agreed", body: claim.body },
        });
        await rejectsWith(
          writes.clashAfterPost(claim.id, await as(devon), advisory),
          "NOT_YOURS",
        );

        await writes.position(
          { postId: official, holds: true },
          await as(sam),
          advisory,
        );
        const samsRead = read.at(-1);
        assert.ok(
          samsRead &&
            [samsRead.item, ...samsRead.others].every(
              (o) => o.body !== mine.body && o.body !== claim.body,
            ),
          "another reader's check never reads Devon's posts or thumbs",
        );
        await writes.position(
          { postId: official, holds: null },
          await as(sam),
          null,
        );
        await writes.remove(mine.id, await as(devon));
      },
    );

    await t.test("a conceded claim is no longer held", async () => {
      const { advisory, read } = contradictions([]);
      await writes.concede({ requestId: challenge.id }, await as(priya));
      await writes.position(
        { postId: official, holds: true },
        await as(devon),
        advisory,
      );
      assert.equal(read.length, 0, "only one post is still held");
    });

    await t.test(
      "your own post and removed posts take no position",
      async () => {
        await rejectsWith(
          caller(priya).debate.position({ postId: claim.id, holds: true }),
          "OWN_POST",
        );
        const gone = await writes.postArgument(
          {
            debateId,
            side: "yes",
            body: "The money would fund schools and nothing else.",
            steps: [],
          },
          await as(priya),
        );
        await writes.remove(gone.id, await as(priya));
        await rejectsWith(
          caller(devon).debate.position({ postId: gone.id, holds: true }),
          "TARGET_REMOVED",
        );
      },
    );

    await t.test("positions are stored once per reader and post", async () => {
      await caller(devon).debate.position({ postId: official, holds: false });
      const rows = await db
        .select()
        .from(DebatePosition)
        .where(
          and(
            eq(DebatePosition.userId, devon),
            eq(DebatePosition.postId, official),
          ),
        );
      assert.equal(rows.length, 1);
      assert.equal(rows[0]?.holds, false);
    });

    await t.test(
      "a chosen mascot shows on the author and the viewer",
      async () => {
        assert.equal((await reads.viewerSummary(null)).mascot, null);
        assert.deepEqual(
          await caller(priya).debate.setMascot({ mascot: "moon" }),
          {
            mascot: "moon",
          },
        );
        const list = await reads.getDebate(debateId, await as(sam));
        const author = list.arguments.find((a) => a.id === claim.id)?.author;
        assert.equal(author?.kind === "person" && author.mascot, "moon");
        const you = await caller(priya).debate.viewer();
        assert.equal(you.mascot, "moon");
        assert.equal(
          (await caller(priya).debate.profileSettings()).mascot,
          "moon",
        );

        const noProfile = `debate-test-${randomUUID()}`;
        userIds.push(noProfile);
        await db.insert(user).values({
          id: noProfile,
          name: "Fresh Face",
          email: `${noProfile}@example.test`,
          emailVerified: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        names.set(noProfile, "Fresh Face");
        await caller(noProfile).debate.setMascot({ mascot: "bean" });
        assert.equal((await caller(noProfile).debate.viewer()).mascot, "bean");
        await caller(noProfile).debate.setMascot({ mascot: null });
        assert.equal((await caller(noProfile).debate.viewer()).mascot, null);

        await assert.rejects(
          caller(priya).debate.setMascot({ mascot: "dragon" as never }),
        );
        assert.equal((await caller(priya).debate.viewer()).mascot, "moon");
      },
    );

    await t.test("question list facts and the map", async () => {
      const list = await reads.getDebate(debateId, await as(sam));
      const card = list.arguments.find((a) => a.id === claim.id);
      assert.deepEqual(
        card?.repliers.map((r) => r.name),
        ["Sam L."],
      );
      assert.equal(card.proofAsked, false);
      const officialCard = list.arguments.find((a) => a.id === official);
      assert.equal(officialCard?.openChallenges, 0);

      const nodes = await caller(sam).debate.map({ debateId });
      assert.ok(nodes.every((n) => n.body.length <= 140));
      assert.equal(
        nodes.find((n) => n.id === challenge.id)?.parentId,
        claim.id,
      );
      assert.equal(nodes.find((n) => n.id === challenge.id)?.closed, true);
    });
  },
);
