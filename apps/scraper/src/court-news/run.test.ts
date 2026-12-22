import assert from "node:assert/strict";
import test from "node:test";

import { newsLeadSettings } from "./run.js";

void test("the daily allowance of news watches defaults to ten and rejects nonsense", () => {
  assert.deepEqual(newsLeadSettings({}), { maxNew: 10 });
  assert.deepEqual(newsLeadSettings({ COURT_NEWS_LEADS_MAX_NEW: " 3 " }), {
    maxNew: 3,
  });
  for (const value of ["0", "2.5", "many", "101"])
    assert.throws(
      () => newsLeadSettings({ COURT_NEWS_LEADS_MAX_NEW: value }),
      /COURT_NEWS_LEADS_MAX_NEW/,
      value,
    );
});
