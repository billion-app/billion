import assert from "node:assert/strict";
import test from "node:test";

import { reviewInputSchema } from "@acme/validators";

import {
  activity,
  age,
  countTiles,
  firstName,
  frameworkRows,
  shownCounts,
  showsNoCounts,
} from "./profile-view";
import {
  choose,
  reviewPayload,
  tickedChecks,
  viewerChallenged,
} from "./review-choices";

const POST = "6f1c1f9e-3d2b-4c1a-9a51-0d8e6f9b2c11";

void test("review choices map to a payload the server accepts", () => {
  let choices = choose({}, "sourceSaysWhatItClaims", "tick");
  choices = choose(choices, "noStepSkipped", "cross");
  const payload = reviewPayload(POST, choices);
  assert.ok(payload);
  assert.deepEqual(reviewInputSchema.parse(payload), {
    postId: POST,
    checks: {
      sourceSaysWhatItClaims: true,
      answersThisExactStep: null,
      noStepSkipped: false,
      arguesTheClaim: null,
    },
  });
});

void test("choosing a row's answer again clears it, and an empty review sends nothing", () => {
  const ticked = choose({}, "arguesTheClaim", "tick");
  assert.equal(
    choose(ticked, "arguesTheClaim", "cross").arguesTheClaim,
    "cross",
  );
  const cleared = choose(ticked, "arguesTheClaim", "tick");
  assert.deepEqual(cleared, {});
  assert.equal(reviewPayload(POST, cleared), null);
});

void test("only a standing challenge of your own on this exact post makes your ticks public", () => {
  const challenge = {
    kind: "challenge",
    removed: false,
    author: { kind: "person", isYou: true },
    target: { postId: POST },
  };
  assert.equal(viewerChallenged([challenge], POST), true);
  assert.equal(
    viewerChallenged([{ ...challenge, removed: true }], POST),
    false,
  );
  assert.equal(
    viewerChallenged([{ ...challenge, kind: "condition" }], POST),
    false,
  );
  assert.equal(
    viewerChallenged([{ ...challenge, target: { postId: "other" } }], POST),
    false,
  );
  assert.equal(
    viewerChallenged(
      [{ ...challenge, author: { kind: "person", isYou: false } }],
      POST,
    ),
    false,
  );
});

void test("the why sheet lists only checks someone ticked, in the review's order", () => {
  assert.deepEqual(
    tickedChecks({
      sourceSaysWhatItClaims: 2,
      answersThisExactStep: 1,
      noStepSkipped: 0,
      arguesTheClaim: 0,
    }),
    [
      { check: "sourceSaysWhatItClaims", ticks: 2 },
      { check: "answersThisExactStep", ticks: 1 },
    ],
  );
});

void test("a profile shows only the counts its owner chose", () => {
  assert.deepEqual(shownCounts({ karma: 104, wellArgued: 4 }), [
    { stat: "wellArgued", value: 4 },
  ]);
  assert.deepEqual(shownCounts({ mindsChanged: 0 }), [
    { stat: "mindsChanged", value: 0 },
  ]);
  assert.equal(
    showsNoCounts({ isYou: false, stats: {}, frameworks: null }),
    true,
  );
  assert.equal(
    showsNoCounts({ isYou: true, stats: {}, frameworks: null }),
    false,
  );
  assert.equal(
    showsNoCounts({ isYou: false, stats: {}, frameworks: {} }),
    false,
  );
});

void test("minds changed leads the count tiles only when another count sits beside it", () => {
  assert.deepEqual(countTiles({ mindsChanged: 3, wellArgued: 1 }), {
    lead: { stat: "mindsChanged", value: 3 },
    rest: [{ stat: "wellArgued", value: 1 }],
  });
  assert.deepEqual(countTiles({ mindsChanged: 3, karma: 9 }), {
    lead: null,
    rest: [{ stat: "mindsChanged", value: 3 }],
  });
  assert.deepEqual(countTiles({ ownMindChanges: 2 }), {
    lead: null,
    rest: [{ stat: "ownMindChanges", value: 2 }],
  });
});

void test("frameworks list the most cited first and drop the ones never cited", () => {
  assert.deepEqual(
    frameworkRows({ rights: 1, fairness: 2, consequences: 6, faith: 0 }),
    [
      { framework: "consequences", posts: 6 },
      { framework: "fairness", posts: 2 },
      { framework: "rights", posts: 1 },
    ],
  );
  assert.deepEqual(frameworkRows(null), []);
});

void test("recent activity interleaves posts and mind changes, newest first", () => {
  const at = (day: number) => new Date(Date.UTC(2026, 11, day));
  const list = activity({
    posts: [
      {
        id: "a",
        kind: "challenge",
        debateQuestion: "Q",
        excerpt: "x",
        createdAt: at(6),
      },
    ],
    mindChanges: [
      {
        postId: "b",
        debateQuestion: "Q",
        note: null,
        excerpt: "y",
        createdAt: at(8),
      },
    ],
  });
  assert.deepEqual(
    list.map((a) => a.type),
    ["mind", "post"],
  );
});

void test("ages use the largest whole unit", () => {
  const now = new Date(Date.UTC(2026, 11, 9, 12));
  const ago = (ms: number) => age(new Date(now.getTime() - ms), now);
  assert.deepEqual(ago(30_000), { unit: "now", count: 0 });
  assert.deepEqual(ago(5 * 60_000), { unit: "minutes", count: 5 });
  assert.deepEqual(ago(3 * 86_400_000), { unit: "days", count: 3 });
  assert.deepEqual(ago(15 * 86_400_000), { unit: "weeks", count: 2 });
  assert.deepEqual(ago(-5000), { unit: "now", count: 0 });
  assert.equal(firstName("Priya S."), "Priya");
});
