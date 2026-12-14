import assert from "node:assert/strict";
import test from "node:test";

import type { SourceQuote } from "@acme/validators";
import {
  argumentInputSchema,
  respondInputSchema,
  sourceQuoteInputSchema,
} from "@acme/validators";

import { datedSource } from "./views";

const words = "Residents worth more than one billion dollars would pay once.";
const SCREENSHOT = "7d1f0f3e-5b7e-4c53-9d56-0a3a5a0e9a11";

void test("a source quote needs a link, whether pasted or read from a screenshot", () => {
  assert.equal(
    sourceQuoteInputSchema.safeParse({ via: "pasted", text: words }).success,
    false,
  );
  assert.equal(
    sourceQuoteInputSchema.safeParse({
      via: "screenshot",
      text: words,
      screenshotId: SCREENSHOT,
    }).success,
    false,
  );
  for (const input of [
    { via: "pasted", text: words, url: "https://example.com/a" },
    {
      via: "screenshot",
      text: words,
      url: "https://example.com/a",
      screenshotId: SCREENSHOT,
    },
  ])
    assert.equal(sourceQuoteInputSchema.safeParse(input).success, true);
});

void test("words read from a screenshot still need the screenshot", () => {
  assert.equal(
    sourceQuoteInputSchema.safeParse({
      via: "screenshot",
      text: words,
      url: "https://example.com/a",
    }).success,
    false,
  );
});

void test("posts and replies refuse a source without a link", () => {
  const source = { via: "pasted", text: words };
  assert.equal(
    argumentInputSchema.safeParse({
      debateId: SCREENSHOT,
      side: null,
      body: "Here is why.",
      source,
    }).success,
    false,
  );
  assert.equal(
    respondInputSchema.safeParse({
      targetPostId: SCREENSHOT,
      verb: "proof",
      quote: { text: "a quote", start: 0, end: 7 },
      body: "Here is the proof.",
      source,
    }).success,
    false,
  );
});

const stored = (over: Partial<SourceQuote>): SourceQuote => ({
  text: words,
  label: "example.com",
  url: "https://example.com/a",
  check: "checked",
  checkedAt: null,
  via: "pasted",
  snapshotId: null,
  screenshotId: null,
  ...over,
});

void test("a view carries when Billion read the page", () => {
  const postedAt = new Date("2026-12-09T10:00:00Z");
  const read = "2026-12-08T09:30:00.000Z";
  assert.equal(
    datedSource(stored({ checkedAt: read }), postedAt)?.checkedAt,
    read,
  );
});

void test("a source stored before read times existed shows when it was posted", () => {
  const postedAt = new Date("2026-12-09T10:00:00Z");
  const legacy = { ...stored({}), url: null } as Omit<SourceQuote, "checkedAt">;
  const view = datedSource(legacy as SourceQuote, postedAt);
  assert.equal(view?.checkedAt, postedAt.toISOString());
  assert.equal(view.url, null);
  assert.equal(datedSource(null, postedAt), null);
});
