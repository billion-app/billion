import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { deflateRawSync } from "node:zlib";

import {
  californiaBillId,
  camlToText,
  createCaliforniaPubinfo,
} from "./california-pubinfo.js";

const BASE_URL = "https://pubinfo.test";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function buildZip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = Buffer.from(name);
    const data = deflateRawSync(Buffer.from(content));
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(Buffer.byteLength(content), 22);
    local.writeUInt16LE(nameBytes.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(Buffer.byteLength(content), 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBytes, data);
    centrals.push(central, nameBytes);
    offset += local.length + nameBytes.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(directory.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, eocd]);
}

interface Version {
  versionId: string;
  billId: string;
  versionNum: number;
  action: string;
  text: string;
  active?: boolean;
}

/** A pubinfo dump: the version table plus one CAML document per version. */
function dump(versions: Version[]): Buffer {
  const files: Record<string, string> = {};
  const rows = versions.map((version, index) => {
    const lob = `BILL_VERSION_TBL_${index + 1}.lob`;
    files[lob] =
      `<caml:MeasureDoc xmlns:caml="http://lc.ca.gov/legalservices/schemas/caml.1#"><caml:Bill><caml:BillSection><caml:Content><p>${version.text}</p></caml:Content></caml:BillSection></caml:Bill></caml:MeasureDoc>`;
    return [
      `\`${version.versionId}\``,
      `\`${version.billId}\``,
      String(version.versionNum),
      "2026-12-07 00:00:00",
      `\`${version.action}\``,
      "NULL",
      "`Subject: with a tab-free title.`",
      "`Majority`",
      "`No`",
      "`No`",
      "`No`",
      "NULL",
      "`No`",
      "`No`",
      lob,
      version.active === false ? "`N`" : "`Y`",
      "`LEG_ESI`",
      "2026-12-07 17:06:04",
    ].join("\t");
  });
  files["BILL_VERSION_TBL.dat"] = rows.join("\n") + "\n";
  return buildZip(files);
}

interface ServedArchive {
  bytes: Buffer;
  lastModified: Date;
}

/** A static file server that answers Range requests the way the real one does. */
function server(
  archives: Record<string, ServedArchive>,
  options: { honourRange?: boolean } = {},
) {
  const requested: string[] = [];
  const fetcher = async (url: string, init?: RequestInit) => {
    requested.push(url);
    const archive = archives[url.slice(BASE_URL.length + 1)];
    if (!archive) return new Response("not found", { status: 404 });
    const headers = { "last-modified": archive.lastModified.toUTCString() };
    const range = new Headers(init?.headers).get("range") ?? "";
    if (options.honourRange === false || !range) {
      return new Response(new Uint8Array(archive.bytes), {
        status: 200,
        headers,
      });
    }
    const size = archive.bytes.length;
    const suffix = /^bytes=-(\d+)$/.exec(range);
    const span = /^bytes=(\d+)-(\d+)$/.exec(range);
    const start = suffix
      ? Math.max(0, size - Number(suffix[1]))
      : Number(span![1]);
    const end = suffix ? size - 1 : Math.min(size - 1, Number(span![2]));
    return new Response(
      new Uint8Array(archive.bytes.subarray(start, end + 1)),
      {
        status: 206,
        headers: {
          ...headers,
          "content-range": `bytes ${start}-${end}/${size}`,
        },
      },
    );
  };
  return { fetcher, requested };
}

function dailies(
  overrides: Record<string, ServedArchive>,
): Record<string, ServedArchive> {
  const archives: Record<string, ServedArchive> = {};
  DAYS.forEach((day, index) => {
    archives[`pubinfo_daily_${day}.zip`] = {
      bytes: dump([]),
      lastModified: new Date(Date.UTC(2026, 10, 20 + index)),
    };
  });
  return { ...archives, ...overrides };
}

const AB1 = "202720280AB1";

test("the lowest active version number is the bill's current text", async () => {
  const { fetcher } = server(
    dailies({
      "pubinfo_daily_Mon.zip": {
        bytes: dump([
          {
            versionId: "20270AB199INT",
            billId: AB1,
            versionNum: 99,
            action: "Introduced",
            text: "introduced text",
          },
          {
            versionId: "20270AB198AMD",
            billId: AB1,
            versionNum: 98,
            action: "Amended Assembly",
            text: "amended text",
          },
          {
            versionId: "20270AB197AMD",
            billId: AB1,
            versionNum: 97,
            action: "Amended Senate",
            text: "withdrawn text",
            active: false,
          },
        ]),
        lastModified: new Date("2026-12-08T05:20:13Z"),
      },
    }),
  );

  const result = await createCaliforniaPubinfo({
    fetcher,
    baseUrl: BASE_URL,
  }).billText(AB1);

  assert.equal(result?.text, "BILL TEXT\n\namended text");
  assert.equal(result?.action, "Amended Assembly");
  assert.equal(result?.date, "2026-12-07");
  assert.equal(
    result?.citationUrl,
    "https://leginfo.legislature.ca.gov/faces/billTextClient.xhtml?bill_id=202720280AB1",
  );
});

