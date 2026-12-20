import assert from "node:assert/strict";
import test from "node:test";

import {
  buildOpenStatesUrl,
  pageText,
  silentRunFailure,
  stripHtml,
} from "./open-states.js";

test("Open States include filters use repeated query parameters", () => {
  const url = buildOpenStatesUrl("/bills", {
    jurisdiction: "ocd-jurisdiction/country:us/state:ca/government",
    include: ["sponsorships", "abstracts", "actions", "versions"],
    per_page: 20,
  });

  assert.deepEqual(url.searchParams.getAll("include"), [
    "sponsorships",
    "abstracts",
    "actions",
    "versions",
  ]);
  assert.equal(url.searchParams.get("per_page"), "20");
});

const created = { status: "written", id: "new", created: true } as const;
const refreshed = { status: "written", id: "old", created: false } as const;
const deferred = (reason: string, count: number) =>
  Array.from(
    { length: count },
    () => ({ status: "deferred", reason }) as const,
  );

test("a run that stores no new bill while ten defer for one reason is silent", () => {
  assert.deepEqual(
    silentRunFailure([refreshed, ...deferred("no usable bill text yet", 10)]),
    { reason: "no usable bill text yet", count: 10 },
  );
});

test("one new bill stored, or nine of a kind deferred, is a working run", () => {
  assert.equal(
    silentRunFailure([created, ...deferred("no usable bill text yet", 40)]),
    undefined,
  );
  assert.equal(
    silentRunFailure([
      ...deferred("no usable bill text yet", 9),
      ...deferred("brief generation failed", 9),
    ]),
    undefined,
  );
});

test("the new-item budget and per-item skips never make a run silent", () => {
  assert.equal(
    silentRunFailure([
      ...deferred("run budget reached", 75),
      ...Array.from(
        { length: 20 },
        () =>
          ({
            status: "skipped",
            reason: "no summary source published",
          }) as const,
      ),
    ]),
    undefined,
  );
});

test("bill HTML decodes hex, decimal and named entities", () => {
  assert.equal(
    stripHtml(
      "<p>a&#xA0;&#xA0;regularly scheduled open meeting&#160;that is&nbsp;not &sect;&nbsp;1 &amp; more</p>",
    ),
    "a regularly scheduled open meeting that is not § 1 & more",
  );
  assert.equal(stripHtml("an &unknown; entity"), "an &unknown; entity");
});

test("PDF margin line numbers are dropped and numbers in the text are kept", () => {
  const at = (x: number, str: string) => ({
    str,
    transform: [1, 0, 0, 1, x, 0],
  });
  assert.equal(
    pageText([
      at(62, "1"),
      at(
        86,
        "SECTION 1.(a) Chapter 20 of the General Statutes is amended by adding a new",
      ),
      at(62, "2"),
      at(86, "Article"),
      at(56, "10"),
      at(120, "7"),
      at(130, "to read:"),
    ]),
    "SECTION 1.(a) Chapter 20 of the General Statutes is amended by adding a new Article 7 to read:",
  );
});

test("a page with no words, or one number in the margin, keeps its numbers", () => {
  const at = (x: number, str: string) => ({
    str,
    transform: [1, 0, 0, 1, x, 0],
  });
  assert.equal(
    pageText([at(60, "12"), at(90, "34"), at(120, "56")]),
    "12 34 56",
  );
  assert.equal(
    pageText([at(40, "2025"), at(62, "7"), at(86, "Page heading")]),
    "2025 7 Page heading",
  );
});
