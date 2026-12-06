import assert from "node:assert/strict";
import test from "node:test";

import { BILL_HEADLINE_MAX_CHARS, parseBillHeadline } from "./bill-headline";

void test("a headline loses wrapping quotes and a closing full stop", () => {
  assert.deepEqual(
    parseBillHeadline(
      ' "Travelers would be able to bring any amount of liquid on planes." ',
    ),
    {
      ok: true,
      headline:
        "Travelers would be able to bring any amount of liquid on planes",
    },
  );
});

void test("a headline keeps an abbreviation's full stop", () => {
  assert.deepEqual(parseBillHeadline("Would move more jobs back to the U.S."), {
    ok: true,
    headline: "Would move more jobs back to the U.S.",
  });
});

void test("an overlong or clipped headline is rejected, never cut", () => {
  const long = "Would ".padEnd(BILL_HEADLINE_MAX_CHARS + 5, "x");
  assert.equal(parseBillHeadline(long).ok, false);
  assert.equal(
    parseBillHeadline("Travelers would be able to bring any amount…").ok,
    false,
  );
  assert.equal(parseBillHeadline("   ").ok, false);
});

void test("a Title Case headline is rejected, names are not", () => {
  assert.equal(
    parseBillHeadline(
      "Communities with Contaminated Water Would Get $50 Billion for Upgrades",
    ).ok,
    false,
  );
  assert.equal(
    parseBillHeadline("Would give the Supreme Court Police more officers").ok,
    true,
  );
});
