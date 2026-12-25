import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { TrillionGraph } from "@acme/validators";
import { KARMA_POINTS } from "@acme/validators";

const evidence = (name: string) =>
  JSON.parse(
    readFileSync(
      new URL(`../../../docs/evidence/455/${name}`, import.meta.url),
      "utf8",
    ),
  ) as unknown;

void test(
  "the debate API enforces its rules against a real database",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();

    const { and, eq, inArray, ne } = await import("@acme/db");
    const { db } = await import("@acme/db/client");
    const {
      CivicApiCache,
      Debate,
      DebateAiUsage,
      DebatePost,
      DebateProfile,
      user,
    } = await import("@acme/db/schema");
    const reads = await import("../src/lib/debate/reads");
    const writes = await import("../src/lib/debate/writes");
    const { WRITE_LIMITS } = await import("../src/lib/debate/rules");
    const { loadViewer } = await import("../src/lib/debate/store");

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
    const person = async (name: string, checked: boolean) => {
      const id = `debate-test-${randomUUID()}`;
      userIds.push(id);
      await db.insert(user).values({
        id,
        name,
        email: `${id}@example.test`,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      if (checked)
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

    const priya = await person("Priya Sharma", true);
    const devon = await person("Devon King", true);
    const sam = await person("Sam Lee", true);
    const newcomer = await person("Nia Brooks", false);

    const anchor = { number: "40", cruxId: "x-revenue" };
    let debateId = "";

    await t.test(
      "opening a disputed question creates it once and seeds its ballot arguments once",
      async () => {
        const opened = await Promise.all(
          [1, 2, 3].map(async () =>
            reads.forCrux(anchor, await loadViewer(null)),
          ),
        );
        debateId = opened[0]?.id ?? "";
        assert.ok(opened.every((d) => d.id === debateId));
        const again = await reads.forCrux(anchor, await loadViewer(null));
        assert.equal(again.question, "How much money would it actually raise?");
        assert.deepEqual(
          again.arguments.map((a) => [
            a.author.kind,
            a.author.kind === "official" && a.author.name,
            a.side,
          ]),
          [
            ["official", "Prop 40 supporters", "yes"],
            ["official", "Prop 40 opponents", "no"],
          ],
        );
        assert.equal(again.measure?.number, "40");
        await rejectsWith(
          reads.forCrux(
            { number: "40", cruxId: "no-such-crux" },
            await loadViewer(null),
          ),
          "NOT_FOUND",
        );
      },
    );

    let priyaPost = "";
    await t.test(
      "posting an argument and challenging need the skills check",
      async () => {
        const argument = {
          debateId,
          side: "no" as const,
          body: "Rich people can move away before the tax starts. Then the state collects far less.",
          steps: [],
        };
        await rejectsWith(
          writes.postArgument(argument, await as(newcomer)),
          "CHECK_REQUIRED",
        );
        const card = await writes.postArgument(argument, await as(priya));
        priyaPost = card.id;
        assert.equal(
          card.author.kind === "person" && card.author.name,
          "Priya S.",
        );
        await rejectsWith(
          writes.respond(
            {
              targetPostId: priyaPost,
              verb: "challenge",
              quote: { start: 0, end: 10, text: "Rich peopl" },
              body: "Most of their wealth is counted where they lived last year.",
            },
            await as(newcomer),
          ),
          "CHECK_REQUIRED",
        );
        const listed = await reads.getDebate(debateId, await loadViewer(null));
        assert.deepEqual(
          listed.arguments.map((a) => a.author.kind),
          ["official", "official", "person"],
        );
      },
    );

    await t.test("a quote must be the exact words of its target", async () => {
      await rejectsWith(
        writes.respond(
          {
            targetPostId: priyaPost,
            verb: "challenge",
            quote: { start: 0, end: 10, text: "Poor peopl" },
            body: "That is not what the measure says about moving.",
          },
          await as(devon),
        ),
        "QUOTE_MISMATCH",
      );
    });

    await t.test("phone numbers and email addresses are blocked", async () => {
      await rejectsWith(
        writes.respond(
          {
            targetPostId: priyaPost,
            verb: "back_up",
            quote: { start: 0, end: 10, text: "Rich peopl" },
            body: "Email me at devon@example.com for the study.",
          },
          await as(devon),
        ),
        "PRIVATE_INFO",
      );
    });

    await t.test(
      "before the check, a fourth ask for proof in a day is refused even when sent at once",
      async () => {
        const viewer = await as(newcomer);
        const results = await Promise.allSettled(
          [1, 2, 3, 4].map((n) =>
            writes.respond(
              {
                targetPostId: priyaPost,
                verb: "ask_proof",
                quote: { start: 0, end: 10, text: "Rich peopl" },
                // Distinct words, so only the cap can refuse one.
                body: `Which study shows people leave before a tax? (${n})`,
              },
              viewer,
            ),
          ),
        );
        assert.equal(results.filter((r) => r.status === "fulfilled").length, 3);
        const refused = results.find((r) => r.status === "rejected");
        assert.equal(
          refused?.status === "rejected" && (refused.reason as Error).message,
          "ASK_PROOF_CAP",
        );
        assert.equal((await loadViewer(newcomer)).askProofLeft, 0);
      },
    );

    await t.test(
      "a challenge is owed until answered; a one-tap answer must fit the request",
      async () => {
        const before = (
          await reads.viewerSummary({ id: priya, name: "Priya Sharma" })
        ).owedCount;
        const challenge = await writes.respond(
          {
            targetPostId: priyaPost,
            verb: "challenge",
            quote: {
              start: 0,
              end: 47,
              text: "Rich people can move away before the tax starts",
            },
            body: "The tax counts where they lived in January 2026, so leaving now does not help.",
          },
          await as(devon),
        );
        assert.equal(challenge.target.isRoot, true);
        const inbox = await reads.inbox(await as(priya));
        assert.equal(inbox.owed.length, before + 1);
        assert.ok(
          inbox.owed.some(
            (o) => o.request.id === challenge.id && o.request.owedByYou,
          ),
        );
        const card = (
          await reads.getDebate(debateId, await as(priya))
        ).arguments.find((a) => a.id === priyaPost);
        assert.equal(card?.waitingOnYou, before + 1);

        await rejectsWith(
          writes.concede({ requestId: challenge.id }, await as(devon)),
          "NOT_YOURS",
        );
        const answer = await writes.respond(
          {
            targetPostId: challenge.id,
            verb: "challenge",
            quote: { start: 0, end: 7, text: "The tax" },
            body: "People who already left last year are not counted at all.",
          },
          await as(priya),
        );
        assert.equal(answer.target.isRoot, false);
        const answeredAt = (
          await reads.viewerSummary({ id: priya, name: "Priya Sharma" })
        ).lastActiveAt;
        assert.ok(answeredAt, "answering counts as taking part");
        assert.ok(Date.now() - new Date(answeredAt).getTime() < 60_000);
        const thread = await reads.thread(priyaPost, await as(priya));
        assert.equal(
          thread.replies.find((r) => r.id === challenge.id)?.resolution,
          "answered",
        );
        assert.equal((await reads.inbox(await as(priya))).owed.length, before);

        const condition = await writes.respond(
          {
            targetPostId: priyaPost,
            verb: "condition",
            quote: { start: 0, end: 10, text: "Rich peopl" },
            body: "Only if the state can't tax wealth held in trusts.",
          },
          await as(sam),
        );
        assert.equal(condition.kind, "condition");
        const record = (await reads.inbox(await as(priya))).record;
        assert.ok(record.answered >= 1 && record.of >= record.answered);
      },
    );

    await t.test(
      "an ask for proof is answered with proof only by the author asked",
      async () => {
        const thread = await reads.thread(priyaPost, await loadViewer(null));
        const ask = thread.replies.find((r) => r.kind === "ask_proof");
        assert.ok(ask);
        const proof = {
          targetPostId: ask.id,
          verb: "proof" as const,
          quote: { start: 0, end: 5, text: "Which" },
          body: "The Legislative Analyst says some taxpayers could leave the state.",
        };
        await rejectsWith(
          writes.respond(proof, await as(devon)),
          "PROOF_NOT_YOURS",
        );
        const reply = await writes.respond(proof, await as(priya));
        assert.equal(reply.kind, "proof");
      },
    );

    await t.test(
      "well argued counts only people who challenged the post, and crosses go privately to the author",
      async () => {
        const yes = {
          sourceSaysWhatItClaims: true,
          answersThisExactStep: true,
          noStepSkipped: true,
          arguesTheClaim: true,
        };
        await rejectsWith(
          writes.review({ postId: priyaPost, checks: yes }, await as(newcomer)),
          "CHECK_REQUIRED",
        );
        await rejectsWith(
          writes.review({ postId: priyaPost, checks: yes }, await as(priya)),
          "OWN_POST",
        );
        // Devon challenged; Sam only added a condition.
        await writes.review(
          { postId: priyaPost, checks: yes },
          await as(devon),
        );
        const after = await writes.review(
          { postId: priyaPost, checks: { ...yes, noStepSkipped: false } },
          await as(sam),
        );
        assert.deepEqual(after.signals.wellArgued, { yes: 1, of: 1 });
        const why = await reads.why(priyaPost, await loadViewer(null));
        assert.equal(why.challengerCount, 1);
        // A challenger's cross reaches only the author, never the public tally.
        await writes.review(
          { postId: priyaPost, checks: { ...yes, arguesTheClaim: false } },
          await as(devon),
        );
        const crossed = await reads.why(priyaPost, await loadViewer(null));
        assert.deepEqual(
          crossed.reviews,
          {
            sourceSaysWhatItClaims: 0,
            answersThisExactStep: 0,
            noStepSkipped: 0,
            arguesTheClaim: 0,
          },
          "one reviewer's ticks would show which box they crossed",
        );
        await writes.review(
          { postId: priyaPost, checks: yes },
          await as(devon),
        );
        const crosses = (await reads.inbox(await as(priya))).crosses;
        assert.deepEqual(
          crosses.map((c) => [c.postId, c.failedChecks]),
          [[priyaPost, ["noStepSkipped"]]],
        );
      },
    );

    await t.test(
      "per-check ticks show only once three challengers have reviewed",
      async () => {
        const ana = await person("Ana Ruiz", true);
        const card = await writes.postArgument(
          {
            debateId,
            side: "yes",
            body: "The tax falls on very few people. Most residents pay nothing.",
            steps: [],
          },
          await as(ana),
        );
        const all = {
          sourceSaysWhatItClaims: true,
          answersThisExactStep: true,
          noStepSkipped: true,
          arguesTheClaim: true,
        };
        const challengeAndReview = async (
          id: string,
          checks: typeof all | Record<keyof typeof all, boolean>,
        ) => {
          await writes.respond(
            {
              targetPostId: card.id,
              verb: "challenge",
              quote: { start: 0, end: 7, text: "The tax" },
              body: "Few people pay it, but they pay most of the state's income tax.",
            },
            await as(id),
          );
          return writes.review({ postId: card.id, checks }, await as(id));
        };
        await challengeAndReview(devon, { ...all, noStepSkipped: false });
        const two = await challengeAndReview(priya, all);
        assert.deepEqual(two.signals.wellArgued, { yes: 1, of: 2 });
        const hidden = await reads.why(card.id, await loadViewer(null));
        assert.ok(Object.values(hidden.reviews).every((n) => n === 0));
        await challengeAndReview(sam, all);
        const shown = await reads.why(card.id, await loadViewer(null));
        assert.deepEqual(shown.reviews, {
          sourceSaysWhatItClaims: 3,
          answersThisExactStep: 3,
          noStepSkipped: 2,
          arguesTheClaim: 3,
        });
      },
    );

    await t.test(
      "changing your mind names the parts that did it, never on your own post",
      async () => {
        await rejectsWith(
          writes.changeMind(
            { postId: priyaPost, parts: [{ type: "sentence", index: 0 }] },
            await as(priya),
          ),
          "OWN_POST",
        );
        await rejectsWith(
          writes.changeMind(
            { postId: priyaPost, parts: [{ type: "source" }] },
            await as(newcomer),
          ),
          "PART_MISSING",
        );
        const view = await writes.changeMind(
          {
            postId: priyaPost,
            parts: [{ type: "sentence", index: 1 }],
            note: "I hadn't thought about that.",
          },
          await as(newcomer),
        );
        assert.equal(view.signals.mindChanges, 1);
        assert.equal(view.viewer.mindChanged, true);
        const reply = (
          await reads.thread(priyaPost, await as(newcomer))
        ).replies.find(
          (r) => !r.removed && r.author.kind === "person" && !r.author.isYou,
        );
        assert.ok(reply);
        await writes.changeMind(
          { postId: reply.id, parts: [{ type: "sentence", index: 0 }] },
          await as(newcomer),
        );
        const seen = async (viewer: Parameters<typeof reads.thread>[1]) =>
          (await reads.thread(priyaPost, viewer)).replies.find(
            (r) => r.id === reply.id,
          )?.viewer.mindChanged;
        assert.equal(await seen(await as(newcomer)), true);
        assert.equal(await seen(await loadViewer(null)), false);
        const why = await reads.why(priyaPost, await loadViewer(null));
        assert.equal(
          why.mindChanges[0]?.parts[0]?.text,
          "Then the state collects far less.",
        );
        const karma = await reads.profile(priya, await as(priya));
        // One unchecked mind change (3) and one challenger's clean review (5),
        // plus a point for each of the two requests she answered.
        assert.equal(karma.stats.karma, 3 + 5 + 1 + 1);
        const seenByOthers = await reads.profile(priya, await loadViewer(null));
        assert.deepEqual(seenByOthers.stats, {});
        const changedOn = (p: Awaited<ReturnType<typeof reads.profile>>) =>
          p.recent.mindChanges.some(
            (m) => m.note === "I hadn't thought about that.",
          );
        assert.ok(changedOn(await reads.profile(newcomer, await as(newcomer))));
        const hidden = await reads.profile(newcomer, await loadViewer(null));
        assert.equal(
          changedOn(hidden),
          false,
          "others don't see mind changes while the count is hidden",
        );
        assert.equal(hidden.stats.ownMindChanges, undefined);
        const settings = await reads.profileSettings(newcomer);
        await reads.setProfileSettings(newcomer, {
          ...settings,
          ownMindChanges: true,
        });
        assert.ok(
          changedOn(await reads.profile(newcomer, await loadViewer(null))),
          "showing the count lists them",
        );
        await reads.setProfileSettings(newcomer, settings);
      },
    );

    await t.test(
      "conceding is a mind change on both sides, once per debate, and closes the post",
      async () => {
        const karmaOf = async (id: string) =>
          (await reads.profile(id, await as(id))).stats.karma ?? 0;
        const argue = async (author: string, body: string) =>
          (
            await writes.postArgument(
              { debateId, side: "yes", body, steps: [] },
              await as(author),
            )
          ).id;

        const card = await argue(
          sam,
          "A wealth tax pays for schools. The state needs the money.",
        );
        const challenge = await writes.respond(
          {
            targetPostId: card,
            verb: "challenge",
            quote: { start: 0, end: 15, text: "A wealth tax pa" },
            body: "Only if the state can collect it before people move.",
          },
          await as(priya),
        );
        // The post has already earned a checked mind change from Devon.
        await writes.changeMind(
          { postId: card, parts: [{ type: "sentence", index: 0 }] },
          await as(devon),
        );
        const samBefore = await karmaOf(sam);
        const priyaBefore = await karmaOf(priya);

        const conceded = await writes.concede(
          { requestId: challenge.id },
          await as(sam),
        );
        assert.equal(conceded.resolution, "conceded");
        assert.equal(conceded.closed, true);
        const thread = await reads.thread(card, await as(sam));
        assert.equal(thread.post.closed, true);
        assert.equal(thread.post.conceded?.kind, "challenge");
        assert.equal(
          thread.post.conceded.author.kind === "person" &&
            thread.post.conceded.author.name,
          "Priya S.",
        );
        assert.ok(thread.replies.every((r) => r.closed));
        assert.ok(
          !(await reads.inbox(await as(sam))).owed.some(
            (o) => o.yourPost.id === card,
          ),
        );
        await rejectsWith(
          writes.respond(
            {
              targetPostId: card,
              verb: "back_up",
              quote: { start: 0, end: 15, text: "A wealth tax pa" },
              body: "I agree with this.",
            },
            await as(devon),
          ),
          "CONCEDED",
        );
        // He keeps the mind change the post already earned and gains his own.
        assert.equal(
          (await karmaOf(sam)) - samBefore,
          KARMA_POINTS.ownMindChanged,
        );
        // The challenger is credited for changing a checked mind.
        assert.equal(
          (await karmaOf(priya)) - priyaBefore,
          KARMA_POINTS.mindChangedByChecked,
        );
        assert.equal(
          (await reads.why(card, await as(sam))).mindChanges.length,
          1,
          "conceding keeps what the post already earned",
        );

        // A second concession in the same debate earns nothing more, on either
        // side: the credits are once per person per debate.
        const other = await argue(
          sam,
          "A wealth tax is simple to collect. Banks report holdings.",
        );
        const second = await writes.respond(
          {
            targetPostId: other,
            verb: "condition",
            quote: { start: 0, end: 12, text: "A wealth tax" },
            body: "Only if small businesses are exempt.",
          },
          await as(priya),
        );
        const samMid = await karmaOf(sam);
        const priyaMid = await karmaOf(priya);
        await writes.concede({ requestId: second.id }, await as(sam));
        assert.equal(await karmaOf(sam), samMid);
        assert.equal(await karmaOf(priya), priyaMid);
      },
    );

    await t.test(
      "Billion splits an official argument once, even when asked twice at once",
      async () => {
        const [official, other] = (
          await reads.getDebate(debateId, await loadViewer(null))
        ).arguments;
        assert.ok(official && other);
        let calls = 0;
        const splitter = {
          splitSteps: async () => {
            calls += 1;
            await new Promise((r) => setTimeout(r, 20));
            return [
              "Billionaires pay a one-time tax.",
              "It will raise about $100 billion.",
              "So health care keeps its funding.",
            ];
          },
        };
        assert.deepEqual(
          await reads.steps(official.id, await loadViewer(null), null),
          {
            available: false,
            steps: [],
          },
        );
        assert.deepEqual(
          await reads.steps(official.id, await loadViewer(null), splitter),
          { available: false, steps: [] },
          "an anonymous reader never starts a paid split",
        );
        assert.equal(calls, 0);
        const both = await Promise.all([
          reads.steps(official.id, await as(devon), splitter),
          reads.steps(official.id, await as(sam), splitter),
        ]);
        assert.equal(calls, 1, "concurrent first readers call the model once");
        const a = both.find((r) => r.available);
        assert.ok(a);
        assert.equal(a.steps.length, 3);
        assert.ok(a.steps.every((s) => s.wordedBy === "billion"));
        const cached = await reads.steps(
          official.id,
          await loadViewer(null),
          splitter,
        );
        assert.deepEqual(
          cached.steps.map((s) => s.id),
          a.steps.map((s) => s.id),
        );
        assert.equal(calls, 1);

        let failures = 0;
        const failing = {
          splitSteps: () => {
            failures += 1;
            return Promise.reject(new Error("model down"));
          },
        };
        assert.equal(
          (await reads.steps(other.id, await as(devon), failing)).available,
          false,
        );
        assert.equal(failures, 2, "one request tries twice");
        await reads.steps(other.id, await as(sam), failing);
        assert.equal(failures, 2, "a failed split waits a day");
        const [tried] = await db
          .select({ attempts: DebatePost.splitAttempts })
          .from(DebatePost)
          .where(eq(DebatePost.id, other.id));
        assert.equal(tried?.attempts, 1);
        await db
          .update(DebatePost)
          .set({ splitAttemptedAt: new Date(Date.now() - 25 * 3_600_000) })
          .where(eq(DebatePost.id, other.id));
        await db.insert(DebateAiUsage).values(
          Array.from({ length: reads.SPLIT_DAILY_CAP }, () => ({
            userId: newcomer,
            purpose: "split" as const,
          })),
        );
        await reads.steps(other.id, await as(newcomer), failing);
        assert.equal(failures, 2, "a person past the daily cap starts none");
        await reads.steps(other.id, await as(sam), failing);
        assert.equal(failures, 4, "a day later someone else may try again");

        const stepReply = await writes.respond(
          {
            targetPostId: official.id,
            targetStepId: a.steps[1]?.id,
            verb: "challenge",
            quote: { start: 20, end: 32, text: "$100 billion" },
            body: "The analyst says tens of billions, spread across several years.",
          },
          await as(devon),
        );
        assert.equal(stepReply.target.stepNumber, 2);
        const stepThread = await reads.stepThread(
          a.steps[1]?.id ?? "",
          await loadViewer(null),
        );
        assert.deepEqual(
          stepThread.replies.map((r) => r.id),
          [stepReply.id],
        );
        assert.equal(stepThread.step.responseCount, 1);
        // Requests on official posts leave nobody owing an answer.
        assert.equal(stepReply.owedByYou, false);

        const advisory = {
          check: () => Promise.resolve({ problems: [], moveToStep: 1 }),
          contradiction: () => Promise.resolve(null),
          sourceFit: ({ source }: { source: string }) =>
            source.includes("may")
              ? Promise.resolve({ message: "the quote says may, not will." })
              : Promise.reject(new Error("model down")),
        };
        const suggestion = await writes.suggest(
          {
            debateId,
            targetPostId: official.id,
            targetStepId: a.steps[1]?.id,
            verb: "challenge",
            body: "Only billionaires pay it.",
            sourceText: "Revenues may fall if residents move.",
          },
          await as(devon),
          advisory,
        );
        const { seal, ...advice } = suggestion;
        assert.deepEqual(advice, {
          problems: [],
          moveToStepId: a.steps[0]?.id,
          sourceFit: { message: "the quote says may, not will." },
        });
        assert.ok(seal, "a checked draft comes back sealed");
        const failedFit = await writes.suggest(
          {
            debateId,
            verb: "argument",
            body: "Revenue will fall.",
            sourceText: "Revenue fell sharply in 2020.",
          },
          await as(devon),
          advisory,
        );
        assert.equal(failedFit.sourceFit, null, "a failed check is no advice");
        assert.deepEqual(
          await writes.suggest(
            { debateId, verb: "argument", body: "Cope." },
            await as(devon),
            null,
          ),
          { problems: [], moveToStepId: null, sourceFit: null, seal: null },
          "an unchecked draft is never sealed",
        );
      },
    );

    await t.test(
      "framework debates exist to be found and used as steps",
      async () => {
        const found = await reads.searchDebates("consequences");
        const consequences = found.find(
          (d) => d.question === "Should laws be judged by their consequences?",
        );
        assert.ok(consequences);
        const card = await writes.postArgument(
          {
            debateId,
            side: "yes",
            body: "A tax should be judged by what it pays for.",
            steps: [
              {
                type: "debate",
                debateId: consequences.id,
                reason: "The case rests on what the money does.",
              },
            ],
            framework: "consequences",
          },
          await as(sam),
        );
        assert.equal(card.stepCount, 1);
        const steps = await reads.steps(card.id, await loadViewer(null), null);
        assert.equal(steps.steps[0]?.linkedDebate?.id, consequences.id);
        assert.equal(
          (await reads.searchDebates("consequences")).find(
            (d) => d.id === consequences.id,
          )?.usedIn,
          1,
        );
        await writes.remove(card.id, await as(sam));
        const listed = await reads.getDebate(debateId, await loadViewer(null));
        assert.ok(!listed.arguments.some((a) => a.id === card.id));
        await rejectsWith(writes.remove(priyaPost, await as(sam)), "NOT_YOURS");
      },
    );

    await t.test(
      "a newcomer is offered the most argued debates, one per measure",
      async () => {
        const starters = await reads.starterDebates();
        assert.equal(starters.length, 3);
        const counts = starters.map((d) => d.argumentCount);
        assert.deepEqual(
          counts,
          [...counts].sort((a, b) => b - a),
        );
        const measures = starters.flatMap((d) =>
          d.measure ? [d.measure] : [],
        );
        assert.deepEqual(
          measures.map((m) => m.number),
          ["40"],
        );
        assert.ok(measures[0]?.title);
      },
    );

    await t.test(
      "a removed argument's words leave every read: why, steps, profiles and quotes",
      async () => {
        const card = await writes.postArgument(
          {
            debateId,
            side: "yes",
            body: "Billionaires can afford it. The schools need the money.",
            steps: [
              { type: "text", text: "Billionaires have more than they need." },
              { type: "text", text: "So a small tax costs them little." },
            ],
          },
          await as(sam),
        );
        await writes.changeMind(
          { postId: card.id, parts: [{ type: "sentence", index: 1 }] },
          await as(newcomer),
        );
        const reply = await writes.respond(
          {
            targetPostId: card.id,
            verb: "challenge",
            quote: { start: 0, end: 27, text: "Billionaires can afford it." },
            body: "Some of their wealth is in companies they can't sell.",
          },
          await as(devon),
        );
        const [step] = (await reads.steps(card.id, await as(devon), null))
          .steps;
        assert.ok(step);
        await writes.remove(card.id, await as(sam));

        const anyone = await loadViewer(null);
        const why = await reads.why(card.id, anyone);
        assert.deepEqual(
          why.mindChanges.map((m) => m.parts.map((p) => p.text)),
          [[""]],
        );
        const steps = await reads.steps(card.id, anyone, null);
        assert.deepEqual(
          steps.steps.map((s) => [s.text, s.reason]),
          [
            ["", null],
            ["", null],
          ],
        );
        assert.equal((await reads.stepThread(step.id, anyone)).step.text, "");
        const changer = await reads.profile(newcomer, await as(newcomer));
        assert.ok(
          !changer.recent.mindChanges.some((m) => m.postId === card.id),
          "a removed post leaves the changer's profile",
        );
        const shown = (await reads.thread(card.id, anyone)).replies.find(
          (r) => r.id === reply.id,
        );
        assert.equal(shown?.body, reply.body, "the reply itself stays");
        assert.equal(shown.quote, null, "its quote of the removed post goes");
        assert.equal((await reads.thread(reply.id, anyone)).post.quote, null);
      },
    );

    await t.test(
      "a deleted account's placeholder shows as removed, from nobody",
      async () => {
        const [placeholder] = await db
          .insert(DebatePost)
          .values({
            debateId,
            kind: "argument",
            body: "",
            removedAt: new Date(),
          })
          .returning({ id: DebatePost.id });
        assert.ok(placeholder);
        await db.insert(DebatePost).values({
          debateId,
          kind: "back_up",
          authorId: devon,
          parentId: placeholder.id,
          quote: { start: 0, end: 4, text: "gone" },
          body: "This still stands on its own.",
        });
        const listed = await reads.getDebate(debateId, await as(devon));
        const card = listed.arguments.find((a) => a.id === placeholder.id);
        assert.deepEqual(card?.author, { kind: "deleted" });
        assert.equal(card.removed, true);
        const thread = await reads.thread(placeholder.id, await as(devon));
        assert.equal(thread.replies[0]?.target.name, "Deleted account");
      },
    );

    await t.test(
      "source passages come from the measure's captured documents",
      async () => {
        const passages = await reads.debatePassages(debateId, "firefighters");
        assert.ok(passages.length > 0);
        assert.ok(
          passages.every((p) => p.text.toLowerCase().includes("firefighters")),
        );
      },
    );
    await t.test(
      "Your turn counts a concession as answered and drops the requests it closed",
      async () => {
        const card = (
          await writes.postArgument(
            {
              debateId,
              side: "no",
              body: "Schools lose money when rich people move away.",
              steps: [],
            },
            await as(sam),
          )
        ).id;
        const ask = (
          verb: "challenge" | "condition",
          by: Awaited<ReturnType<typeof as>>,
        ) =>
          writes.respond(
            {
              targetPostId: card,
              verb,
              quote: { start: 0, end: 12, text: "Schools lose" },
              body: `A ${verb} on the schools claim.`,
            },
            by,
          );
        const challenge = await ask("challenge", await as(priya));
        await ask("condition", await as(devon));
        const before = (await reads.inbox(await as(sam))).record;

        await writes.concede({ requestId: challenge.id }, await as(sam));
        const after = (await reads.inbox(await as(sam))).record;
        assert.equal(after.answered, before.answered + 1);
        assert.equal(after.of, before.of - 1);
        assert.equal(after.closed, before.closed + 1);
      },
    );

    await t.test(
      "taking down an answer puts the request back on its author",
      async () => {
        const moderation = await import("../src/lib/debate/moderation");
        const ada = await person("Ada Stone", true);
        const ben = await person("Ben Cole", true);
        const card = (
          await writes.postArgument(
            {
              debateId,
              side: "no",
              body: "Counties would have to hire more auditors.",
              steps: [],
            },
            await as(ada),
          )
        ).id;
        const under = async (by: string, targetPostId: string, body: string) =>
          (
            await writes.respond(
              {
                targetPostId,
                verb: "challenge",
                quote: { start: 0, end: 5, text: "Count" },
                body,
              },
              await as(by),
            )
          ).id;
        const asked = await under(ben, card, "Count the ones they have now.");
        const answer = (body: string) => under(ada, asked, body);
        const owed = async () =>
          (await reads.inbox(await as(ada))).owed.map((o) => o.request.id);
        const answered = async () =>
          (await reads.inbox(await as(ada))).record.answered;

        assert.deepEqual(await owed(), [asked]);
        const first = await answer("They have two, and both are busy.");
        const second = await answer("The analyst counted the same two.");
        assert.deepEqual(await owed(), []);
        await writes.remove(first, await as(ada));
        assert.deepEqual(await owed(), [], "the other reply still answers it");
        await writes.remove(second, await as(ada));
        assert.deepEqual(await owed(), [asked]);
        assert.equal(await answered(), 0, "a deleted answer earns nothing");

        const third = await answer("Two auditors for the whole county.");
        assert.deepEqual(await owed(), []);
        await moderation.decide({ postId: third, outcome: "remove" }, devon);
        assert.deepEqual(await owed(), [asked]);

        // Once the argument closes, nobody can answer, so nothing comes back.
        const fourth = await answer("The county said so in its budget.");
        const other = await under(ben, card, "Counties can share auditors.");
        await writes.concede({ requestId: other }, await as(ada));
        await writes.remove(fourth, await as(ada));
        assert.deepEqual(await owed(), []);
        const thread = await reads.thread(card, await as(ada));
        assert.equal(
          thread.replies.find((r) => r.id === asked)?.resolution,
          "closed",
        );
      },
    );

    await t.test(
      "a reply still being checked when its post closes or goes is refused",
      async () => {
        const ada = await person("Ada Frost", true);
        const ben = await person("Ben Marsh", true);
        const argue = async (body: string) =>
          (
            await writes.postArgument(
              { debateId, side: "no", body, steps: [] },
              await as(ada),
            )
          ).id;
        const challenge = async (
          targetPostId: string,
          body: string,
          /** Happens while Billion checks the reply, before it is written. */
          meanwhile: () => Promise<unknown> = () => Promise.resolve(),
        ) =>
          writes.respond(
            {
              targetPostId,
              verb: "challenge",
              quote: { start: 0, end: 5, text: "Taxes" },
              body,
            },
            await as(ben),
            {
              gate: {
                advisory: {
                  check: async () => {
                    await meanwhile();
                    return { problems: [], moveToStep: null };
                  },
                  sourceFit: () => Promise.resolve(null),
                  contradiction: () => Promise.resolve(null),
                },
              },
            },
          );

        const conceded = await argue("Taxes on wealth are hard to collect.");
        const first = await challenge(conceded, "Switzerland collects one.");
        await rejectsWith(
          challenge(conceded, "Norway collects one as well.", async () =>
            writes.concede({ requestId: first.id }, await as(ada)),
          ),
          "CONCEDED",
        );
        assert.deepEqual((await reads.inbox(await as(ada))).owed, []);

        const deleted = await argue("Taxes on wealth push people to move.");
        await rejectsWith(
          challenge(deleted, "Few people moved when Spain did it.", async () =>
            writes.remove(deleted, await as(ada)),
          ),
          "TARGET_REMOVED",
        );
      },
    );

    await t.test(
      "three reports hold a post until a moderator keeps or removes it",
      async () => {
        const moderation = await import("../src/lib/debate/moderation");
        const { DebateModerator, DebateReport } =
          await import("@acme/db/schema");
        const reported = (
          await writes.postArgument(
            {
              debateId,
              side: "yes",
              body: "A short claim that people will report.",
              steps: [],
            },
            await as(await person("Rae Patel", true)),
          )
        ).id;
        const reportAs = async (id: string) =>
          writes.report({ postId: reported, reason: "spam" }, await as(id));
        await reportAs(priya);
        await reportAs(priya); // the same person twice counts once
        await reportAs(devon);
        const visible = async () =>
          (await reads.getDebate(debateId, await as(priya))).arguments.find(
            (a) => a.id === reported,
          );
        assert.equal((await visible())?.removed, false);
        await reportAs(newcomer);
        // With no replies under it, a held post leaves the list entirely.
        assert.equal(await visible(), undefined, "held after three");

        const queue = await moderation.queue(0);
        const item = queue.items.find((i) => i.post.id === reported);
        assert.equal(item?.post.held, true);
        assert.equal(item.reports.count, 3);
        assert.deepEqual(item.reports.reasons, { spam: 3 });
        // Reports draws the same face, from the same name, as the debate.
        assert.equal(item.author.publicName, "Rae P.");
        assert.ok(item.author.id);
        await reads.setMascot(item.author.id, "moon");
        const redrawn = (await moderation.queue(0)).items.find(
          (i) => i.post.id === reported,
        );
        assert.equal(redrawn?.author.mascot, "moon");
        assert.equal(queue.items[0]?.post.held, true, "held posts first");

        assert.equal(await moderation.isModerator(devon), false);
        await db
          .insert(DebateModerator)
          .values({ userId: devon, grantedBy: "test" });
        assert.equal(await moderation.isModerator(devon), true);

        const kept = await moderation.decide(
          { postId: reported, outcome: "keep" },
          devon,
        );
        assert.deepEqual(kept, {
          outcome: "kept",
          closedReports: 3,
          suspended: false,
        });
        assert.equal((await visible())?.removed, false);
        assert.ok(
          !(await moderation.queue(0)).items.some(
            (i) => i.post.id === reported,
          ),
        );

        // A new report reopens it; removing takes it down for good.
        await writes.report(
          { postId: reported, reason: "abuse" },
          await as(await person("Ana Ruiz", false)),
        );
        const removed = await moderation.decide(
          { postId: reported, outcome: "remove" },
          devon,
        );
        assert.equal(removed.outcome, "removed");
        assert.equal(await visible(), undefined);
        const [row] = await db
          .select()
          .from(DebatePost)
          .where(eq(DebatePost.id, reported));
        assert.equal(row?.removedBy, "moderator");
        const decided = await db
          .select({
            outcome: DebateReport.outcome,
            by: DebateReport.resolvedBy,
          })
          .from(DebateReport)
          .where(eq(DebateReport.postId, reported));
        assert.deepEqual(decided.map((d) => d.outcome).sort(), [
          "kept",
          "kept",
          "kept",
          "removed",
        ]);
        assert.ok(decided.every((d) => d.by === devon));
      },
    );

    await t.test(
      "the debate counts every mind change, minus those on moderated posts",
      async () => {
        const count = async () =>
          (await reads.getDebate(debateId, await loadViewer(null))).totals
            .mindChanges;
        const before = await count();
        const post = (
          await writes.postArgument(
            {
              debateId,
              side: "yes",
              body: "The state already taxes income it can see, so this is new money.",
              steps: [],
            },
            await as(await person("Lena Ortiz", true)),
          )
        ).id;
        for (const changer of [devon, sam])
          await writes.changeMind(
            { postId: post, parts: [{ type: "sentence", index: 0 }] },
            await as(changer),
          );
        // Saying it again replaces the first; it is still one mind change.
        await writes.changeMind(
          {
            postId: post,
            parts: [{ type: "sentence", index: 0 }],
            note: "Still true.",
          },
          await as(devon),
        );
        assert.equal(await count(), before + 2);

        await db
          .update(DebatePost)
          .set({ heldAt: new Date() })
          .where(eq(DebatePost.id, post));
        assert.equal(await count(), before, "held for review");
        await db
          .update(DebatePost)
          .set({ heldAt: null, removedAt: new Date() })
          .where(eq(DebatePost.id, post));
        assert.equal(await count(), before, "removed");
      },
    );

    await t.test(
      "the write cap refuses a flood and the same words twice",
      async () => {
        const flooder = await person("Flo Rider", true);
        const argue = async (n: number) =>
          writes.postArgument(
            {
              debateId,
              side: "no",
              body: `Flood argument number ${n} about revenue.`,
              steps: [],
            },
            await as(flooder),
          );
        const first = await argue(0);
        await rejectsWith(argue(0), "REPEATED");
        for (let n = 1; n < WRITE_LIMITS.argument.hour; n++) await argue(n);
        await rejectsWith(argue(99), "POST_LIMIT");
        await rejectsWith(
          writes.respond(
            {
              targetPostId: first.id,
              verb: "challenge",
              quote: { start: 0, end: 5, text: "Flood" },
              body: "You are a retard.",
            },
            await as(priya),
          ),
          "ABUSIVE",
        );
      },
    );

    await t.test("a debate's arguments come a page at a time", async () => {
      const full = await reads.getDebate(debateId, await loadViewer(null), 300);
      assert.ok(full.arguments.length > 3);
      const page = await reads.getDebate(debateId, await loadViewer(null), 3);
      assert.deepEqual(
        page.arguments.map((a) => a.id),
        full.arguments.slice(0, 3).map((a) => a.id),
      );
      assert.equal(page.more, full.arguments.length - 3);
      assert.equal(page.totals.arguments, full.arguments.length);
      assert.equal(page.totals.posts, full.totals.posts);
    });

    await t.test(
      "the topics list shows nothing from held or removed posts",
      async () => {
        const { debateTopics } = await import("../src/lib/debate/topics");
        const topic = async () =>
          (await debateTopics()).find(
            (d) => d.open.kind === "debate" && d.open.id === debateId,
          );
        const before = await topic();
        assert.ok(before?.people.length && before.lastActivityAt);

        const here = eq(DebatePost.debateId, debateId);
        await db
          .update(DebatePost)
          .set({ heldAt: new Date() })
          .where(and(here, eq(DebatePost.authorId, priya)));
        await db
          .update(DebatePost)
          .set({ removedAt: new Date() })
          .where(and(here, ne(DebatePost.authorId, priya)));

        const after = await topic();
        assert.deepEqual(
          after && [
            after.people,
            after.lastActivityAt,
            after.argumentCount,
            after.replyCount,
          ],
          [[], null, 2, 0],
        );
      },
    );
  },
);
