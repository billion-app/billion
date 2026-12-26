import assert from "node:assert/strict";
import { test } from "node:test";

import { touched } from "./my-arguments";

void test("the latest argument goes first and appears once", () => {
  let list = touched([], { postId: "a", how: "opened", at: 1 });
  list = touched(list, { postId: "b", how: "replied", at: 2 });
  list = touched(list, { postId: "a", how: "agreed", at: 3 });
  assert.deepEqual(
    list.map((e) => [e.postId, e.how]),
    [
      ["a", "agreed"],
      ["b", "replied"],
    ],
  );
});

void test("looking again keeps what the reader did", () => {
  const list = touched([{ postId: "a", how: "flipped", at: 1 }], {
    postId: "a",
    how: "opened",
    at: 2,
  });
  assert.deepEqual(list, [{ postId: "a", how: "flipped", at: 2 }]);
});
