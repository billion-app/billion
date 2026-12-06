import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { ApiTextVersion } from "./fetch";
import {
  fetchBillSource,
  orderTextVersionsNewestFirst,
  versionCodeFromUrl,
} from "./fetch";
import { BillDownloadError, BillParseError } from "./parse";

const hr7008 = readFileSync(
  new URL("./__fixtures__/hr_7008.xml", import.meta.url),
  "utf8",
);
const id = { congress: 119, billType: "hr", billNumber: "7008" };
const doc = (stage: string, extension: string) =>
  `https://www.congress.gov/119/bills/hr7008/BILLS-119hr7008${stage}.${extension}`;

const version = (
  type: string,
  date: string | null,
  stage: string,
  formats: ("xml" | "htm" | "pdf")[],
): ApiTextVersion => ({
  type,
  date,
  formats: formats.map((extension) => ({
    type: { xml: "Formatted XML", htm: "Formatted Text", pdf: "PDF" }[
      extension
    ],
    url: doc(stage, extension),
  })),
});

/** Serves the version list and the named documents; records what was downloaded. */
function stubCongress(
  t: test.TestContext,
  versions: ApiTextVersion[],
  documents: Record<string, string | number>,
) {
  process.env.CONGRESS_API_KEY = "test-key";
  const downloaded: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.host === "api.congress.gov") {
      assert.equal(url.pathname, "/v3/bill/119/hr/7008/text");
      return Response.json({ textVersions: versions });
    }
    downloaded.push(url.href);
    const body = documents[url.href];
    if (typeof body === "string") return new Response(body);
    return new Response("unavailable", { status: body ?? 404 });
  });
  return downloaded;
}

test("the version code is the stage suffix of the document name", () => {
  assert.equal(versionCodeFromUrl(doc("eh", "xml")), "eh");
  assert.equal(
    versionCodeFromUrl(
      "https://www.congress.gov/119/bills/sjres12/BILLS-119sjres12enr.htm",
    ),
    "enr",
  );
  assert.equal(
    versionCodeFromUrl(
      "https://www.congress.gov/119/plaws/publ21/PLAW-119publ21.htm",
    ),
    "plaw",
  );
  assert.equal(
    versionCodeFromUrl("https://www.congress.gov/somewhere/else.xml"),
    undefined,
  );
});

test("fetches the newest version as XML, whatever order the API lists them in", async (t) => {
  const downloaded = stubCongress(
    t,
    [
      version("Introduced in House", "2026-01-12T05:00:00Z", "ih", ["xml"]),
      version("Engrossed in House", "2026-07-22T04:00:00Z", "eh", [
        "htm",
        "pdf",
        "xml",
      ]),
      version("Undated", null, "rh", ["xml"]),
    ],
    { [doc("eh", "xml")]: hr7008 },
  );

  const source = await fetchBillSource(id);

  assert.deepEqual(downloaded, [doc("eh", "xml")]);
  assert.deepEqual(source?.version, {
    code: "eh",
    label: "Engrossed in House",
    date: "2026-07-22",
    url: doc("eh", "xml"),
  });
  assert.equal(source.structure, "xml");
  assert.deepEqual(source.bill, id);
  assert.deepEqual(
    source.sections.map((section) => section.locator),
    ["Sec. 1", "Sec. 2", "Sec. 3"],
  );
});

test("reads Formatted Text as one flat unit when the newest version lists no XML", async (t) => {
  stubCongress(
    t,
    [
      version("Introduced in House", "2026-01-12T05:00:00Z", "ih", ["xml"]),
      version("Engrossed in House", "2026-07-22T04:00:00Z", "eh", ["htm"]),
    ],
    {
      [doc("eh", "htm")]:
        "<html><body><pre>SECTION 1. SHORT TITLE.\n  This Act may be cited as the &lt;Test&gt; Act.</pre></body></html>",
    },
  );

  const source = await fetchBillSource(id);

  assert.equal(source?.structure, "flat");
  assert.equal(source.version.code, "eh");
  assert.deepEqual(
    source.sections.map((section) => section.text),
    ["SECTION 1. SHORT TITLE. This Act may be cited as the <Test> Act."],
  );
});

test("a cut or error-page Formatted Text download throws instead of being stored as the bill", async (t) => {
  const page =
    "<html><body><pre>SECTION 1. SHORT TITLE.\n  This Act may be cited as the Test Act.\nSEC. 2. PENALTY.</pre></body></html>";
  for (const body of [
    page.slice(0, page.indexOf("SEC. 2.")),
    "<html><body><h1>Service unavailable</h1></body></html>",
  ]) {
    await t.test(body.slice(0, 30), async (t) => {
      stubCongress(
        t,
        [version("Engrossed in House", "2026-07-22T04:00:00Z", "eh", ["htm"])],
        { [doc("eh", "htm")]: body },
      );
      await assert.rejects(fetchBillSource(id), BillDownloadError);
    });
  }
});

test("an enacted bill is read from its enrolled XML, not its public law HTML", async (t) => {
  const law: ApiTextVersion = {
    type: "Public Law",
    date: "2026-09-01T04:00:00Z",
    formats: [
      {
        type: "Formatted Text",
        url: "https://www.congress.gov/119/plaws/publ21/PLAW-119publ21.htm",
      },
      {
        type: "United States Legislative Markup",
        url: "https://www.congress.gov/119/plaws/publ21/PLAW-119publ21_uslm.xml",
      },
    ],
  };
  const downloaded = stubCongress(
    t,
    [
      law,
      version("Engrossed in House", "2026-07-22T04:00:00Z", "eh", ["xml"]),
      version("Enrolled Bill", null, "enr", ["xml", "htm"]),
    ],
    { [doc("enr", "xml")]: hr7008 },
  );

  const source = await fetchBillSource(id);

  assert.equal(source?.structure, "xml");
  assert.equal(source.version.code, "enr");
  assert.equal(source.sections.length, 3);
  assert.deepEqual(downloaded, [doc("enr", "xml")]);
});

