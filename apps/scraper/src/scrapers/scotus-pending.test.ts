import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { courtSourceDocuments } from "@acme/validators";

import { courtProceeding } from "../utils/ai/court-brief.js";
import { SCOTUS_COURT } from "../utils/court-identity.js";
import {
  captionTitle,
  collectScotusCases,
  orderPending,
  parseDocket,
  parseGrantedList,
} from "./scotus-source.js";
import { runScotus } from "./scotus.js";

const base = "https://www.supremecourt.gov";
const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/scotus/${name}`, import.meta.url), "utf8");
const list26 = fixture("granted-list-26.txt");
const list25 = fixture("granted-list-25.txt");
const docket170 = JSON.parse(fixture("docket-25-170.json")) as unknown;
const docket332 = JSON.parse(fixture("docket-25-332.json")) as unknown;
const docket250 = JSON.parse(fixture("docket-25-250.json")) as unknown;
const docket886 = JSON.parse(fixture("docket-25-886.json")) as unknown;
const docket238 = JSON.parse(fixture("docket-25-238.json")) as unknown;
const emptyIndex = `<table><tr><th>Date</th><th>Docket</th><th>Name</th></tr></table>`;
const emptyList = "SUPREME COURT OF THE UNITED STATES GRANTED & NOTED LIST";

interface Site {
  /** Docket JSON by docket number; any other docket gets a plain grant. */
  dockets?: Record<string, unknown>;
  questions?: Record<string, string | number>;
  lists?: Record<string, string | number>;
  /** HTML for a slip-opinion index row, by two-digit term. */
  slip?: Record<string, string>;
  /** Whole index page, by two-digit term, for pages that are not a table. */
  index?: Record<string, string>;
}

/** The Court's site as the scraper sees it: PDFs arrive as their extracted text. */
function court(site: Site = {}) {
  const requests: string[] = [];
  const fetch = async (url: string) => {
    requests.push(url);
    const path = new URL(url).pathname;
    const answer = (
      body: string | number | undefined,
      fallback: string | number,
    ) => {
      const chosen = body ?? fallback;
      return typeof chosen === "number"
        ? new Response("missing", { status: chosen })
        : new Response(chosen);
    };
    const listTerm = /^\/orders\/(\d{2})grantednotedlist\.pdf$/.exec(path);
    if (listTerm)
      return answer(
        site.lists?.[listTerm[1]!],
        { "26": list26, "25": list25, "27": 404 }[listTerm[1]!] ?? emptyList,
      );
    const index = /^\/opinions\/(slipopinion|relatingtoorders)\/(\d{2})$/.exec(
      path,
    );
    if (index)
      return new Response(
        site.index?.[index[2]!] ??
          (index[1] === "slipopinion"
            ? (site.slip?.[index[2]!] ?? emptyIndex)
            : emptyIndex),
      );
    const docket = /^\/RSS\/Cases\/JSON\/(.+)\.json$/.exec(path)?.[1];
    if (docket)
      return Response.json(
        site.dockets?.[docket] ?? {
          CaseNumber: `${docket} `,
          ProceedingsandOrder: [
            { Date: "Jun 29 2026", Text: "Petition GRANTED.", Links: [] },
          ],
        },
      );
    const qp = /^\/qp\/(.+)\.pdf$/.exec(path)?.[1];
    if (qp)
      return answer(
        site.questions?.[qp],
        qp === "25-00170qp"
          ? fixture("qp-25-170.txt")
          : `${qp.toUpperCase()} QUESTION PRESENTED: Whether the lower court erred.`,
      );
    if (/^\/opinions\/\d{2}pdf\//.test(path))
      return new Response("The Court reverses the judgment below.");
    throw new Error(`Unexpected request: ${url}`);
  };
  const readPdf = async (bytes: Uint8Array) => new TextDecoder().decode(bytes);
  return { fetch, readPdf, requests };
}

const december = new Date("2026-12-21");

void test("the granted list yields each undecided case with its dates and lower court", () => {
  const cases = parseGrantedList(list26, 2026);
  const byDocket = new Map(cases.map((entry) => [entry.docket, entry]));

  const pepsi = byDocket.get("24-1016");
  assert.equal(pepsi?.caption, "RISEANDSHINE CORP. V. PEPSICO, INC.");
  assert.equal(pepsi?.lowerCourt, "USCA-2");
  assert.equal(pepsi?.grantedDate.toISOString(), "2026-06-29T00:00:00.000Z");
  assert.equal(pepsi?.argumentDate?.toISOString(), "2027-01-12T00:00:00.000Z");

  // Consolidated cases are argued together but keep their own docket and lower court.
  assert.equal(byDocket.get("25-238")?.caption, "KHAYA V. COOK COUNTY");
  assert.equal(byDocket.get("25-238")?.lowerCourt, "USCA-7");
  assert.equal(byDocket.get("25-566")?.caption, "GRANT V. HIGGINS");
  assert.equal(byDocket.get("25-566")?.lowerCourt, "USCA-2");
  assert.deepEqual(
    byDocket.get("25-566")?.argumentDate,
    byDocket.get("25-238")?.argumentDate,
  );

  // A grant with no argument date yet is still pending.
  assert.equal(byDocket.get("25-944")?.argumentDate, undefined);
  assert.equal(byDocket.get("25-944")?.grantedDate.getUTCMonth(), 10);

  // The list marks decided cases itself.
  assert.equal(byDocket.get("25-459")?.closed, true);
  assert.equal(pepsi?.closed, false);
  assert.ok(cases.every((entry) => entry.year === 2026));

  // Last term's list is nearly all decided.
  assert.equal(
    parseGrantedList(list25, 2025).find((entry) => entry.docket === "24-38")
      ?.closed,
    true,
  );
  assert.throws(
    () => parseGrantedList("Access denied", 2026),
    /Unrecognized Supreme Court granted list/,
  );
});

void test("the docket reports posture, drops decided cases, and keeps only milestones", () => {
  const argued = parseDocket(docket170, "25-170");
  assert.equal(argued.decidedOn, undefined);
  assert.equal(argued.status, "Argued");
  assert.equal(argued.qpUrl, `${base}/qp/25-00170qp.pdf`);
  assert.match(argued.lowerCourtName ?? "", /Supreme Court of Colorado/);
  const texts = argued.proceedings.map((entry) => entry.text);
  assert.match(texts[0]!, /^Argued\./);
  assert.ok(texts.some((text) => /^SET FOR ARGUMENT on Monday/.test(text)));
  assert.ok(texts.some((text) => /^Petition GRANTED/.test(text)));
  assert.ok(texts.every((text) => !/^Brief amic/i.test(text)));
  assert.ok(texts.every((text) => !/not accepted/i.test(text)));
  const times = argued.proceedings.map((entry) => entry.date.getTime());
  assert.deepEqual(
    times,
    [...times].sort((a, b) => b - a),
  );
  const brief = argued.proceedings.find((entry) =>
    /^Brief of petitioners/.test(entry.text),
  );
  assert.match(
    brief?.links[0]?.url ?? "",
    /^https:\/\/www\.supremecourt\.gov\//,
  );

  const decided = parseDocket(docket332, "25-332");
  assert.equal(decided.decidedOn?.toISOString(), "2026-06-29T00:00:00.000Z");
  assert.equal(decided.status, "Argued");
  assert.throws(() => parseDocket(docket170, "25-332"), /is not 25-332/);
  // Capital cases carry a banner after the number.
  assert.equal(
    parseDocket(
      { ...(docket170 as object), CaseNumber: "25-170 *** CAPITAL CASE ***" },
      "25-170",
    ).status,
    "Argued",
  );
});

void test("dismissing one party leaves the case alive for everyone else", async () => {
  const khaya = parseDocket(docket238, "25-238");
  assert.equal(khaya.decidedOn, undefined);
  assert.equal(khaya.status, "Argued");
  assert.ok(
    khaya.proceedings.some((entry) =>
      /only as to petitioner Cutberto Viramontes/.test(entry.text),
    ),
    "the partial dismissal still shows on the docket",
  );

  for (const storedPending of [[], ["25-238"]]) {
    const cases = await collectScotusCases(100, december, {
      ...court({ dockets: { "25-238": docket238 } }),
      storedPending,
    });
    assert.equal(
      cases.find((item) => item.caseNumber === "25-238")?.status,
      "Argued",
      `stored: ${storedPending.join(", ") || "none"}`,
    );
  }
});

void test("a docket outcome on a case the list still shows open needs a final entry", async () => {
  const lagging = `${emptyList} 25-332 CFX TRUMP V. SLAUGHTER Court: USCA-DC Granted: 9/22/25 Argument Date: 12/8/25`;
  const { ProceedingsandOrder, ...rest } = docket332 as {
    ProceedingsandOrder: { Text: string }[];
  };
  const beforeJudgmentIssued = {
    ...rest,
    ProceedingsandOrder: ProceedingsandOrder.filter(
      (entry) => !/^Judgment Issued/.test(entry.Text),
    ),
  };
  const read = (docket: unknown) =>
    collectScotusCases(10, december, {
      ...court({ lists: { "26": lagging }, dockets: { "25-332": docket } }),
      storedPending: ["25-332"],
    });
  assert.deepEqual(
    (await read(beforeJudgmentIssued)).map((item) => item.status),
    ["Argued"],
  );
  assert.deepEqual(
    (await read(docket332)).map((item) => item.status),
    ["Decided; see docket"],
  );
});

void test("captions read as ordinary case names", () => {
  assert.equal(
    captionTitle(
      "SUNCOR ENERGY (U.S.A.) INC. V. COMMISSIONERS OF BOULDER COUNTY",
    ),
    "Suncor Energy (U.S.A.) Inc. v. Commissioners of Boulder County",
  );
  assert.equal(
    captionTitle("WASSILY V. BLANCHE, ATT’Y GEN."),
    "Wassily v. Blanche, Att’y Gen.",
  );
  assert.equal(
    captionTitle("DEPARTMENT OF LABOR V. SUN VALLEY ORCHARDS, LLC"),
    "Department of Labor v. Sun Valley Orchards, LLC",
  );
  assert.equal(
    captionTitle("FTC V. GOLDMAN SACHS BANK USA"),
    "FTC v. Goldman Sachs Bank USA",
  );
  assert.equal(
    captionTitle("DEPARTMENT OF JUSTICE V. MCNUTT"),
    "Department of Justice v. McNutt",
  );
  assert.equal(
    captionTitle("OFFICE OF THE NY ATT’Y GEN. V. HOFFMANN"),
    "Office of the NY Att’y Gen. v. Hoffmann",
  );
  assert.equal(
    captionTitle("HOFFMANN V. WBI ENERGY TRANSMISSION, INC."),
    "Hoffmann v. WBI Energy Transmission, Inc.",
  );
  assert.equal(
    captionTitle("SMITH V. TRIED BY FIRE"),
    "Smith v. Tried by Fire",
  );
  // Y is a vowel in a name, so these are words, not initialisms.
  assert.equal(captionTitle("LYNCH V. FLYNN"), "Lynch v. Flynn");
  assert.equal(captionTitle("NYC V. NYPD"), "NYC v. NYPD");
  assert.equal(captionTitle("BYRD V. SMYTH"), "Byrd v. Smyth");
});

void test("soonest argument first, then fresh grants, then argued cases awaiting a ruling", () => {
  const entry = (docket: string, granted: string, argument?: string) => ({
    docket,
    caption: docket,
    grantedDate: new Date(granted),
    argumentDate: argument ? new Date(argument) : undefined,
    year: 2026,
    closed: false,
  });
  const ordered = orderPending(
    [
      entry("a-argued-long-ago", "2026-01-05", "2026-10-05"),
      entry("b-old-grant", "2026-06-01"),
      entry("c-later", "2027-02-01", "2027-02-23"),
      entry("d-fresh-grant", "2026-12-16"),
      entry("e-sooner", "2026-09-01", "2027-01-12"),
      entry("f-argued-recently", "2026-02-01", "2026-12-09"),
    ],
    december,
  ).map((item) => item.docket);
  assert.deepEqual(ordered, [
    "e-sooner",
    "c-later",
    "d-fresh-grant",
    "b-old-grant",
    "f-argued-recently",
    "a-argued-long-ago",
  ]);
});

void test("a granted case is stored as the row its later ruling will update", async () => {
  const site = court({ dockets: { "25-170": docket170 } });
  const cases = await collectScotusCases(100, december, site);
  const suncor = cases.find((item) => item.caseNumber === "25-170");
  assert.ok(suncor);
  assert.equal(suncor.court, SCOTUS_COURT);
  assert.equal(
    suncor.title,
    "Suncor Energy (U.S.A.) Inc. v. Commissioners of Boulder County",
  );
  assert.equal(suncor.status, "Argued");
  assert.equal(suncor.filedDate?.toISOString(), "2026-02-23T00:00:00.000Z");
  assert.equal(
    suncor.url,
    `${base}/docket/docketfiles/html/public/25-170.html`,
  );
  assert.equal(courtProceeding(suncor), "unknown");

  const documents = courtSourceDocuments(suncor.fullText ?? "", suncor.url!);
  assert.deepEqual(
    documents.map((document) => document.url),
    [`${base}/qp/25-00170qp.pdf`, suncor.url],
  );
  assert.match(documents[0]!.text, /QUESTION PRESENTED:\s+Whether federal law/);
  assert.match(documents[1]!.text, /Lower court: Supreme Court of Colorado/);
  assert.match(
    documents[1]!.text,
    /Argument date on the Court's list: 2026-10-05/,
  );
  const docketLines = documents[1]!.text
    .split("\n")
    .filter((line) => line.startsWith("- "));
  assert.match(docketLines[0]!, /^- 2026-10-05: Argued\./);
  assert.ok(docketLines.every((line) => !/^- [\d-]+: Brief amic/i.test(line)));

  const others = cases.filter((item) => item.caseNumber !== "25-170");
  assert.ok(others.length > 10);
  assert.ok(others.every((item) => item.court === SCOTUS_COURT));
  assert.ok(others.every((item) => item.status === "Granted"));
  assert.deepEqual(
    cases
      .map((item) => item.caseNumber)
      .filter((docket) => /^25-(238|566)$/.test(docket))
      .sort(),
    ["25-238", "25-566"],
  );
  assert.equal(
    cases.some((item) => item.caseNumber === "25-459"),
    false,
  );
});

void test("a ruling replaces the pending record under the same identity", async () => {
  const pending = await collectScotusCases(
    100,
    december,
    court({ dockets: { "25-170": docket170 } }),
  );
  const slip = `<table><tr><th>R-</th><th>Date</th><th>Docket</th><th>Name</th></tr>
