import assert from "node:assert/strict";
import test from "node:test";

import { translateApp } from "./app-strings";

void test("profile counts agree with their number", () => {
  assert.equal(
    translateApp("en", "karma.profile.count.mindsChanged", { count: 1 }),
    "mind changed",
  );
  assert.equal(
    translateApp("en", "karma.profile.count.mindsChanged", { count: 2 }),
    "minds changed",
  );
  assert.equal(
    translateApp("en", "karma.profile.count.ownMindChanges", { count: 1 }),
    "own mind change",
  );
  assert.equal(
    translateApp("es", "karma.profile.count.mindsChanged", { count: 1 }),
    "opinión cambiada",
  );
});
