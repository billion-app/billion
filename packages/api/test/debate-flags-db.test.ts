import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { RespondInput, TrillionGraph } from "@acme/validators";

import type { AdvisoryModel, CheckDraft } from "../src/lib/debate/ai";

const evidence = (name: string) =>
  JSON.parse(
    readFileSync(
      new URL(`../../../docs/evidence/455/${name}`, import.meta.url),
      "utf8",
    ),
  ) as unknown;

const DEVON =
  "Most local service taxes win between 55% and 66% of the vote. Under Prop. 43, many of those would fail. Cities would then cut the services those taxes paid for.";
const QUOTED = "Most local service taxes win between 55% and 66% of the vote.";
const COUNTY =
  "Last year most local tax measures in my county passed with over 60%.";
const HASTY = {
  fallacy: "hasty_generalization",
  words: "in my county",
  line: "One county in one year doesn't show what most places do.",
} as const;
const OFF_POINT = {
  fallacy: "missing_the_point",
  words: "over 60%",
  line: "60% is inside Devon's 55–66% range, so it supports Devon's point.",
} as const;

function countyModel() {
  const checked: CheckDraft[] = [];
  const advisory: AdvisoryModel = {
    check: (draft) => {
      checked.push(draft);
      const texts = [draft.body, ...(draft.argumentSteps ?? [])];
      return Promise.resolve({
        problems: [HASTY, OFF_POINT].filter((p) =>
          texts.some((text) => text.includes(p.words)),
        ),
        moveToStep: null,
      });
    },
    sourceFit: () => Promise.resolve(null),
    contradiction: () => Promise.resolve(null),
  };
  return { advisory, checked };
}

const answer = (problem: typeof HASTY | typeof OFF_POINT, reason: string) => ({
  fallacy: problem.fallacy,
  words: problem.words,
  reason,
});

const failing = (check: AdvisoryModel["check"]): AdvisoryModel => ({
  check,
  sourceFit: () => Promise.resolve(null),
  contradiction: () => Promise.resolve(null),
});

