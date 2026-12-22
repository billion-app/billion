import assert from "node:assert/strict";
import test from "node:test";

import { collectLeads, newsLeadSettings } from "./run.js";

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

void test("without a local model the collector searches nothing, even when a hosted model is configured", async () => {
  const saved = {
    LOCAL_LLM_BASE_URL: process.env.LOCAL_LLM_BASE_URL,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
  };
  delete process.env.LOCAL_LLM_BASE_URL;
  process.env.OPENROUTER_API_KEY = "hosted-test-key";
  try {
    const collected = await collectLeads({
      apply: false,
      fetchArticles: () => Promise.reject(new Error("searched the news")),
    });
    assert.deepEqual(collected, {
      articles: 0,
      stories: 0,
      fresh: 0,
      leads: [],
      stored: 0,
    });
  } finally {
    for (const [key, value] of Object.entries(saved))
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  }
});
