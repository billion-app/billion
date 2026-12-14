import assert from "node:assert/strict";
import test from "node:test";

import type { ClashPost } from "./positions";
import { clashInvolving } from "./positions";

const post = (
  id: string,
  kind: string,
  parentId: string | null,
  inactive = false,
): ClashPost => ({
  id,
  kind,
  parentId,
  inactive,
  name: `name-${id}`,
  body: `body-${id}`,
});

const posts = [
  post("p", "argument", null),
  post("c", "challenge", "p"),
  post("cond", "condition", "p"),
  post("ask", "ask_proof", "p"),
  post("up", "back_up", "p"),
  post("other", "argument", null),
  post("deep", "challenge", "c"),
];

void test("holding a claim and its direct challenge clashes, from either side", () => {
  const expected = {
    key: "p:c",
    claim: { postId: "p", name: "name-p", body: "body-p" },
    challenge: { postId: "c", name: "name-c", body: "body-c" },
  };
  assert.deepEqual(clashInvolving("c", posts, new Set(["p", "c"])), expected);
  assert.deepEqual(clashInvolving("p", posts, new Set(["p", "c"])), expected);
});

void test("holding only one side, or an unrelated post, does not clash", () => {
  assert.equal(clashInvolving("p", posts, new Set(["p"])), null);
  assert.equal(clashInvolving("c", posts, new Set(["c"])), null);
  assert.equal(
    clashInvolving("other", posts, new Set(["p", "c", "other"])),
    null,
  );
});

void test("conditions, proof asks and back-ups never clash", () => {
  for (const id of ["cond", "ask", "up"])
    assert.equal(clashInvolving(id, posts, new Set(["p", id])), null);
});

void test("only a direct challenge counts, not a challenge to a challenge", () => {
  assert.equal(clashInvolving("deep", posts, new Set(["p", "deep"])), null);
  const found = clashInvolving("deep", posts, new Set(["c", "deep"]));
  assert.equal(found?.key, "c:deep");
});

void test("a removed or closed claim or challenge is skipped", () => {
  const agreed = new Set(["p", "c"]);
  const closedClaim = posts.map((x) =>
    x.id === "p" ? { ...x, inactive: true } : x,
  );
  const closedChallenge = posts.map((x) =>
    x.id === "c" ? { ...x, inactive: true } : x,
  );
  assert.equal(clashInvolving("c", closedClaim, agreed), null);
  assert.equal(clashInvolving("p", closedChallenge, agreed), null);
});