void test(
  "each problem in a flagged draft costs a public answer to post, enforced on the server",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();

    const { and, count, eq, inArray, sql } = await import("@acme/db");
    const { db } = await import("@acme/db/client");
    const {
      CivicApiCache,
      Debate,
      DebateAiUsage,
      DebatePost,
      DebateProfile,
      user,
    } = await import("@acme/db/schema");
    const { POST_CHECK_HOURLY_CAP } =
      await import("../src/lib/debate/draft-check");
    const { WRITE_LIMITS } = await import("../src/lib/debate/rules");
    const reads = await import("../src/lib/debate/reads");
    const writes = await import("../src/lib/debate/writes");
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
    const person = async (name: string) => {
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
    // The same words from the same writer on the same post are a repeat, so a
    // test that retries them clears the first post.
    const forget = (...ids: string[]) =>
      db.delete(DebatePost).where(inArray(DebatePost.id, ids));
    const rejectsWith = (promise: Promise<unknown>, code: string) =>
      assert.rejects(promise, (e: Error) => {
        assert.equal(e.message, code);
        return true;
      });

    t.after(async () => {
      await db.execute(
        sql.raw(
          "DROP TRIGGER IF EXISTS debate_test_store_fails ON debate_draft_check",
        ),
      );
      await db.execute(
        sql.raw("DROP FUNCTION IF EXISTS debate_test_store_fails()"),
      );
      await clearDebates();
      await clearCache();
      await db.delete(user).where(inArray(user.id, userIds));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    const devon = await person("Devon King");
    const sam = await person("Sam Lee");
    const opened = await reads.forCrux(
      { number: "40", cruxId: "x-revenue" },
      await loadViewer(null),
    );
    const debateId = opened.id;
    const claim = await writes.postArgument(
      { debateId, side: "yes", body: DEVON, steps: [] },
      await as(devon),
    );
    const challenge = (body: string): RespondInput => ({
      targetPostId: claim.id,
      verb: "challenge",
      quote: { start: 0, end: QUOTED.length, text: QUOTED },
      body,
    });
    const suggestionsSpent = async (userId: string) =>
      (
        await db
          .select({ n: count() })
          .from(DebateAiUsage)
          .where(
            and(
              eq(DebateAiUsage.userId, userId),
              eq(DebateAiUsage.purpose, "suggest"),
            ),
          )
      )[0]?.n ?? 0;

    await t.test(
      "a draft with two problems is refused until each has an answer, and the composer reads the same two",
      async () => {
        const { advisory, checked } = countyModel();
        await rejectsWith(
          writes.respond(challenge(COUNTY), await as(sam), {
            gate: { advisory },
          }),
          "FLAGGED",
        );
        assert.equal(checked.length, 1);
        const [read] = checked;
        assert.ok(read);
        assert.equal(read.quote, QUOTED);
        assert.equal(read.targetText, DEVON);
        assert.equal(
          read.targetAuthor,
          "Devon K.",
          "by the public name readers see",
        );

        await rejectsWith(
          writes.respond(
            {
              ...challenge(COUNTY),
              flagAnswers: [
                answer(HASTY, "My county's votes were a statewide sample."),
              ],
            },
            await as(sam),
            { gate: { advisory } },
          ),
          "FLAGGED",
        );

        const spent = await suggestionsSpent(sam);
        const shown = await writes.suggest(
          {
            debateId,
            targetPostId: claim.id,
            verb: "challenge",
            body: COUNTY,
            quote: { start: 0, end: QUOTED.length, text: QUOTED },
          },
          await as(sam),
          advisory,
        );
        assert.deepEqual(shown.problems, [HASTY, OFF_POINT]);
        assert.equal(checked.length, 1, "the stored verdict is reused");
        assert.equal(await suggestionsSpent(sam), spent, "and costs nothing");
      },
    );

    await t.test(
      "an answer to each problem posts it, and readers see every flag with its answer",
      async () => {
        const { advisory, checked } = countyModel();
        await rejectsWith(
          writes.respond(
            {
              ...challenge(COUNTY),
              flagAnswers: [
                answer(HASTY, "My county's votes were a statewide sample."),
                {
                  fallacy: "missing_the_point",
                  words: "60%",
                  reason: "Not the words Billion flagged.",
                },
              ],
            },
            await as(sam),
            { gate: { advisory } },
          ),
          "FLAGGED",
        );
        await rejectsWith(
          writes.respond(
            {
              ...challenge(COUNTY),
              flagAnswers: [
                answer(HASTY, "Call me at 415-555-0134 to hear why."),
                answer(
                  OFF_POINT,
                  "I'm showing they pass. Devon says they'd fail.",
                ),
              ],
            },
            await as(sam),
            { gate: { advisory } },
          ),
          "PRIVATE_INFO",
        );
        const posted = await writes.respond(
          {
            ...challenge(COUNTY),
            flagAnswers: [
              answer(
                OFF_POINT,
                "I'm showing they pass. Devon says they'd fail.",
              ),
              answer(HASTY, "My county's votes were a statewide sample."),
            ],
          },
          await as(sam),
          { gate: { advisory } },
        );
        const flags = [
          {
            ...HASTY,
            reason: "My county's votes were a statewide sample.",
          },
          {
            ...OFF_POINT,
            reason: "I'm showing they pass. Devon says they'd fail.",
          },
        ];
        assert.deepEqual(posted.flags, flags);
        assert.equal(checked.length, 0, "the verdict Sam answered was reused");

        const seen = await reads.thread(claim.id, await loadViewer(null));
        assert.deepEqual(
          seen.replies.find((r) => r.id === posted.id)?.flags,
          flags,
        );
      },
    );

    await t.test(
      "an edit that clears one problem needs an answer only to the one left, and stale answers are dropped",
      async () => {
        const { advisory, checked } = countyModel();
        const edited =
          "Last year most local tax measures in my county passed with more than two-thirds.";
        const answers = [
          answer(HASTY, "My county's votes were a statewide sample."),
          answer(OFF_POINT, "Written for the earlier draft, not this one."),
        ];
        const posted = await writes.respond(
          { ...challenge(edited), flagAnswers: answers },
          await as(sam),
          { gate: { advisory } },
        );
        assert.deepEqual(posted.flags, [
          { ...HASTY, reason: "My county's votes were a statewide sample." },
        ]);
        assert.equal(checked.length, 1, "the edited draft was checked anew");

        const clean = await writes.respond(
          {
            ...challenge(
              "Statewide, most of these taxes since 2010 passed with more than two-thirds.",
            ),
            flagAnswers: answers,
          },
          await as(sam),
          { gate: { advisory } },
        );
        assert.deepEqual(clean.flags, [], "a fixed problem never shows");
      },
    );

    await t.test(
      "with the model down, slow or missing, the post goes through unflagged",
      async () => {
        const down = failing(() => Promise.reject(new Error("model down")));
        const slow = failing(() => new Promise(() => undefined));
        const body = "One county shows it: mine passed at 70% in my county.";
        for (const gate of [
          { advisory: down },
          { advisory: slow, timeoutMs: 50 },
          { advisory: null },
        ]) {
          const posted = await writes.respond(challenge(body), await as(sam), {
            gate,
          });
          assert.deepEqual(posted.flags, []);
          await forget(posted.id);
        }
        for (const [verb, advisory] of [
          ["challenge", down],
          ["proof", countyModel().advisory],
        ] as const) {
          const advice = await writes.suggest(
            { debateId, targetPostId: claim.id, verb, body },
            await as(sam),
            advisory,
          );
          assert.equal(advice.seal, null, `an unchecked ${verb} is not sealed`);
        }

        const { advisory, checked } = countyModel();
        await rejectsWith(
          writes.respond(challenge(body), await as(sam), {
            gate: { advisory },
          }),
          "FLAGGED",
        );
        assert.equal(checked.length, 1, "a failed check was never recorded");
      },
    );

    await t.test("a new argument is checked the same way", async () => {
      const { advisory } = countyModel();
      const argument = {
        debateId,
        side: "no" as const,
        body: "These taxes all passed in my county, so Prop. 43 changes nothing.",
        steps: [],
      };
      await rejectsWith(
        writes.postArgument(argument, await as(sam), { gate: { advisory } }),
        "FLAGGED",
      );
      const reason = "My county matches the state numbers on this.";
      const card = await writes.postArgument(
        { ...argument, flagAnswers: [answer(HASTY, reason)] },
        await as(sam),
        { gate: { advisory } },
      );
      assert.deepEqual(card.flags, [{ ...HASTY, reason }]);
    });

    await t.test("an argument's own steps are checked with it", async () => {
      const { advisory, checked } = countyModel();
      await rejectsWith(
        writes.postArgument(
          {
            debateId,
            side: "no",
            body: "Prop. 43 would change little for cities.",
            steps: [{ type: "text", text: "Taxes pass easily in my county." }],
          },
          await as(sam),
          { gate: { advisory } },
        ),
        "FLAGGED",
      );
      assert.deepEqual(checked[0]?.argumentSteps, [
        "Taxes pass easily in my county.",
      ]);
    });

    await t.test(
      "a slow check's late answer is kept for the same words",
      async () => {
        let resolveLate: (
          verdict: Awaited<ReturnType<AdvisoryModel["check"]>>,
        ) => void = () => undefined;
        const late = failing(
          () =>
            new Promise((resolve) => {
              resolveLate = resolve;
            }),
        );
        const body = "Late answers count too, as my county shows every year.";
        const posted = await writes.respond(challenge(body), await as(sam), {
          gate: { advisory: late, timeoutMs: 20 },
        });
        assert.deepEqual(posted.flags, []);
        await forget(posted.id);
        resolveLate({ problems: [HASTY], moveToStep: null });
        await new Promise((resolve) => setTimeout(resolve, 200));
        const { advisory, checked } = countyModel();
        await rejectsWith(
          writes.respond(challenge(body), await as(sam), {
            gate: { advisory },
          }),
          "FLAGGED",
        );
        assert.equal(checked.length, 0, "the late verdict answered it");
      },
    );

    const kim = await person("Kim Park");
    const storeFailsFor = async (userId: string | null) => {
      await db.execute(
        sql.raw(
          "DROP TRIGGER IF EXISTS debate_test_store_fails ON debate_draft_check",
        ),
      );
      if (!userId) return;
      await db.execute(
        sql.raw(`CREATE OR REPLACE FUNCTION debate_test_store_fails() RETURNS trigger AS $$
          BEGIN RAISE EXCEPTION 'verdict store is down'; END $$ LANGUAGE plpgsql`),
      );
      await db.execute(
        sql.raw(`CREATE TRIGGER debate_test_store_fails BEFORE INSERT ON debate_draft_check
          FOR EACH ROW WHEN (NEW.user_id = '${userId}') EXECUTE FUNCTION debate_test_store_fails()`),
      );
    };

    await t.test(
      "when the verdict can't be stored, the writer posts with answers to the problems they were shown",
      async () => {
        await storeFailsFor(kim);
        let calls = 0;
        const varying = failing((draft) => {
          calls += 1;
          assert.ok(draft.body.includes(HASTY.words));
          assert.ok(draft.body.includes(OFF_POINT.words));
          return Promise.resolve({
            problems: calls === 1 ? [HASTY] : [OFF_POINT],
            moveToStep: null,
          });
        });
        const shown = await writes.suggest(
          {
            debateId,
            targetPostId: claim.id,
            verb: "challenge",
            body: COUNTY,
            quote: { start: 0, end: QUOTED.length, text: QUOTED },
          },
          await as(kim),
          varying,
        );
        assert.deepEqual(shown.problems, [HASTY]);
        assert.ok(shown.seal, "the shown verdict comes with a seal");

        const reason = "My county's votes were a statewide sample.";
        const posted = await writes.respond(
          {
            ...challenge(COUNTY),
            flagAnswers: [answer(HASTY, reason)],
            verdict: { problems: shown.problems, seal: shown.seal },
          },
          await as(kim),
          { gate: { advisory: varying } },
        );
        assert.deepEqual(posted.flags, [{ ...HASTY, reason }]);
        assert.equal(calls, 1, "the post kept the verdict Kim was shown");
        await forget(posted.id);
        await storeFailsFor(null);
      },
    );

    await t.test(
      "a verdict the server didn't seal for this writer and these words is ignored",
      async () => {
        await storeFailsFor(kim);
        const { advisory, checked } = countyModel();
        const shown = await writes.suggest(
          {
            debateId,
            targetPostId: claim.id,
            verb: "challenge",
            body: COUNTY,
            quote: { start: 0, end: QUOTED.length, text: QUOTED },
          },
          await as(kim),
          advisory,
        );
        assert.deepEqual(shown.problems, [HASTY, OFF_POINT]);
        assert.ok(shown.seal);
        const seal = shown.seal;
        const hastyReason = "My county's votes were a statewide sample.";
        const lee = await person("Lee Ortiz");
        const attempts: [string, string, RespondInput][] = [
          [
            kim,
            "an empty verdict with a made-up seal",
            {
              ...challenge(COUNTY),
              verdict: { problems: [], seal: "A".repeat(seal.length) },
            },
          ],
          [
            kim,
            "the real seal with a problem dropped",
            {
              ...challenge(COUNTY),
              flagAnswers: [answer(HASTY, hastyReason)],
              verdict: { problems: [HASTY], seal },
            },
          ],
          [
            lee,
            "Kim's verdict posted by another writer",
            {
              ...challenge(COUNTY),
              verdict: { problems: shown.problems, seal },
            },
          ],
          [
            kim,
            "Kim's verdict for other words",
            {
              ...challenge(`${COUNTY} Every year.`),
              verdict: { problems: shown.problems, seal },
            },
          ],
        ];
        for (const [writer, label, input] of attempts) {
          const before = checked.length;
          await rejectsWith(
            writes.respond(input, await as(writer), { gate: { advisory } }),
            "FLAGGED",
          );
          assert.equal(checked.length, before + 1, `${label}: checked anew`);
        }

        const before = checked.length;
        const posted = await writes.respond(
          {
            ...challenge(COUNTY),
            flagAnswers: [
              answer(HASTY, hastyReason),
              answer(
                OFF_POINT,
                "I'm showing they pass. Devon says they'd fail.",
              ),
            ],
            verdict: { problems: shown.problems, seal },
          },
          await as(kim),
          { gate: { advisory } },
        );
        assert.equal(posted.flags.length, 2);
        assert.equal(checked.length, before, "the sealed verdict was trusted");
        await storeFailsFor(null);
      },
    );

    await t.test(
      "past the hourly cap of fresh checks a post is refused, not sent unchecked",
      async () => {
        const capped = await person("Cap Tester");
        await db.insert(DebateAiUsage).values(
          Array.from({ length: POST_CHECK_HOURLY_CAP }, () => ({
            userId: capped,
            purpose: "post_check" as const,
          })),
        );
        const { advisory, checked } = countyModel();
        await rejectsWith(
          writes.respond(
            challenge("A brand new draft nobody has checked."),
            await as(capped),
            { gate: { advisory } },
          ),
          "CHECK_CAP",
        );
        assert.equal(checked.length, 0);
      },
    );

    await t.test(
      "a post the write cap or the content check refuses never reaches the model",
      async () => {
        const flooder = await person("Flood Tester");
        const { advisory, checked } = countyModel();
        const gated = { gate: { advisory } };
        const argue = async (n: number, deps = {}) =>
          writes.postArgument(
            {
              debateId,
              side: "no",
              body: `Point ${n}: taxes pass in my county.`,
              steps: [],
            },
            await as(flooder),
            deps,
          );
        await argue(0);
        await rejectsWith(argue(0, gated), "REPEATED");
        await rejectsWith(
          writes.respond(
            challenge("Call me at (415) 555-0134 to talk about my county."),
            await as(flooder),
            gated,
          ),
          "PRIVATE_INFO",
        );
        for (let n = 1; n < WRITE_LIMITS.argument.hour; n++) await argue(n);
        await rejectsWith(argue(99, gated), "POST_LIMIT");
        assert.equal(
          checked.length,
          0,
          "no refused post was sent to the model",
        );
        const [spent] = await db
          .select({ n: count() })
          .from(DebateAiUsage)
          .where(eq(DebateAiUsage.userId, flooder));
        assert.equal(spent?.n, 0, "no refused post spent a check");
      },
    );
  },
);
