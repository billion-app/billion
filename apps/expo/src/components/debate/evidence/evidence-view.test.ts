import assert from "node:assert/strict";
import test from "node:test";

import type { SourceQuote } from "@acme/validators";

import { translateApp } from "~/i18n/app-strings";
import {
  evidenceView,
  headingRows,
  joinReadLines,
  keptWords,
  leadingDropped,
  readLineSentences,
  readSentences,
} from "./evidence-view";

const base: SourceQuote = {
  text: "would raise tens of billions of dollars",
  label: "lao.ca.gov",
  url: "https://lao.ca.gov/ballot/2026/40",
  check: "checked",
  checkedAt: "2026-12-09T18:30:00.000Z",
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

void test("only found words get the green check, and every state carries its date", () => {
  assert.equal(evidenceView(base).verified, true);
  assert.equal(evidenceView(base).when.text, "evidence.date.checked");
  const notFound = evidenceView({ ...base, check: "not_found" });
  assert.equal(notFound.verified, false);
  assert.equal(notFound.when.text, "evidence.date.notFound");
  const unchecked = evidenceView({
    ...base,
    check: "unchecked",
    snapshotId: null,
  });
  assert.equal(unchecked.verified, false);
  assert.equal(unchecked.when.text, "evidence.date.added");
  assert.equal(unchecked.when.at, base.checkedAt);
  assert.equal(
    translateApp("en", "evidence.date.notFound", { date: "Dec 9, 2026" }),
    "Not found on the page Dec 9, 2026",
  );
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

void test("a screenshot's read text splits into sentences that can be dropped one by one", () => {
  const read =
    "Official Voter Information Guide. Without adequate funding, 911 response times are slower. Prop. 43 makes it harder for you to fund critical services.";
  const sentences = readSentences(read);
  assert.deepEqual(sentences, [
    "Official Voter Information Guide.",
    "Without adequate funding, 911 response times are slower.",
    "Prop. 43 makes it harder for you to fund critical services.",
  ]);
  assert.equal(keptWords(sentences, new Set()), read);
  assert.equal(
    keptWords(sentences, new Set([0])),
    "Without adequate funding, 911 response times are slower. Prop. 43 makes it harder for you to fund critical services.",
  );
  assert.equal(keptWords(sentences, new Set([0, 1, 2])), "");
});

void test("a heading read from a screenshot is its own row, apart from the sentence under it", () => {
  const lines = [
    "Official Voter Information Guide · Prop 43",
    "Argument Against Proposition 43",
    "Without adequate funding, 911 response",
    "times are slower. Prop. 43 makes it",
    "harder to fund critical services.",
  ];
  const rows = readLineSentences(lines);
  assert.deepEqual(rows, [
    "Official Voter Information Guide · Prop 43",
    "Argument Against Proposition 43",
    "Without adequate funding, 911 response times are slower.",
    "Prop. 43 makes it harder to fund critical services.",
  ]);
  assert.equal(keptWords(rows, new Set()), joinReadLines(lines));
});

void test("a screenshot's headings start unticked, its sentences ticked", () => {
  const rows = [
    "Official Voter Information Guide • Prop 43",
    "Argument Against",
    "Without adequate funding, 911 response times are slower.",
    "Prop. 43 makes it harder for you to fund critical services.",
  ];
  const dropped = headingRows(rows);
  assert.deepEqual([...dropped], [0, 1]);
  assert.equal(
    keptWords(rows, dropped),
    "Without adequate funding, 911 response times are slower. Prop. 43 makes it harder for you to fund critical services.",
  );
  assert.equal(leadingDropped(rows.length, dropped), 2);
});

void test("a read with no punctuation keeps every row", () => {
  const rows = ["Vote no on 43", "Save our fire stations"];
  assert.equal(headingRows(rows).size, 0);
  assert.equal(leadingDropped(rows.length, new Set([0, 1])), 0);
});
