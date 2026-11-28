import assert from "node:assert/strict";
import test from "node:test";

import { ACCENT_IDS } from "~/design/accent";
import { STRIDE, themeModel } from "./theme-models";

void test("every theme builds a sound model that fits the stage", () => {
  for (const id of ACCENT_IDS) {
    const { vertices, indices } = themeModel(id);
    const corners = vertices.length / STRIDE;
    assert.equal(corners % 1, 0, id);
    assert.ok(corners > 5000 && corners < 400_000, `${id} ${corners}`);
    assert.equal(indices.length % 3, 0, id);
    assert.ok(
      indices.every((i) => i < corners),
      id,
    );
    assert.ok(vertices.every(Number.isFinite), id);
    for (let at = 0; at < vertices.length; at += STRIDE) {
      const [x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0] = vertices.subarray(
        at,
        at + 6,
      );
      assert.ok(Math.hypot(x, z) < 1.4 && Math.abs(y) < 1.4, id);
      assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 0.001, id);
    }
  }
});

void test("no model is coloured blue", () => {
  for (const id of ACCENT_IDS) {
    const { vertices } = themeModel(id);
    for (let at = 6; at < vertices.length; at += STRIDE * 97) {
      const [r = 0, g = 0, b = 0] = vertices.subarray(at, at + 3);
      assert.ok(b <= Math.max(r, g) + 0.001, id);
    }
  }
});