<tr><td>9</td><td>12/18/26</td><td>25-170</td><td><a href="/opinions/26pdf/25-170_abcd.pdf">Suncor Energy v. Boulder County</a></td></tr></table>`;
  const decided = await collectScotusCases(
    100,
    december,
    court({ dockets: { "25-170": docket170 }, slip: { "26": slip } }),
  );
  const before = pending.find((item) => item.caseNumber === "25-170");
  const after = decided.filter((item) => item.caseNumber === "25-170");
  assert.equal(after.length, 1, "the ruling is the only record for the docket");
  assert.equal(after[0]?.status, "Published merits opinion");
  assert.equal(after[0]?.court, before?.court);
  assert.equal(courtProceeding(after[0]!), "merits_opinion");
});

void test("a docket that already shows a judgment is left to the opinion path", async () => {
  const lagging = `${emptyList} 25-332 CFX TRUMP V. SLAUGHTER Court: USCA-DC Granted: 9/22/25 Argument Date: 12/8/25`;
  const cases = await collectScotusCases(
    10,
    december,
    court({
      lists: { "26": lagging },
      dockets: { "25-332": docket332 },
    }),
  );
  assert.deepEqual(cases, []);
});

void test("limits and failures: the window is respected, and one bad case never hides the rest", async () => {
  const site = court();
  const limited = await collectScotusCases(2, december, site);
  assert.equal(limited.length, 2);
  assert.equal(
    site.requests.filter((url) => url.includes("/RSS/Cases/JSON/")).length,
    2,
    "only the selected cases cost a docket request",
  );
  // The next term's list does not exist yet in the fall; that is not an error.
  assert.ok(site.requests.some((url) => url.includes("/orders/27granted")));

  const delivered: string[] = [];
  const failed: string[] = [];
  const first = limited[0]!.caseNumber;
  const broken = court({
    questions: Object.fromEntries([
      [`${first.slice(0, 2)}-${first.slice(3).padStart(5, "0")}qp`, 404],
    ]),
  });
  await assert.rejects(
    collectScotusCases(2, december, {
      ...broken,
      onCase: async (data) => {
        delivered.push(data.caseNumber);
      },
      onError: async (item) => {
        failed.push(`${item.kind}/${item.caseNumber}`);
      },
    }),
    /SCOTUS cases failed/,
  );
  assert.deepEqual(failed, [`pending/${first}`]);
  assert.equal(delivered.length, 1);
  assert.ok(!delivered.includes(first));

  // A queued case outside the window is still read.
  const outside = (await collectScotusCases(100, december, court())).at(
    -1,
  )!.caseNumber;
  const retried = await collectScotusCases(1, december, {
    ...court(),
    retries: [{ kind: "pending", caseNumber: outside }],
  });
  assert.ok(retried.some((item) => item.caseNumber === outside));
});

void test("a broken granted list fails the run after rulings are stored", async () => {
  const slip = `<table><tr><th>R-</th><th>Date</th><th>Docket</th><th>Name</th></tr>
