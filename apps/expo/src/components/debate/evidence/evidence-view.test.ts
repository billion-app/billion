import assert from "node:assert/strict";
import test from "node:test";

import type { SourceQuote } from "@acme/validators";

import { translateApp } from "~/i18n/app-strings";
import { evidenceView, joinReadLines } from "./evidence-view";

const base: SourceQuote = {
  text: "would raise tens of billions of dollars",
  label: "lao.ca.gov",
  url: "https://lao.ca.gov/ballot/2026/40",
  check: "checked",
  via: "pasted",
  snapshotId: "11111111-1111-4111-8111-111111111111",
  screenshotId: null,
};

void test("each state says what Billion established, with its own symbol", () => {
  const cases: [Partial<SourceQuote>, string, string][] = [
    [{}, "Billion found these words on the page.", "checkmark.circle"],
    [
      { check: "not_found" },
      "Billion didn’t find these words on the page.",
      "exclamationmark.circle",
    ],
    [
      { check: "unchecked", snapshotId: null },
      "Billion couldn’t check this source.",
      "questionmark.circle",
    ],
    [
      {
        check: "unchecked",
        snapshotId: null,
        via: "screenshot",
        screenshotId: "22222222-2222-4222-8222-222222222222",
      },
      "Billion couldn’t check this source. The screenshot is the evidence.",
      "questionmark.circle",
    ],
  ];
  const symbols = new Set<string>();
  for (const [change, words, symbol] of cases) {
    const view = evidenceView({ ...base, ...change });
    assert.equal(translateApp("en", view.state), words);
    assert.equal(view.symbol, symbol);
    symbols.add(view.symbol);
    for (const language of ["es", "zh"] as const)
      assert.notEqual(translateApp(language, view.state), words, language);
  }
  assert.equal(symbols.size, 3, "every state is told apart without colour");
});

void test("readers can open what Billion saw and the screenshot", () => {
  const checked = evidenceView(base);
  assert.equal(
    checked.savedCopyPath,
    "/api/debate/snapshot/11111111-1111-4111-8111-111111111111",
  );
  assert.equal(checked.screenshotPath, null);
  const screenshot = evidenceView({
    ...base,
    check: "unchecked",
    url: null,
    snapshotId: null,
    via: "screenshot",
    screenshotId: "22222222-2222-4222-8222-222222222222",
  });
  assert.equal(screenshot.savedCopyPath, null);
  assert.equal(
    screenshot.screenshotPath,
    "/api/debate/screenshot/22222222-2222-4222-8222-222222222222",
  );
});

void test("lines read from a screenshot join into one passage", () => {
  assert.equal(
    joinReadLines([
      " The measure would ",
      "",
      "raise tens of bil-",
      "lions of dollars.",
    ]),
    "The measure would raise tens of billions of dollars.",
  );
});
