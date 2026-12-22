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

const base = "https://www.supremecourt.gov";
const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/scotus/${name}`, import.meta.url), "utf8");
const list26 = fixture("granted-list-26.txt");
const list25 = fixture("granted-list-25.txt");
const docket170 = JSON.parse(fixture("docket-25-170.json")) as unknown;
const docket332 = JSON.parse(fixture("docket-25-332.json")) as unknown;
const emptyIndex = `<table><tr><th>Date</th><th>Docket</th><th>Name</th></tr></table>`;
const emptyList = "SUPREME COURT OF THE UNITED STATES GRANTED & NOTED LIST";

interface Site {
  /** Docket JSON by docket number; any other docket gets a plain grant. */
  dockets?: Record<string, unknown>;
  questions?: Record<string, string | number>;
  lists?: Record<string, string | number>;
  /** HTML for a slip-opinion index row, by two-digit term. */
  slip?: Record<string, string>;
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
        index[1] === "slipopinion"
          ? (site.slip?.[index[2]!] ?? emptyIndex)
          : emptyIndex,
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
  assert.equal(byDocket.has("25-459"), false);
  assert.ok(cases.every((entry) => entry.year === 2026));

  // Last term's list is nearly all decided.
  assert.equal(
    parseGrantedList(list25, 2025).some((entry) => entry.docket === "24-38"),
    false,
  );
  assert.throws(
    () => parseGrantedList("Access denied", 2026),
    /Unrecognized Supreme Court granted list/,
  );
});

void test("the docket reports posture, drops decided cases, and keeps only milestones", () => {
  const argued = parseDocket(docket170, "25-170");
  assert.equal(argued.decided, false);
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
  assert.equal(decided.decided, true);
  assert.equal(decided.status, "Argued");
  assert.throws(() => parseDocket(docket170, "25-332"), /is not 25-332/);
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
});

void test("soonest argument first, then fresh grants, then argued cases awaiting a ruling", () => {
  const entry = (docket: string, granted: string, argument?: string) => ({
    docket,
    caption: docket,
    grantedDate: new Date(granted),
    argumentDate: argument ? new Date(argument) : undefined,
    year: 2026,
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
  assert.equal(courtProceeding(suncor), "pending_review");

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
      onCase: async (data, year) => {
        delivered.push(`${year}/${data.caseNumber}`);
      },
      onError: async (item, year) => {
        failed.push(`${year}/${item.caseNumber}`);
      },
    }),
    /SCOTUS cases failed/,
  );
  assert.deepEqual(failed, [`2026/${first}`]);
  assert.equal(delivered.length, 1);
  assert.ok(!delivered.includes(`2026/${first}`));

  // A queued case outside the window is still read.
  const outside = (await collectScotusCases(100, december, court())).at(
    -1,
  )!.caseNumber;
  const retried = await collectScotusCases(1, december, {
    ...court(),
    retries: [{ year: 2026, caseNumber: outside }],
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
