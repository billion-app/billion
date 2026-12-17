import assert from "node:assert/strict";
import test from "node:test";

import { translateApp } from "./app-strings";

void test("profile counts agree with their number", () => {
  assert.equal(
    translateApp("en", "karma.profile.count.mindsChanged", { count: 1 }),
    "person persuaded",
  );
  assert.equal(
    translateApp("en", "karma.profile.count.mindsChanged", { count: 2 }),
    "people persuaded",
  );
  assert.equal(
    translateApp("en", "karma.profile.count.ownMindChanges", { count: 1 }),
    "time persuaded by others",
  );
  assert.equal(
    translateApp("es", "karma.profile.count.mindsChanged", { count: 1 }),
    "persona convencida",
  );
});