<tr><td>9</td><td>12/18/26</td><td>26A400</td><td><a href="/opinions/26pdf/26a400_abcd.pdf">Example v. Example</a></td></tr></table>`;
  const delivered: string[] = [];
  const site = court({ slip: { "26": slip }, lists: { "26": 503 } });
  await assert.rejects(
    collectScotusCases(5, december, {
      ...site,
      fetch: async (url) =>
        url.endsWith("26a400_abcd.pdf")
          ? new Response("The application is denied.")
          : site.fetch(url),
      onCase: async (data) => {
        delivered.push(data.caseNumber);
      },
    }),
    /SCOTUS cases failed/,
  );
  assert.deepEqual(delivered, ["26A400"]);
});

const ruling = `<table><tr><th>R-</th><th>Date</th><th>Docket</th><th>Name</th></tr>
<tr><td>9</td><td>12/18/26</td><td>26A400</td><td><a href="/opinions/26pdf/26a400_abcd.pdf">Example v. Example</a></td></tr></table>`;
// What /opinions/slipopinion/27 serves before that term exists: a redirect to US Reports.
const usReports = "<html><body><h1>United States Reports</h1></body></html>";

type Scheduler = NonNullable<Parameters<typeof runScotus>[1]>;

/** runScotus against an in-memory retry queue and store. */
function scheduler(
  collect: Scheduler["collect"],
  write: Scheduler["write"],
  stored: string[] = [],
) {
  const queue = new Map<string, string>();
  const dependencies: Scheduler = {
    collect,
    write,
    due: async () =>
      [...queue.keys()].map((itemKey) => ({ itemKey, attempts: 1 })),
    record: async (_key, itemKey, reason) => {
      queue.set(itemKey, reason);
    },
    clear: async (_key, itemKey) => {
      queue.delete(itemKey);
    },
    storedPending: async () => stored,
  };
  return { queue, dependencies };
}

void test("a next-term grant waiting for budget never blocks the next day's rulings", async () => {
  const next = `${emptyList} 26-500 CFX NEXT V. TERM Court: USCA-1 Granted: 1/12/27`;
  const february = new Date("2027-02-16");
  const site = court({
    lists: { "27": next },
    slip: { "26": ruling },
    index: { "27": usReports },
  });
  const written: string[] = [];
  const { queue, dependencies } = scheduler(
    (limit, _now, hooks) =>
      collectScotusCases(limit, february, { ...site, ...hooks }),
    async (input) => {
      if (input.type !== "court_case") throw new Error("Unexpected type");
      if (input.data.status !== "Published order opinion")
        return { status: "deferred", reason: "run budget reached" };
      written.push(input.data.caseNumber);
      return { status: "written", id: input.data.caseNumber, created: true };
    },
  );
  await runScotus(20, dependencies);
  assert.deepEqual([...queue.keys()], []);
  await runScotus(20, dependencies);
  assert.deepEqual(written, ["26A400", "26A400"]);
});

void test("an unreadable index for one term never hides rulings from another", async () => {
  const delivered: string[] = [];
  await assert.rejects(
    collectScotusCases(5, december, {
      ...court({ slip: { "26": ruling }, index: { "27": usReports } }),
      retries: [{ kind: "opinion", year: 2027, caseNumber: "26-500" }],
      onCase: async (data) => {
        delivered.push(data.caseNumber);
      },
    }),
    /SCOTUS cases failed/,
  );
  assert.deepEqual(
    delivered,
    ["26A400"],
    "pending cases wait for a run whose ruling indexes all loaded",
  );
});

void test("consolidated and starred entries each keep their own details", () => {
  const byDocket = new Map(
    parseGrantedList(list26, 2026).map((entry) => [entry.docket, entry]),
  );
  const expected = {
    "26-12": [
      "ASSOCIATION FOR EDUCATION FAIRNESS V. MONTGOMERY COUNTY BD. OF ED.",
      "USCA-4",
      "2026-10-19",
    ],
    "26-96": [
      "DEPARTMENT OF INTERIOR V. SHOSHONE-BANNOCK TRIBES",
      "USCA-9",
      "2026-12-16",
    ],
    "26-109": [
      "J.R. SIMPLOT COMPANY, LLC V. SHOSHONE-BANNOCK TRIBES",
      "USCA-9",
      "2026-12-16",
    ],
    "26-142": ["UNITED STATES V. CARROLL", "USCA-2", "2026-12-16"],
    "26-199": [
      "HORSERACING INTEGRITY AND SAFETY AUTHORITY, INC. V. NATIONAL HORSEMEN’S BENEVOLENT AND PROTECTIVE ASSN.",
      "USCA-5",
      "2026-12-11",
    ],
    "26-201": [
      "FTC V. NATIONAL HORSEMEN’S BENEVOLENT AND PROTECTIVE ASSN.",
      "USCA-5",
      "2026-12-11",
    ],
  };
  for (const [docket, [caption, lowerCourt, granted]] of Object.entries(
    expected,
  )) {
    const entry = byDocket.get(docket);
    assert.ok(entry, docket);
    assert.equal(entry.caption, caption, docket);
    assert.equal(entry.lowerCourt, lowerCourt, docket);
    assert.equal(entry.grantedDate.toISOString().slice(0, 10), granted, docket);
    assert.equal(entry.argumentDate, undefined, docket);
    assert.equal(entry.closed, false, docket);
  }
  assert.equal(
    byDocket.get("26-426")?.argumentDate?.toISOString().slice(0, 10),
    "2026-12-09",
  );

  const lastTerm = new Map(
    parseGrantedList(list25, 2025).map((entry) => [entry.docket, entry]),
  );
  assert.equal(lastTerm.get("25-250")?.lowerCourt, "USCA-Fed.");
  assert.equal(lastTerm.get("25-250")?.closed, true);
  assert.equal(lastTerm.get("24-1287")?.lowerCourt, "USCA-DC");

  // Appeals print "Noted:" where certiorari cases print "Granted:".
  for (const docket of ["24-109", "24-110"]) {
    const callais = lastTerm.get(docket);
    assert.match(callais?.caption ?? "", /^(LOUISIANA|ROBINSON) V\. CALLAIS$/);
    assert.equal(callais?.lowerCourt, "USDC-W. Dist., LA", docket);
    assert.equal(
      callais?.grantedDate.toISOString().slice(0, 10),
      "2024-11-04",
      docket,
    );
    // Restored to the calendar: the reargument replaces the first argument.
    assert.equal(
      callais?.argumentDate?.toISOString().slice(0, 10),
      "2025-10-15",
      docket,
    );
    assert.equal(callais?.closed, true, docket);
  }
  const career = lastTerm.get("24-413");
  assert.equal(
    career?.caption,
    "DEPT. OF EDUCATION V. CAREER COLLEGES AND SCHOOLS OF TX",
  );
  assert.equal(career?.grantedDate.toISOString().slice(0, 10), "2025-01-10");

  const legend = `${emptyList} 24-1** CFX ALPHA V. BETA Court: USCA-1 Granted: 1/6/25 Argument Date: 3/3/25 Decided: 5/5/25 Result: AFFIRMED 24-2 CFX GAMMA V. DELTA Court: USCA-2 Granted: 2/3/25`;
  const [partly, open] = parseGrantedList(legend, 2024);
  assert.equal(partly?.docket, "24-1");
  assert.equal(partly.closed, true);
  assert.equal(open?.docket, "24-2");
  assert.equal(open.caption, "GAMMA V. DELTA");
  assert.equal(open.closed, false);
  assert.equal(open.argumentDate, undefined);
});

void test("stored grants are re-read every run, so argued cases are reached and kept current", async () => {
  const undecided = parseGrantedList(list26, 2026)
    .filter((entry) => !entry.closed)
    .map((entry) => entry.docket);
  const argued = {
    CaseNumber: "26-426 ",
    ProceedingsandOrder: [
      { Date: "Sep 29 2026", Text: "Petition GRANTED.", Links: [] },
      {
        Date: "Dec 09 2026",
        Text: "Argued. For petitioners: someone.",
        Links: [],
      },
    ],
  };
  const stored: string[] = [];
  const reads: number[] = [];
  let dvd: string | undefined;
  for (let run = 0; run < 3; run++) {
    const site = court({ dockets: { "26-426": argued } });
    const cases = await collectScotusCases(20, december, {
      ...site,
      storedPending: [...stored],
    });
    reads.push(
      site.requests.filter((url) => url.includes("/RSS/Cases/JSON/")).length,
    );
    dvd ??=
      cases.find((item) => item.caseNumber === "26-426")?.status ?? undefined;
    for (const item of cases)
      if (!stored.includes(item.caseNumber)) stored.push(item.caseNumber);
  }
  assert.equal(dvd, "Argued");
  assert.deepEqual(stored.sort(), [...undecided].sort());
  assert.deepEqual(reads, [20, 40, undecided.length]);
});

void test("a stored grant decided without its own opinion leaves pending review", async () => {
  const stored = ["25-250", "25-886"];
  const delivered: string[] = [];
  const cases = await collectScotusCases(1, december, {
    ...court({
      lists: {
        "26": `${emptyList} 25-886 CFH GENALO V. BLACK Court: USCA-2 Granted: 6/15/26 Argument Date: 10/13/26 Order: 9/11/26 Result: CASE DISMISSED – Rule 46`,
      },
      dockets: { "25-250": docket250, "25-886": docket886 },
    }),
    storedPending: stored,
    onCase: async (data) => {
      delivered.push(data.caseNumber);
    },
  });
  assert.deepEqual(delivered.sort(), stored);
  for (const item of cases) {
    assert.equal(item.status, "Decided; see docket");
    assert.equal(courtProceeding(item), "unknown");
  }
  const member = cases.find((item) => item.caseNumber === "25-250");
  assert.equal(member?.filedDate?.toISOString().slice(0, 10), "2026-02-20");
  assert.match(member?.fullText ?? "", /Adjudged to be AFFIRMED/);
  assert.equal(
    cases
      .find((item) => item.caseNumber === "25-886")
      ?.filedDate?.toISOString()
      .slice(0, 10),
    "2026-09-11",
  );
});

void test("a queued grant that is decided, dropped, or ruled on leaves the queue", async () => {
  const lagging = `${emptyList} 25-332 CFX TRUMP V. SLAUGHTER Court: USCA-DC Granted: 9/22/25 Argument Date: 12/8/25`;
  const slip = `<table><tr><th>R-</th><th>Date</th><th>Docket</th><th>Name</th></tr>