test("a failed XML download throws instead of falling back to flat text or an older version", async (t) => {
  const downloaded = stubCongress(
    t,
    [
      version("Engrossed in House", "2026-07-22T04:00:00Z", "eh", [
        "xml",
        "htm",
      ]),
      version("Introduced in House", "2026-01-12T05:00:00Z", "ih", ["xml"]),
    ],
    { [doc("eh", "htm")]: "flat text", [doc("ih", "xml")]: hr7008 },
  );

  await assert.rejects(fetchBillSource(id), /HTTP 404/);
  assert.deepEqual(downloaded, [doc("eh", "xml")]);
});

test("a cut XML download throws for the retry queue even when flat text is listed", async (t) => {
  const downloaded = stubCongress(
    t,
    [
      version("Engrossed in House", "2026-07-22T04:00:00Z", "eh", [
        "xml",
        "htm",
      ]),
    ],
    {
      [doc("eh", "xml")]: hr7008.slice(0, hr7008.length / 2),
      [doc("eh", "htm")]: "flat text",
    },
  );

  await assert.rejects(fetchBillSource(id), BillDownloadError);
  assert.deepEqual(downloaded, [doc("eh", "xml")]);
});

const unsectionable = "<bill><form>no body element</form></bill>";

test("XML that cannot be sectioned falls back to the same version's Formatted Text", async (t) => {
  const downloaded = stubCongress(
    t,
    [
      version("Engrossed in House", "2026-07-22T04:00:00Z", "eh", [
        "xml",
        "htm",
      ]),
      version("Introduced in House", "2026-01-12T05:00:00Z", "ih", ["xml"]),
    ],
    {
      [doc("eh", "xml")]: unsectionable,
      [doc("eh", "htm")]:
        "<html><body><pre>SECTION 1. The whole engrossed text.</pre></body></html>",
      [doc("ih", "xml")]: hr7008,
    },
  );

  const source = await fetchBillSource(id);

  assert.deepEqual(downloaded, [doc("eh", "xml"), doc("eh", "htm")]);
  assert.equal(source?.structure, "flat");
  assert.deepEqual(source.version, {
    code: "eh",
    label: "Engrossed in House",
    date: "2026-07-22",
    url: doc("eh", "htm"),
  });
  assert.deepEqual(
    source.sections.map((section) => section.text),
    ["SECTION 1. The whole engrossed text."],
  );
});

test("XML that cannot be sectioned throws BillParseError when the version lists no flat text", async (t) => {
  stubCongress(
    t,
    [version("Engrossed in House", "2026-07-22T04:00:00Z", "eh", ["xml"])],
    { [doc("eh", "xml")]: unsectionable },
  );

  await assert.rejects(fetchBillSource(id), BillParseError);
});

test("skips a PDF-only version and returns undefined when no version is readable", async (t) => {
  const pdfOnly = version("Enrolled Bill", "2026-08-01T04:00:00Z", "enr", [
    "pdf",
  ]);
  const downloaded = stubCongress(
    t,
    [
      pdfOnly,
      version("Engrossed in House", "2026-07-22T04:00:00Z", "eh", ["xml"]),
    ],
    { [doc("eh", "xml")]: hr7008 },
  );
  assert.equal((await fetchBillSource(id))?.version.code, "eh");
  assert.deepEqual(downloaded, [doc("eh", "xml")]);

  stubCongress(t, [pdfOnly], {});
  assert.equal(await fetchBillSource(id), undefined);
  stubCongress(t, [], {});
  assert.equal(await fetchBillSource(id), undefined);
});

const textVersion = (type: string, date: string | null) => ({
  type,
  date,
  formats: [{ type: "Formatted Text", url: `https://example.test/${type}` }],
});

test("orderTextVersionsNewestFirst picks the operative text, not the introduced draft", () => {
  // The real H.R. 7008 payload order: congress.gov returns newest-first, and a
  // plain reverse() picked "Introduced in House" — missing the photo-ID
  // provisions added by the substitute the House actually passed.
  const versions = [
    textVersion("Engrossed in House", "2026-07-22T04:00:00Z"),
    textVersion("Reported in House", "2026-02-03T05:00:00Z"),
    textVersion("Introduced in House", "2026-01-12T05:00:00Z"),
  ];

  assert.equal(
    orderTextVersionsNewestFirst(versions)[0]!.type,
    "Engrossed in House",
  );
  // Same answer regardless of the order the API hands us.
  assert.equal(
    orderTextVersionsNewestFirst([...versions].reverse())[0]!.type,
    "Engrossed in House",
  );
});

test("orderTextVersionsNewestFirst sorts undated versions last", () => {
  const ordered = orderTextVersionsNewestFirst([
    textVersion("Undated", null),
    textVersion("Introduced in House", "2026-01-12T05:00:00Z"),
    textVersion("Engrossed in House", "2026-07-22T04:00:00Z"),
  ]);
  assert.deepEqual(
    ordered.map((v) => v.type),
    ["Engrossed in House", "Introduced in House", "Undated"],
  );
});
