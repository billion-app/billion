import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { GranuleSummary, RecordTextPointer } from "./record";
import type { BillSource } from "./types";
import { composeWriterInput } from "./evidence";
import { parseFlatText } from "./parse";
import {
  extractMeasureText,
  mayPrintMeasureText,
  recordSource,
  restoreRecordTextPointer,
} from "./record";
import { resolveBillSource } from "./resolve";

const fixture = (name: string) =>
  readFileSync(
    new URL(`../floor/__fixtures__/${name}`, import.meta.url),
    "utf8",
  );

const sres1011 = { congress: 119, billType: "sres", billNumber: "1011" };
const granule = fixture("crec-2026-12-19-PgS6823-2.htm");
const pointer = restoreRecordTextPointer("CREC-2026-12-19-pt1-PgS6823-2")!;

void test("the resolution body is taken out of its Record granule with no page header", () => {
  const text = extractMeasureText(granule, sres1011);
  assert.ok(text);
  const lines = text.split("\n");
  assert.equal(lines[0], "  Resolved,");
  assert.equal(lines[2], "SECTION 1. MEMBER SEXUAL RELATIONSHIPS.");
  assert.equal(lines.at(-1), "other.''.");
  assert.match(
    text,
    /``2\. A Senator shall not engage in a sexual relationship/,
  );
  assert.doesNotMatch(
    text,
    /Congressional Record|\[Page|\[Senate\]|gpo\.gov|S\. Res\. 1011|submitted the following|_{5}/,
  );
});

void test("the body is the granule's text between the designation and the rule, nothing added", () => {
  const text = extractMeasureText(granule, sres1011)!;
  const printed = granule
    .slice(granule.indexOf("S. Res. 1011\n") + "S. Res. 1011\n".length)
    .split("____________________")[0]!;
  const squash = (value: string) => value.replace(/\s+/g, " ").trim();
  assert.equal(squash(text), squash(printed));
});

void test("a page break inside the text leaves no marker", () => {
  const broken = granule.replace(
    "       ``2. A Senator",
    "\n[[Page S6824]]\n\n       ``2. A Senator",
  );
  assert.doesNotMatch(extractMeasureText(broken, sres1011)!, /Page S6824/);
});

void test("nothing is extracted when the granule does not plainly print the measure", () => {
  const other = { ...sres1011, billNumber: "1012" };
  assert.equal(extractMeasureText(granule, other), null, "another measure");
  assert.equal(
    extractMeasureText(granule, { ...sres1011, billType: "hres" }),
    null,
    "another type",
  );
  assert.equal(
    extractMeasureText(granule.replace(/_{20}/, ""), sres1011),
    null,
    "no closing rule",
  );
  assert.equal(
    extractMeasureText(
      granule.replace(
        "       Resolved,",
        "  The PRESIDING OFFICER. Without objection,",
      ),
      sres1011,
    ),
    null,
    "a body that does not open like a measure",
  );
  assert.equal(
    extractMeasureText(
      granule.replace("       Resolved,", "S. Res. 1011\n\n       Resolved,"),
      sres1011,
    ),
    null,
    "two designation lines",
  );
  assert.equal(extractMeasureText("<html>Not found</html>", sres1011), null);
});

void test("the submitted text is nominated and the floor proceedings on the same measure are not", () => {
  const target = { bill: sres1011, chamber: "Senate" } as const;
  const text = JSON.parse(
    fixture("crec-2026-12-19-PgS6823-2.summary.json"),
  ) as GranuleSummary;
  const proceedings = JSON.parse(
    fixture("crec-2026-12-19-PgS6832.summary.json"),
  ) as GranuleSummary;
  assert.equal(text.granuleId, "CREC-2026-12-19-pt1-PgS6823-2");
  assert.equal(proceedings.granuleId, "CREC-2026-12-19-pt1-PgS6832");

  assert.equal(mayPrintMeasureText(text, target), true);
  assert.equal(mayPrintMeasureText(proceedings, target), false);
  assert.equal(
    mayPrintMeasureText(text, { ...target, chamber: "House" }),
    false,
  );
  assert.equal(
    mayPrintMeasureText(text, {
      ...target,
      bill: { ...sres1011, billNumber: "1012" },
    }),
    false,
  );
  assert.equal(
    mayPrintMeasureText(text, {
      ...target,
      bill: { ...sres1011, congress: 118 },
    }),
    false,
  );
});

void test("a Record source is labelled with its day and page and links to GovInfo", () => {
  const source = recordSource(
    extractMeasureText(granule, sres1011)!,
    sres1011,
    pointer,
  );
  assert.deepEqual(source.version, {
    code: "crec",
    label: "Congressional Record, December 19, 2026, page S6823",
    date: "2026-12-19",
    url: "https://www.govinfo.gov/app/details/CREC-2026-12-19/CREC-2026-12-19-pt1-PgS6823-2",
  });
  assert.equal(source.structure, "flat");
});

void test("only a Record granule id is restored as a pointer", () => {
  assert.equal(
    restoreRecordTextPointer("CREC-2026-12-19-pt1-PgS6832"),
    "CREC-2026-12-19-pt1-PgS6832",
  );
  assert.equal(restoreRecordTextPointer("BILLS-119sres1011ats"), null);
  assert.equal(restoreRecordTextPointer(""), null);
});

void test("the writer is told a Record text is not the official version", () => {
  const record = recordSource(
    "Resolved, That the rules are amended.",
    sres1011,
    pointer,
  );
  const official = parseFlatText("Resolved, That the rules are amended.", {
    bill: sres1011,
    version: { code: "ats", label: "Agreed to Senate", date: null, url: "u" },
  });
  const headerOf = (source: BillSource) =>
    composeWriterInput({ status: "complete", mode: "full", source }).text.split(
      "\n",
    )[0];
  assert.equal(
    headerOf(record),
    "TEXT AS PRINTED IN THE CONGRESSIONAL RECORD (official version not yet published)",
  );
  assert.equal(headerOf(official), "OFFICIAL BILL TEXT");
});

const sourceWith = (code: string, text = "Resolved, That it is so.") =>
  parseFlatText(text, {
    bill: sres1011,
    version: { code, label: code, date: null, url: "u" },
  });

function resolving(have: {
  official?: BillSource;
  stored?: BillSource;
  record?: BillSource | Error;
}) {
  const calls: string[] = [];
  return {
    calls,
    resolve: (known: {
      billId: string | null;
      recordText: RecordTextPointer | null;
    }) =>
      resolveBillSource(sres1011, known, {
        fetchOfficial: async () => {
          calls.push("official");
          return have.official;
        },
        loadStored: async () => {
          calls.push("stored");
          return have.stored ?? null;
        },
        fetchRecord: async () => {
          calls.push("record");
          if (have.record instanceof Error) throw have.record;
          return have.record;
        },
      }),
  };
}

void test("official text wins over a stored Record text, which hands the bill off", async () => {
  const official = sourceWith("ats");
  const { resolve, calls } = resolving({
    official,
    stored: sourceWith("crec"),
    record: sourceWith("crec"),
  });
  assert.equal(await resolve({ billId: "b", recordText: pointer }), official);
  assert.deepEqual(calls, ["official"]);
});

void test("a stored Record text is reused without asking GovInfo again", async () => {
  const stored = sourceWith("crec");
  const { resolve, calls } = resolving({ stored, record: new Error("down") });
  assert.equal(await resolve({ billId: "b", recordText: pointer }), stored);
  assert.deepEqual(calls, ["official", "stored"]);
});

void test("a stored draft is not reused as the bill's text", async () => {
  const { resolve } = resolving({ stored: sourceWith("draft") });
  assert.equal(await resolve({ billId: "b", recordText: null }), undefined);
});

void test("the Record text at the ledger pointer is read when nothing else exists", async () => {
  const record = sourceWith("crec");
  const { resolve, calls } = resolving({ record });
  assert.equal(await resolve({ billId: null, recordText: pointer }), record);
  assert.deepEqual(calls, ["official", "record"]);
});

void test("no text anywhere, or GovInfo down, resolves to no text", async () => {
  assert.equal(
    await resolving({}).resolve({ billId: null, recordText: null }),
    undefined,
  );
  assert.equal(
    await resolving({ record: new Error("HTTP 503") }).resolve({
      billId: "b",
      recordText: pointer,
    }),
    undefined,
  );
});
