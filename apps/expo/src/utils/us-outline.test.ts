import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { Ring } from "./us-borders";
import { dotsIn, MAINLAND, project, STATES } from "./us-outline";

const box = (rings: readonly Ring[]) => {
  const at = rings.flatMap((ring) => ring.map(project));
  return {
    left: Math.min(...at.map((p) => p[0])),
    right: Math.max(...at.map((p) => p[0])),
    top: Math.min(...at.map((p) => p[1])),
    bottom: Math.max(...at.map((p) => p[1])),
  };
};

describe("the bill map outlines", () => {
  it("keeps every state within the country", () => {
    const us = box(MAINLAND);
    for (const [name, points] of Object.entries(STATES)) {
      const state = box(points);
      assert.ok(state.left >= us.left - 0.5, name);
      assert.ok(state.right <= us.right + 0.5, name);
      assert.ok(state.top >= us.top - 0.5, name);
      assert.ok(state.bottom <= us.bottom + 0.5, name);
    }
  });

  it("fills the country with dots", () => {
    assert.ok(dotsIn(MAINLAND, 1.3).split("M").length > 300);
  });
});
