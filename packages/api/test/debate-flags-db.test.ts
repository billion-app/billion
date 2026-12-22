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
const LINE =
  "one county in one year can't show what most cities do, and 60% is inside the range you're challenging.";

function countyModel() {
  const checked: CheckDraft[] = [];
  const advisory: AdvisoryModel = {
    check: (draft) => {
      checked.push(draft);
      return Promise.resolve({
        flag: [draft.body, ...(draft.argumentSteps ?? [])].some((text) =>
          text.includes("my county"),
        )
          ? { fallacy: "hasty_generalization", line: LINE }
          : null,
        moveToStep: null,
      });
    },
    sourceFit: () => Promise.resolve(null),
    contradiction: () => Promise.resolve(null),
  };
  return { advisory, checked };
}

const failing = (check: AdvisoryModel["check"]): AdvisoryModel => ({
  check,
  sourceFit: () => Promise.resolve(null),
  contradiction: () => Promise.resolve(null),
});

void test(
  "a flagged draft costs a reason to post, enforced on the server",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();

    const { and, count, eq, inArray } = await import("@acme/db");
    const { db } = await import("@acme/db/client");
    const { CivicApiCache, Debate, DebateAiUsage, DebateProfile, user } =
      await import("@acme/db/schema");
    const { POST_CHECK_HOURLY_CAP } =
      await import("../src/lib/debate/draft-check");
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
      "a flagged draft is refused without a reason, and the composer reads the same flag",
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
        assert.deepEqual(shown.flag, {
          fallacy: "hasty_generalization",
          line: LINE,
        });
        assert.equal(checked.length, 1, "the stored verdict is reused");
        assert.equal(await suggestionsSpent(sam), spent, "and costs nothing");
      },
    );

    await t.test(
      "a reason for that flag posts it, and readers see the flag and the reason",
      async () => {
        const { advisory, checked } = countyModel();
        await rejectsWith(
          writes.respond(
            {
              ...challenge(COUNTY),
              flagReason: {
                fallacy: "strawman",
                reason: "That is not what I am doing here.",
              },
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
              flagReason: {
                fallacy: "hasty_generalization",
                reason: "Call me at 415-555-0134 to hear why.",
              },
            },
            await as(sam),
            { gate: { advisory } },
          ),
          "PRIVATE_INFO",
        );
        const reason =
          "My county is the biggest in the state, so it says a lot.";
        const posted = await writes.respond(
          {
            ...challenge(COUNTY),
            flagReason: { fallacy: "hasty_generalization", reason },
          },
          await as(sam),
          { gate: { advisory } },
        );
        const flag = { fallacy: "hasty_generalization", line: LINE, reason };
        assert.deepEqual(posted.flag, flag);
        assert.equal(checked.length, 0, "the verdict Sam answered was reused");

        const seen = await reads.thread(claim.id, await loadViewer(null));
        assert.deepEqual(
          seen.replies.find((r) => r.id === posted.id)?.flag,
          flag,
        );
      },
    );

    await t.test(
      "an edit that clears the flag posts unflagged, and a stale reason is dropped",
      async () => {
        const { advisory, checked } = countyModel();
        const posted = await writes.respond(
          {
            ...challenge(
              "Statewide, most of these taxes since 2010 passed with more than two-thirds.",
            ),
            flagReason: {
              fallacy: "hasty_generalization",
              reason: "Written for the earlier draft, not this one.",
            },
          },
          await as(sam),
          { gate: { advisory } },
        );
        assert.equal(posted.flag, null);
        assert.equal(checked.length, 1, "the edited draft was checked anew");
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
          assert.equal(posted.flag, null);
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
        body: "In my county these taxes all passed, so Prop. 43 changes nothing.",
        steps: [],
      };
      await rejectsWith(
        writes.postArgument(argument, await as(sam), { gate: { advisory } }),
        "FLAGGED",
      );
      const reason = "My county matches the state numbers on this.";
      const card = await writes.postArgument(
        {
          ...argument,
          flagReason: { fallacy: "hasty_generalization", reason },
        },
        await as(sam),
        { gate: { advisory } },
      );
      assert.deepEqual(card.flag, {
        fallacy: "hasty_generalization",
        line: LINE,
        reason,
      });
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
        let answer: (
          verdict: Awaited<ReturnType<AdvisoryModel["check"]>>,
        ) => void = () => undefined;
        const late = failing(
          () =>
            new Promise((resolve) => {
              answer = resolve;
            }),
        );
        const body = "Late answers count too, as my county shows every year.";
        const posted = await writes.respond(challenge(body), await as(sam), {
          gate: { advisory: late, timeoutMs: 20 },
        });
        assert.equal(posted.flag, null);
        answer({
          flag: { fallacy: "hasty_generalization", line: LINE },
          moveToStep: null,
        });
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
  },
);
