import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CAST, OPENERS, POSTS } from "./content";
import { openerFor, shuffled } from "./model";

describe("gossip content", () => {
  it("has both parties arguing in every thread", () => {
    for (const post of POSTS) {
      const sides = new Set(
        [post, ...post.replies].map((line) => CAST[line.who].side),
      );
      assert.ok(sides.has("d") && sides.has("r"), post.id);
    }
  });

  it("gives every post its own id and every community an opener", () => {
    assert.equal(new Set(POSTS.map((post) => post.id)).size, POSTS.length);
    for (const post of POSTS) assert.ok(openerFor(post.community), post.id);
  });

  it("lets only a neutral narrator open a bill", () => {
    for (const opener of OPENERS) assert.equal(CAST[opener.who].side, "n");
  });

  it("keeps the same posts when it shuffles", () => {
    const mixed = shuffled(POSTS, () => 0.3);
    assert.equal(mixed.length, POSTS.length);
    assert.deepEqual(new Set(mixed), new Set(POSTS));
  });
});
