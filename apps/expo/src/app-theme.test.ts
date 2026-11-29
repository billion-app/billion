import assert from "node:assert/strict";
import { test } from "node:test";

import { appleDarkTheme, resolveAppTheme } from "./app-theme";

test("the dark-only app ignores a light system appearance", () => {
  const resolved = resolveAppTheme("light");

  assert.equal(resolved.colorScheme, "dark");
  assert.equal(resolved.isDark, true);
  assert.equal(resolved.theme.background, appleDarkTheme.background);
  assert.equal(resolved.theme.foreground, appleDarkTheme.foreground);
  assert.equal(resolved.theme.card, appleDarkTheme.card);
  assert.equal(resolved.theme.background, "#000000");
});
