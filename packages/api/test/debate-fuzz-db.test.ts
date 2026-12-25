/**
 * Random people doing random things in a debate, in orders nobody thought to
 * write a test for. After every step the rules in debate-world.ts must hold.
 *
 * A failure prints the shortest list of steps that still breaks a rule, and
 * the seed that replays it. CONTRIBUTING.md explains how.
 */
import assert from "node:assert/strict";
import test from "node:test";
import fc from "fast-check";

import { RESPONSE_VERBS } from "@acme/validators";

import type { Action, DebateWorld as World } from "./debate-world";

/** Fixed, so a pull request never fails on a sequence main has not run. */
const PULL_REQUEST_SEED = 706_707;
const DEFAULT_RUNS = 30;
const runs = Number(process.env.DEBATE_FUZZ_RUNS ?? DEFAULT_RUNS);
const settings = {
  seed: Number(process.env.DEBATE_FUZZ_SEED ?? PULL_REQUEST_SEED),
  path: process.env.DEBATE_FUZZ_PATH,
  numRuns: runs,
  // Shortening a failure replays it many times. Past this, the shortest list
  // found so far is reported.
  interruptAfterTimeLimit: Math.max(120_000, runs * 12_000),
};

void test(
  "whatever order people act in, the debate keeps its promises",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test$/);
    process.env.POSTGRES_URL = target.toString();

    const { db } = await import("@acme/db/client");
    const { accepted, DebateWorld, PEOPLE, REPLY_VERBS } =
      await import("./debate-world");
    t.after(() =>
      (db as unknown as { $client: { end(): Promise<void> } }).$client.end(),
    );

    const who = fc.nat({ max: PEOPLE.length - 1 });
    const pick = fc.nat({ max: 30 });
    const does = <D extends Action["do"]>(name: D) => fc.constant(name);
    /** Each action with how often to try it. */
    const actions: {
      [D in Action["do"]]: [number, fc.Arbitrary<Extract<Action, { do: D }>>];
    } = {
      argue: [
        4,
        fc.record({ do: does("argue"), who, steps: fc.nat({ max: 2 }) }),
      ],
      reply: [
        18,
        fc.record({
          do: does("reply"),
          who,
          verb: fc.constantFrom(...RESPONSE_VERBS),
          pick,
        }),
      ],
      overstep: [
        5,
        fc.record({
          do: does("overstep"),
          who,
          verb: fc.constantFrom(...REPLY_VERBS),
          pick,
        }),
      ],
      answer: [12, fc.record({ do: does("answer"), pick })],
      concede: [3, fc.record({ do: does("concede"), pick })],
      delete: [6, fc.record({ do: does("delete"), pick })],
      report: [1, fc.record({ do: does("report"), who, pick })],
      hold: [3, fc.record({ do: does("hold"), pick })],
      moderate: [
        3,
        fc.record({
          do: does("moderate"),
          pick,
          outcome: fc.constantFrom("keep" as const, "remove" as const),
        }),
      ],
      changeMind: [2, fc.record({ do: does("changeMind"), who, pick })],
      review: [2, fc.record({ do: does("review"), who, pick })],
      block: [2, fc.record({ do: does("block"), who, whom: who })],
      unblock: [1, fc.record({ do: does("unblock"), who, whom: who })],
      leave: [1, fc.record({ do: does("leave"), who })],
    };
    const action: fc.Arbitrary<Action> = fc.oneof(
      ...Object.values(actions).map(([weight, arbitrary]) => ({
        weight,
        arbitrary,
      })),
    );

    const play = async <T>(
      moves: readonly T[],
      make: (world: World, move: T) => Promise<void>,
    ) => {
      const world = await DebateWorld.open();
      try {
        // Something to answer, so short lists aren't spent on an empty debate.
        await world.act({ do: "argue", who: 0, steps: 0 });
        for (const move of moves) {
          await make(world, move);
          await world.check();
        }
      } catch (error) {
        const said = error instanceof Error ? error.message : String(error);
        const story = world.story.join("\n");
        throw new Error(`${said}\n\nWhat happened:\n${story}`, {
          cause: error,
        });
      } finally {
        await world.close();
      }
    };

    await t.test("one step at a time", async (t) => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(action, { maxLength: 40, size: "max" }),
          (moves) => play(moves, (world, move) => world.act(move)),
        ),
        settings,
      );
      t.diagnostic(`went through: ${JSON.stringify([...accepted])}`);
      // Rules that are never put to the test always hold.
      if (runs >= DEFAULT_RUNS && !settings.path)
        for (const name of Object.keys(actions) as Action["do"][])
          assert.ok(accepted.get(name), `no run ever managed to ${name}`);
    });

    // Most random pairs touch different posts, so half the rounds put a
    // concession, an answer or a deletion beside replies to the same few posts.
    const round = fc.oneof(
      fc.array(action, { minLength: 2, maxLength: 3 }),
      fc.tuple(
        fc.oneof(
          actions.concede[1],
          actions.answer[1],
          actions.delete[1],
          actions.moderate[1],
        ),
        actions.reply[1],
        fc.oneof(actions.answer[1], actions.reply[1]),
      ),
    );
    await t.test("two or three people at the same moment", () =>
      fc.assert(
        fc.asyncProperty(
          fc.array(round, { maxLength: 15, size: "max" }),
          (rounds) => play(rounds, (world, r) => world.actTogether(r)),
        ),
        { ...settings, numRuns: 3 * runs },
      ),
    );
  },
);
