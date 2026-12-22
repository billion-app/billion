import assert from "node:assert/strict";
import test from "node:test";

import { translateApp } from "../../../i18n/app-strings";
import { authorOf, keptCopy, reportSummary, reportThanks } from "./reports";

const t = translateApp.bind(null, "en");

void test("a lone reason is named without repeating the count", () => {
  assert.equal(reportSummary(3, { abuse: 3 }, t), "3 reports · Abuse");
});

void test("mixed reasons are broken down, the most reported first", () => {
  assert.equal(
    reportSummary(3, { spam: 1, abuse: 2 }, t),
    "3 reports · Abuse 2 · Spam 1",
  );
});

void test("Keep only says a post is back when it had been hidden", () => {
  assert.equal(t(keptCopy(true)), "Kept. It’s back in the debate.");
  assert.equal(t(keptCopy(false)), "Kept. It stays in the debate.");
});

void test("a report sent straight from the sheet is thanked there", () => {
  assert.equal(reportThanks(false), "sheet");
});

void test("a report that waited for sign-in is thanked in a toast", () => {
  assert.equal(reportThanks(true), "toast");
});

void test("a reported writer wears the face the debate draws for them", () => {
  const writer = {
    id: "u1",
    name: "Alex Kim",
    publicName: "Alex K.",
    mascot: null,
  };
  assert.deepEqual(authorOf(writer, false, "Official guide"), {
    kind: "person",
    id: "u1",
    name: "Alex K.",
    isYou: false,
    checkPassedAt: null,
    mascot: null,
  });
  assert.equal(
    authorOf({ ...writer, mascot: "moon" }, false, "Official guide").kind,
    "person",
  );
  assert.deepEqual(
    authorOf({ ...writer, id: null }, false, "Official guide"),
    { kind: "deleted" },
  );
});