test("a newer daily dump wins over an older one, whatever its weekday", async () => {
  const { fetcher } = server(
    dailies({
      "pubinfo_daily_Wed.zip": {
        bytes: dump([
          {
            versionId: "20270AB199INT",
            billId: AB1,
            versionNum: 99,
            action: "Introduced",
            text: "last week",
          },
        ]),
        lastModified: new Date("2026-11-26T05:20:00Z"),
      },
      "pubinfo_daily_Sat.zip": {
        bytes: dump([
          {
            versionId: "20270AB199INT",
            billId: AB1,
            versionNum: 99,
            action: "Introduced",
            text: "this week",
          },
        ]),
        lastModified: new Date("2026-12-06T05:20:00Z"),
      },
    }),
  );

  const result = await createCaliforniaPubinfo({
    fetcher,
    baseUrl: BASE_URL,
  }).billText(AB1);

  assert.equal(result?.text, "BILL TEXT\n\nthis week");
  assert.equal(result?.archiveUrl, `${BASE_URL}/pubinfo_daily_Sat.zip`);
});

test("a bill no daily dump touched comes from its session archive", async () => {
  const billId = "202520260AB2554";
  const { fetcher, requested } = server(
    dailies({
      "pubinfo_2025.zip": {
        bytes: dump([
          {
            versionId: "20250AB255498AMD",
            billId,
            versionNum: 98,
            action: "Amended Assembly",
            text: "session text",
          },
        ]),
        lastModified: new Date("2026-11-30T05:26:04Z"),
      },
    }),
  );
  const pubinfo = createCaliforniaPubinfo({ fetcher, baseUrl: BASE_URL });

  const result = await pubinfo.billText(billId);
  const requestsAfterFirst = requested.length;
  assert.equal(result?.text, "BILL TEXT\n\nsession text");
  assert.equal(result?.archiveUrl, `${BASE_URL}/pubinfo_2025.zip`);

  assert.equal(await pubinfo.billText("202520260AB9999"), undefined);
  assert.equal(
    requested.length,
    requestsAfterFirst,
    "the dumps' version tables are read once per run",
  );
});

test("a server that ignores Range is refused rather than downloaded whole", async () => {
  const { fetcher } = server(dailies({}), { honourRange: false });

  await assert.rejects(
    createCaliforniaPubinfo({ fetcher, baseUrl: BASE_URL }).billText(AB1),
    /206/,
  );
});

test("an amended CAML version flattens to its current text with the digest", () => {
  const xml = readFileSync(
    new URL("__fixtures__/ca-pubinfo/AB2554-amended.xml", import.meta.url),
    "utf8",
  );

  const paragraphs = camlToText(xml).split("\n\n");

  assert.deepEqual(paragraphs.slice(0, 5), [
    "Introduced by Assembly Member Addis",
    "An act to amend Section 1205.5 of the Public Utilities Code, relating to railroad crossings.",
    "LEGISLATIVE COUNSEL'S DIGEST",
    "Railroad crossings: permit applications: review: public notice.",
    "Under existing law, the Public Utilities Commission has the exclusive power to, among other things, determine and prescribe the manner and the terms of installation, operation, maintenance, use, and protection of railroad crossings. Existing law prohibits the construction of a public road, highway, or street across the track of any railroad corporation at grade and other specified actions with regard to railroad crossings without the permission of the commission.",
  ]);
  assert.deepEqual(paragraphs.slice(7, 13), [
    "BILL TEXT",
    "The people of the State of California do enact as follows:",
    "SECTION 1.",
    "Section 1205.5 of the Public Utilities Code is amended to read:",
    "1205.5.",
    "(a) The commission, upon initiating a ratesetting proceeding, shall determine whether the proceeding is an exempt railroad crossing application. If the application is deemed an exempt railroad crossing application, the commission shall issue a proposed resolution with an expedited review and approval process pursuant to subdivisions (b) and (c).",
  ]);
  const text = paragraphs.join("\n\n");
  assert.doesNotMatch(
    text,
    /Section 701|Public utilities: regulation/,
    "struck text is gone",
  );
  assert.doesNotMatch(text, /MAJORITY|20250AB/, "version metadata is gone");
});

test("the leginfo bill key comes from the text link, else from session and identifier", () => {
  assert.equal(
    californiaBillId({
      textUrl:
        "https://leginfo.legislature.ca.gov/faces/billPdf.xhtml?bill_id=202520261SBX12&version=x",
      session: "20252026",
      identifier: "SBX1 2",
    }),
    "202520261SBX12",
  );
  assert.equal(
    californiaBillId({ session: "20272028", identifier: "AB 1" }),
    "202720280AB1",
  );
  assert.equal(
    californiaBillId({
      session: "2025-2026 First Extraordinary Session",
      identifier: "ABX1 1",
    }),
    undefined,
  );
});
