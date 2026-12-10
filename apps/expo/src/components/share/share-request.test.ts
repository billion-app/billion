import assert from "node:assert/strict";
import test from "node:test";

import type { ShareRequest } from "./share-request";
import { parseShareParams, shareParams } from "./share-request";

const ID = "0b6f7c1e-2d1a-4a5b-9c3d-1e2f3a4b5c6d";

void test("every request survives the trip through route params", () => {
  const requests: ShareRequest[] = [
    { kind: "debate", debateId: ID },
    { kind: "mind", postId: ID },
    {
      kind: "puzzle",
      date: "2026-12-09",
      outcome: { solved: true, tries: 2 },
      streak: 5,
    },
    {
      kind: "puzzle",
      date: "2026-12-09",
      outcome: { solved: false },
      streak: 0,
    },
  ];
  for (const request of requests)
    assert.deepEqual(parseShareParams(shareParams(request)), request);
});

void test("malformed params open nothing", () => {
  assert.equal(parseShareParams({}), null);
  assert.equal(parseShareParams({ debateId: "not-a-uuid" }), null);
  assert.equal(parseShareParams({ puzzleDate: "Dec 9", solvedOn: "1" }), null);
  assert.equal(
    parseShareParams({ puzzleDate: "2026-12-09", solvedOn: "-1" }),
    null,
  );
});
