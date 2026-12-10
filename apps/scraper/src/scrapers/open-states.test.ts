import assert from "node:assert/strict";
import test from "node:test";

import { buildOpenStatesUrl, silentRunFailure } from "./open-states.js";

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
