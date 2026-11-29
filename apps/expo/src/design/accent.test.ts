import assert from "node:assert/strict";
import test from "node:test";

import { ACCENT_IDS, accentAlpha, ACCENTS, isAccentId } from "./accent";

function luminance(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: string, b: string) => {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort(
    (x, y) => x - y,
  );
  return (high + 0.05) / (low + 0.05);
};

void test("every theme reads clearly on black, and black reads on it", () => {
  for (const id of ACCENT_IDS) {
    const { main, bright, shade, badge } = ACCENTS[id];
    assert.ok(contrast(main, "#000000") >= 9, `${id} on black`);
    assert.ok(contrast(bright, "#000000") >= 9, `${id} highlight`);
    assert.ok(contrast(shade, main) >= 4.5, `${id} mark on its colour`);
    assert.ok(contrast("#FFFFFF", badge) >= 2.5, `${id} badge symbol`);
  }
});

void test("no theme colour leans blue", () => {
  for (const id of ACCENT_IDS) {
    for (const [role, hex] of Object.entries(ACCENTS[id])) {
      const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) =>
        parseInt(hex.slice(at, at + 2), 16),
      );
      assert.ok(b <= Math.max(r, g), `${id} ${role} ${hex}`);
    }
  }
});

void test("an unknown choice is not a theme, and gold is the default", () => {
  assert.ok(isAccentId("rose"));
  assert.ok(!isAccentId("toString"));
  assert.ok(!isAccentId(null));
  assert.equal(accentAlpha(0.5), "rgba(255,214,10,0.5)");
});