<tr><td>9</td><td>12/18/26</td><td>25-170</td><td><a href="/opinions/26pdf/25-170_abcd.pdf">Suncor Energy v. Boulder County</a></td></tr></table>`;
  const site = court({
    lists: { "26": lagging },
    dockets: { "25-332": docket332 },
    slip: { "26": slip },
  });
  const { queue, dependencies } = scheduler(
    (limit, _now, hooks) =>
      collectScotusCases(limit, december, { ...site, ...hooks }),
    async (input) => ({
      status: "written",
      id: input.type === "court_case" ? input.data.caseNumber : "",
      created: false,
    }),
  );
  for (const key of ["pending/25-332", "pending/99-1", "pending/25-170"])
    queue.set(key, "run budget reached");
  await runScotus(20, dependencies);
  assert.deepEqual([...queue.keys()], []);
});

void test("a stored grant whose ruling falls outside the recent window still gets it", async () => {
  const rows = Array.from({ length: 3 }, (_, index) => {
    const docket = index === 2 ? "25-170" : `26A40${index}`;
    return `<tr><td>9</td><td>12/${18 - index}/26</td><td>${docket}</td><td><a href="/opinions/26pdf/${docket.toLowerCase()}_abcd.pdf">Case ${index}</a></td></tr>`;
  });
  const slip = `<table><tr><th>R-</th><th>Date</th><th>Docket</th><th>Name</th></tr>${rows.join("")}</table>`;
  const cases = await collectScotusCases(2, december, {
    ...court({ slip: { "26": slip }, lists: { "26": emptyList } }),
    storedPending: ["25-170"],
  });
  assert.deepEqual(
    cases.map((item) => [item.caseNumber, item.status]),
    [
      ["26A400", "Published order opinion"],
      ["26A401", "Published order opinion"],
      ["25-170", "Published merits opinion"],
    ],
  );
});

const dismissed = `${emptyList} 25-886 CFH GENALO V. BLACK Court: USCA-2 Granted: 6/15/26 Argument Date: 10/13/26 Order: 9/11/26 Result: CASE DISMISSED – Rule 46`;

void test("a queued decided case is delivered until its brief is written", async () => {
  const delivered: string[] = [];
  const settled: string[] = [];
  await collectScotusCases(5, december, {
    ...court({ lists: { "26": dismissed }, dockets: { "25-886": docket886 } }),
    retries: [{ kind: "pending", caseNumber: "25-886" }],
    onCase: async (data) => {
      delivered.push(`${data.caseNumber} ${data.status}`);
    },
    onSettled: async (item) => {
      settled.push(item.caseNumber);
    },
  });
  assert.deepEqual(delivered, ["25-886 Decided; see docket"]);
  assert.deepEqual(settled, []);
});

void test("budget waits queue only the decided cases no list would bring back", async () => {
  const site = court({
    lists: {
      "26": `${dismissed} 26-500 CFX NEXT V. TERM Court: USCA-1 Granted: 12/1/26`,
    },
    dockets: { "25-886": docket886 },
  });
  const attempts: string[] = [];
  let budget = 0;
  const stored = ["25-886"];
  const { queue, dependencies } = scheduler(
    (limit, _now, hooks) =>
      collectScotusCases(limit, december, { ...site, ...hooks }),
    async (input) => {
      if (input.type !== "court_case") throw new Error("Unexpected type");
      attempts.push(input.data.caseNumber);
      if (budget-- <= 0)
        return { status: "deferred", reason: "run budget reached" };
      return { status: "written", id: input.data.caseNumber, created: false };
    },
    stored,
  );
  await runScotus(20, dependencies);
  assert.deepEqual(attempts.sort(), ["25-886", "26-500"]);
  assert.deepEqual([...queue.keys()], ["pending/25-886"]);

  // The row now reads "Decided; see docket", so it is no longer stored as pending.
  stored.length = 0;
  attempts.length = 0;
  budget = 2;
  await runScotus(20, dependencies);
  assert.deepEqual(attempts.sort(), ["25-886", "26-500"]);
  assert.deepEqual([...queue.keys()], []);
});
