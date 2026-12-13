import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

import { inArray } from "@acme/db";
import { PuzzlePlay, user } from "@acme/db/schema";

void test(
  "a signed-in person's daily tries and streak are kept on the server",
  { skip: !process.env.DEBATE_TEST_DATABASE_URL },
  async (t) => {
    const databaseUrl = process.env.DEBATE_TEST_DATABASE_URL;
    assert.ok(databaseUrl);
    const target = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
    assert.match(target.pathname, /_test(_\w+)?$/);
    process.env.POSTGRES_URL = target.toString();
    const { db } = await import("@acme/db/client");
    const { checkMyPuzzle, myPuzzle } =
      await import("../src/lib/skills-check/puzzle-service");
    const { puzzleFor } = await import("../src/lib/skills-check/puzzle");

    const userIds: string[] = [];
    const newUser = async () => {
      const id = `puzzle-test-${randomUUID()}`;
      userIds.push(id);
      const now = new Date();
      await db.insert(user).values({
        id,
        name: "Test Person",
        email: `${id}@example.test`,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      });
      return id;
    };
    t.after(async () => {
      await db.delete(user).where(inArray(user.id, userIds));
      await (
        db as unknown as { $client: { end(): Promise<void> } }
      ).$client.end();
    });

    const today = "2027-03-10";
    const puzzle = puzzleFor(today);
    const wrongIds = puzzle.options
      .filter((o) => o.id !== puzzle.answerId)
      .map((o) => o.id);
    assert.equal(wrongIds.length, 3);
    const [firstWrong, secondWrong] = wrongIds as [string, string];

    await t.test(
      "a wrong pick spends a try and a repeat spends none",
      async () => {
        const id = await newUser();
        const first = await checkMyPuzzle(db, id, today, firstWrong, "en");
        assert.equal(first.correct, false);
        assert.equal(first.answerId, undefined);
        await checkMyPuzzle(db, id, today, firstWrong, "en");
        const mine = await myPuzzle(db, id, today, "en");
        assert.deepEqual(mine.wrong, [firstWrong]);
        assert.equal(mine.result, null);
      },
    );

    await t.test(
      "two wrong picks end the day, whatever the client claims",
      async () => {
        const id = await newUser();
        await checkMyPuzzle(db, id, today, firstWrong, "en");
        const second = await checkMyPuzzle(db, id, today, secondWrong, "en");
        assert.equal(second.correct, false);
        assert.equal(second.answerId, puzzle.answerId);
        assert.equal(second.streak.current, 0);
        const third = await checkMyPuzzle(db, id, today, puzzle.answerId, "en");
        assert.equal(third.correct, false);
        const mine = await myPuzzle(db, id, today, "en");
        assert.equal(mine.result?.correct, false);
      },
    );

    await t.test("a finished day cannot be played again", async () => {
      const id = await newUser();
      const solved = await checkMyPuzzle(db, id, today, puzzle.answerId, "en");
      assert.equal(solved.correct, true);
      const again = await checkMyPuzzle(db, id, today, firstWrong, "en");
      assert.equal(again.correct, true);
      assert.equal(again.answerId, puzzle.answerId);
      const mine = await myPuzzle(db, id, today, "en");
      assert.equal(mine.result?.correct, true);
      assert.deepEqual(mine.wrong, []);
    });

    await t.test(
      "streaks count days in a row, and a miss breaks them",
      async () => {
        const id = await newUser();
        const days: [string, boolean][] = [
          ["2027-03-07", true],
          ["2027-03-08", true],
          ["2027-03-09", false],
        ];
        for (const [date, solved] of days)
          await db.insert(PuzzlePlay).values({
            userId: id,
            date,
            puzzleId: puzzleFor(date).id,
            wrong: solved ? [] : ["a", "b", "c"],
            solved,
            finishedAt: new Date(),
          });
        const before = await myPuzzle(db, id, today, "en");
        assert.deepEqual(before.streak, { current: 0, best: 2 });
        const after = await checkMyPuzzle(db, id, today, puzzle.answerId, "en");
        assert.deepEqual(after.streak, { current: 1, best: 2 });
      },
    );
  },
);
