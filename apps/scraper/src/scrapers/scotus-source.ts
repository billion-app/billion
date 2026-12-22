import * as cheerio from "cheerio";
import { extractText } from "unpdf";
import { z } from "zod/v4";

import type { CourtCaseData } from "../utils/types.js";
import {
  SCOTUS_COURT,
  SCOTUS_DOCKET_DECIDED_STATUS,
} from "../utils/court-identity.js";
import { fetchWithRetry } from "../utils/fetch.js";

const BASE = "https://www.supremecourt.gov";

export interface PublishedOpinion {
  caseNumber: string;
  title: string;
  filedDate: Date;
  description?: string;
  pdfUrls: string[];
  status: string;
}

/** One undecided line of the Court's granted and noted list. */
export interface GrantedCase {
  /** Docket number as the opinion index writes it, without consolidation marks. */
  docket: string;
  caption: string;
  /** Short lower-court code from the list, such as "USCA-2". */
  lowerCourt?: string;
  grantedDate: Date;
  argumentDate?: Date;
  /** October term of the list, the same year the opinion index uses. */
  year: number;
  /** The list marks it decided, dismissed, or otherwise disposed of. */
  closed: boolean;
}

export interface DocketEntry {
  date: Date;
  text: string;
  links: { description: string; url: string }[];
}

/** A granted case with what the brief needs from the Court's own pages. */
export interface PendingScotusCase extends GrantedCase {
  title: string;
  docketUrl: string;
  /** Full lower-court name and case numbers, from the docket. */
  lowerCourtName?: string;
  qpUrl: string;
  qpText: string;
  /** Posture from the docket: whether argument has happened. */
  status: "Granted" | "Argued";
  /** First judgment or dismissal on the docket, when there is one. */
  decidedOn?: Date;
  /** Newest first, limited to milestones rather than every amicus filing. */
  proceedings: DocketEntry[];
}

/** October terms continue through the summer, including emergency orders. */
export function termYear(now: Date): number {
  const year = now.getUTCFullYear();
  const october = new Date(Date.UTC(year, 9, 1));
  const firstMonday = new Date(
    Date.UTC(year, 9, 1 + ((8 - october.getUTCDay()) % 7)),
  );
  return now < firstMonday ? year - 1 : year;
}

export function parseOpinionIndex(
  html: string,
  indexUrl: string,
): PublishedOpinion[] {
  const $ = cheerio.load(html);
  const opinions: PublishedOpinion[] = [];
  $("table").each((_, table) => {
    const headers = $(table)
      .find("th")
      .map((_, cell) => $(cell).text().trim())
      .get();
    const dateColumn = headers.indexOf("Date");
    const docketColumn = headers.indexOf("Docket");
    const nameColumn = headers.indexOf("Name");
    if (dateColumn < 0 || docketColumn < 0 || nameColumn < 0) return;
    $(table)
      .find("tr")
      .each((_, row) => {
        const cells = $(row).children("td");
        const match = /^(\d{1,2})\/(\d{1,2})\/(\d{2})$/.exec(
          cells.eq(dateColumn).text().trim(),
        );
        if (!match) return;
        const month = Number(match[1]) - 1;
        const day = Number(match[2]);
        const year = 2000 + Number(match[3]);
        const filedDate = new Date(Date.UTC(year, month, day));
        if (
          filedDate.getUTCFullYear() !== year ||
          filedDate.getUTCMonth() !== month ||
          filedDate.getUTCDate() !== day
        )
          return;
        const links = cells
          .eq(nameColumn)
          .find("a[href]")
          .filter((_, link) => {
            const url = new URL($(link).attr("href")!, indexUrl);
            return (
              url.origin === BASE &&
              /^\/opinions\/\d{2}pdf\/[^/]+\.pdf$/i.test(url.pathname)
            );
          });
        const title = links.first().text().trim();
        const caseNumber = cells.eq(docketColumn).text().trim();
        if (!title || !caseNumber || !links.length) return;
        // Revision links follow the original link. Only read the current text.
        const url = new URL(links.last().attr("href")!, indexUrl).href;
        opinions.push({
          title,
          caseNumber,
          filedDate,
          description: links.first().attr("title")?.trim() || undefined,
          pdfUrls: [url],
          status:
            /^\d{2}A\d+$/i.test(caseNumber) ||
            indexUrl.includes("relatingtoorders")
              ? "Published order opinion"
              : "Published merits opinion",
        });
      });
  });
  return opinions;
}

function utcDate(year: number, month: number, day: number): Date | undefined {
  const date = new Date(Date.UTC(year, month, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month &&
    date.getUTCDate() === day
    ? date
    : undefined;
}

function parseListDate(value: string | undefined): Date | undefined {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{2})$/.exec(value ?? "");
  return match
    ? utcDate(2000 + Number(match[3]), Number(match[1]) - 1, Number(match[2]))
    : undefined;
}

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

/** Docket dates look like "Sep 04 2025". */
function parseDocketDate(value: string): Date | undefined {
  const match = /^([A-Za-z]{3})[a-z]* (\d{1,2}),? (\d{4})$/.exec(value.trim());
  const month = MONTHS.indexOf(match?.[1]?.toLowerCase() ?? "");
  return match && month >= 0
    ? utcDate(Number(match[3]), month, Number(match[2]))
    : undefined;
}

/**
 * A docket, an optional consolidation mark, the legend's opinion marks, and
 * the three-letter case code. Consolidated dockets print as `25-238)1`,
 * `25-250 )2`, or `26-96 )` when every member shares one lower court. `*` and
 * `**` mark unanimous decisions and `#` a unanimous judgment.
 */
const LIST_ENTRY =
  /\b(\d{2}-\d{1,5})\s*(?:\)\s*(\d)?)?(\*{0,2})#?\s+[ACQ][SFTMO][XYH]\s+/g;
const CLOSED =
  /\b(Decided|Result|JUDGMENT|PER CURIAM OPINION|DISMISSAL): |CASE DISMISSED/;

/**
 * Reads the granted and noted list, which text extraction flattens onto one
 * line. A consolidated case prints each docket and caption, then one shared
 * block of details, with `)1` and `)2` tying each docket to its lower court.
 */
export function parseGrantedList(text: string, year: number): GrantedCase[] {
  if (!/GRANTED\s*&\s*NOTED LIST/i.test(text))
    throw new Error(`Unrecognized Supreme Court granted list for ${year}`);
  const flat = text.replace(/\s+/g, " ");
  const starts = [...flat.matchAll(LIST_ENTRY)];
  const cases: GrantedCase[] = [];
  let group: {
    docket: string;
    caption: string;
    member?: string;
    starred: boolean;
  }[] = [];
  starts.forEach((start, index) => {
    const body = flat.slice(
      start.index + start[0].length,
      starts[index + 1]?.index,
    );
    // Appeals print "Noted:" and postponed jurisdiction "Postponed:".
    const details =
      /\bCourt: (.*?) (?:Granted|Noted|Postponed): (\d{1,2}\/\d{1,2}\/\d{2})/.exec(
        body,
      );
    const caption = body
      .slice(0, details?.index ?? body.length)
      .replace(/ OCTOBER TERM \d{4} CASES FOR ARGUMENT.*$/, "")
      .trim();
    group.push({
      docket: start[1]!,
      caption,
      member: start[2],
      starred: start[3] !== "",
    });
    if (!details) return;
    const grantedDate = parseListDate(details[2]);
    const own = body.slice(details.index);
    const closed = CLOSED.test(own);
    // A rescheduled date or a reargument follows the original and replaces it.
    const argument = [
      ...own.matchAll(/\b(?:Rea|A)rgument Date: (\d{1,2}\/\d{1,2}\/\d{2})/g),
    ].at(-1);
    for (const entry of group) {
      if (!grantedDate) continue;
      const lower = entry.member
        ? new RegExp(`${entry.member}([A-Z][^;]*)`).exec(details[1]!)?.[1]
        : details[1];
      cases.push({
        docket: entry.docket,
        caption: entry.caption,
        lowerCourt: lower?.trim() || undefined,
        grantedDate,
        argumentDate: parseListDate(argument?.[1]),
        year,
        closed: closed || entry.starred,
      });
    }
    group = [];
  });
  return cases;
}

const SMALL_WORDS = new Set([
  "of",
  "the",
  "and",
  "for",
  "in",
  "on",
  "at",
  "to",
  "by",
]);
const KEPT_UPPER = new Set([
  "LLC",
  "LLP",
  "LP",
  "PLLC",
  "II",
  "III",
  "IV",
  "USA",
  "NAACP",
  "ACLU",
  "AFL-CIO",
  "NCAA",
  "WBI",
  "BNSF",
  "AT&T",
  "NYC",
  "NYPD",
  "NYU",
  "NYS",
  "NYSE",
]);

/** "SUNCOR ENERGY (U.S.A.) INC. V. BOULDER" becomes "Suncor Energy (U.S.A.) Inc. v. Boulder". */
export function captionTitle(caption: string): string {
  return caption
    .split(" ")
    .map((word, index) => {
      if (word === "V.") return "v.";
      const bare = word.replace(/[(),]/g, "");
      const lower = word.toLowerCase();
      if (index > 0 && SMALL_WORDS.has(lower)) return lower;
      if (
        KEPT_UPPER.has(bare) ||
        /^([A-Z]\.){2,}$/.test(bare) ||
        // A word with no vowel is an initialism: FTC, NY, FCC, NLRB. A Y
        // before another letter is a vowel, as in Lynch or Byrd.
        /^(?:[B-DF-HJ-NP-TV-XZ&]|Y$){2,}$/.test(bare)
      )
        return word;
      return lower
        .replace(
          /(^|[(\-/])([a-z])/g,
          (_, edge: string, letter: string) => edge + letter.toUpperCase(),
        )
        .replace(
          /^(\(?)(Mc)([a-z])/,
          (_, open: string, mc: string, letter: string) =>
            open + mc + letter.toUpperCase(),
        );
    })
    .join(" ");
}

function docketPageUrl(docket: string): string {
  return `${BASE}/docket/docketfiles/html/public/${docket}.html`;
}

function docketJsonUrl(docket: string): string {
  return `${BASE}/RSS/Cases/JSON/${docket}.json`;
}

function grantedListUrl(year: number): string {
  return `${BASE}/orders/${String(year).slice(-2)}grantednotedlist.pdf`;
}

function questionsUrl(docket: string): string {
  const [term = "", number = ""] = docket.split("-");
  return `${BASE}/qp/${term}-${number.padStart(5, "0")}qp.pdf`;
}

const DocketSchema = z.object({
  CaseNumber: z.string(),
  LowerCourt: z.string().nullish(),
  LowerCourtCaseNumbers: z.string().nullish(),
  QPLink: z.string().nullish(),
  ProceedingsandOrder: z.array(
    z.object({
      Date: z.string(),
      Text: z.string(),
      Links: z
        .array(
          z.object({
            Description: z.string().nullish(),
            DocumentUrl: z.string().nullish(),
          }),
        )
        .nullish(),
    }),
  ),
});

const DECIDED =
  /^(Judgment\b|Adjudged\b|Dismissed\b|Case Dismissed\b)|dismissed as improvidently granted/i;
/** "Case dismissed under Rule 46.2 only as to petitioner X" drops one party. */
const ONE_PARTY = /\bonly as to\b/i;
/** Entries that end the whole case on their own: an issued judgment or a dismissal. */
const FINAL =
  /^(Judgment (and Mandate )?Issued\b|Case Dismissed\b)|dismissed as improvidently granted/i;
/**
 * Filings that change what the case is about. Amicus briefs, extensions and
 * conference notices are left out: each one would change the stored text and
 * pay for a new brief without telling a reader anything.
 */
const MILESTONE =
  /^((Petition|Application)\b.*\bGRANTED\b|SET FOR ARGUMENT|Reargued?\b|Argued\b|Brief of (?!amic)|Reply of |.*\brescheduled\b)/i;
const NOT_ACCEPTED = /not accepted for filing/i;
const ARGUED = /^Reargued?\b|^Argued\b/i;
const MAX_PROCEEDINGS = 25;

function plainText(html: string): string {
  return cheerio.load(`<p>${html}</p>`)("p").text().replace(/\s+/g, " ").trim();
}

interface ParsedDocket {
  decidedOn?: Date;
  /** The docket shows a final entry, so its outcome holds even while the list lags. */
  final: boolean;
  status: PendingScotusCase["status"];
  lowerCourtName?: string;
  qpUrl: string;
  proceedings: DocketEntry[];
}

export function parseDocket(json: unknown, docket: string): ParsedDocket {
  const parsed = DocketSchema.parse(json);
  // A capital case reads "25-1003 *** CAPITAL CASE ***".
  const number = parsed.CaseNumber.trim().split(/\s/)[0];
  if (number !== docket)
    throw new Error(`Supreme Court docket ${number} is not ${docket}`);
  const entries = parsed.ProceedingsandOrder.flatMap((entry) => {
    const date = parseDocketDate(entry.Date);
    return date
      ? [{ date, text: plainText(entry.Text), links: entry.Links ?? [] }]
      : [];
  });
  const proceedings = entries
    .filter(
      ({ text }) =>
        (MILESTONE.test(text) || DECIDED.test(text)) &&
        !NOT_ACCEPTED.test(text),
    )
    .reverse()
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, MAX_PROCEEDINGS)
    .map(({ date, text, links }) => ({
      date,
      text,
      // The first file is the filing itself; the rest are proofs and certificates.
      links: links
        .flatMap((link) => {
          try {
            const url = new URL(link.DocumentUrl ?? "");
            return url.origin === BASE && link.Description
              ? [{ description: link.Description, url: url.href }]
              : [];
          } catch {
            return [];
          }
        })
        .slice(0, 1),
    }));
  const outcomes = entries.filter(
    ({ text }) => DECIDED.test(text) && !ONE_PARTY.test(text),
  );
  const qpLink = parsed.QPLink?.replace(/^(\.\.\/)+/, "");
  const qp = qpLink ? new URL(qpLink, `${BASE}/`) : undefined;
  return {
    decidedOn: outcomes[0]?.date,
    final: outcomes.some(({ text }) => FINAL.test(text)),
    status: entries.some(({ text }) => ARGUED.test(text))
      ? "Argued"
      : "Granted",
    lowerCourtName: parsed.LowerCourt
      ? [parsed.LowerCourt, parsed.LowerCourtCaseNumbers]
          .filter(Boolean)
          .join(" ")
      : undefined,
    qpUrl:
      qp && qp.origin === BASE && /^\/qp\/[^/]+\.pdf$/i.test(qp.pathname)
        ? qp.href
        : questionsUrl(docket),
    proceedings,
  };
}

/** Extraction puts the sheet on one line; break before each labelled part. */
function formatQuestionsPresented(text: string): string {
  return text
    .replace(
      / (DECISION BELOW:|CERT\. GRANTED|QUESTIONS? PRESENTED:|LOWER COURT CASE NUMBERS?:)/g,
      "\n\n$1",
    )
    .trim();
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The text the brief reads: the Court's question sheet, then a short dated docket. */
function pendingFullText(pending: PendingScotusCase): string {
  const lowerCourt = pending.lowerCourtName ?? pending.lowerCourt;
  const facts = [
    `Case: ${pending.title} (No. ${pending.docket})`,
    lowerCourt ? `Lower court: ${lowerCourt}` : undefined,
    `Granted: ${isoDay(pending.grantedDate)}`,
    pending.argumentDate
      ? `Argument date on the Court's list: ${isoDay(pending.argumentDate)}`
      : "No argument date on the Court's list yet.",
    pending.decidedOn
      ? `Decided or dismissed on the docket: ${isoDay(pending.decidedOn)}. The Court published no opinion under this docket number; the docket entries below record the outcome.`
      : undefined,
  ].filter((line): line is string => Boolean(line));
  const docket = pending.proceedings.map(({ date, text, links }) => {
    const shown = text.length > 300 ? `${text.slice(0, 297)}...` : text;
    const files = links.map((link) => `${link.description}: ${link.url}`);
    return `- ${isoDay(date)}: ${shown}${files.length ? ` (${files.join("; ")})` : ""}`;
  });
  return [
    `Source: ${pending.qpUrl}`,
    formatQuestionsPresented(pending.qpText),
    `Source: ${pending.docketUrl}`,
    facts.join("\n"),
    ["Docket (newest first)", ...docket].join("\n"),
  ].join("\n\n");
}

function pendingCaseData(pending: PendingScotusCase): CourtCaseData {
  return {
    // The identity the opinion path writes, so a ruling updates this row.
    caseNumber: pending.docket,
    court: SCOTUS_COURT,
    title: pending.title,
    filedDate: pending.decidedOn ?? pending.grantedDate,
    status: pending.decidedOn ? SCOTUS_DOCKET_DECIDED_STATUS : pending.status,
    fullText: pendingFullText(pending),
    url: pending.docketUrl,
  };
}

export function orderPending<T extends GrantedCase>(
  cases: T[],
  now: Date,
): T[] {
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const group = (item: GrantedCase) =>
    !item.argumentDate ? 1 : item.argumentDate.getTime() >= today ? 0 : 2;
  const argued = (item: GrantedCase) => item.argumentDate?.getTime() ?? 0;
  return [...cases].sort((a, b) => {
    const byGroup = group(a) - group(b);
    if (byGroup) return byGroup;
    const byTime =
      group(a) === 0
        ? argued(a) - argued(b)
        : group(a) === 1
          ? b.grantedDate.getTime() - a.grantedDate.getTime()
          : argued(b) - argued(a);
    return byTime || a.docket.localeCompare(b.docket, "en", { numeric: true });
  });
}

/**
 * One unit of work, and its place in the retry queue. A ruling is found
 * through its term's opinion index; a pending case through the granted lists,
 * so its retry must never add a term to the index years.
 */
export type ScotusItem =
  | { kind: "opinion"; year: number; caseNumber: string }
  | { kind: "pending"; caseNumber: string };

export interface SourceDependencies {
  fetch?: (url: string) => Promise<Response>;
  readPdf?: (bytes: Uint8Array) => Promise<string>;
  retries?: ScotusItem[];
  /** Dockets stored as Granted or Argued: each is re-read every run until decided. */
  storedPending?: string[];
  onCase?: (data: CourtCaseData, item: ScotusItem) => Promise<void>;
  onError?: (item: ScotusItem, error: unknown) => Promise<void>;
  /** The item is finished with nothing to store, so its retry can go. */
  onSettled?: (item: ScotusItem) => Promise<void>;
}

type FetchSource = NonNullable<SourceDependencies["fetch"]>;
type ReadPdf = NonNullable<SourceDependencies["readPdf"]>;

/**
 * Next term's list appears with its first grant, usually in January or
 * February, and stays up through October alongside the current term's list.
 * A missing next-term list is normal; a missing list for a term in progress
 * is not.
 */
async function readGrantedLists(
  years: number[],
  optionalYear: number,
  fetchSource: FetchSource,
  readPdf: ReadPdf,
): Promise<GrantedCase[]> {
  const cases = new Map<string, GrantedCase>();
  for (const year of [...years].sort((a, b) => b - a)) {
    const url = grantedListUrl(year);
    let response: Response;
    try {
      response = await fetchSource(url);
    } catch (error) {
      if (year === optionalYear && /HTTP 404/.test(String(error))) continue;
      throw error;
    }
    if (year === optionalYear && response.status === 404) continue;
    if (!response.ok)
      throw new Error(
        `Supreme Court granted list returned ${response.status}: ${url}`,
      );
    const text = await readPdf(new Uint8Array(await response.arrayBuffer()));
    for (const granted of parseGrantedList(text, year))
      if (!cases.has(granted.docket)) cases.set(granted.docket, granted);
  }
  return [...cases.values()];
}

/**
 * Returns null for a decided docket unless `keepDecided`: a stored pending row
 * or a queued retry must learn its outcome and get its brief, but a decided
 * case that was never shown has nothing to show.
 */
async function readPendingCase(
  granted: GrantedCase,
  keepDecided: boolean,
  fetchSource: FetchSource,
  readPdf: ReadPdf,
): Promise<PendingScotusCase | null> {
  const docketUrl = docketJsonUrl(granted.docket);
  const response = await fetchSource(docketUrl);
  if (!response.ok)
    throw new Error(
      `Supreme Court docket returned ${response.status}: ${docketUrl}`,
    );
  const docket = parseDocket(await response.json(), granted.docket);
  // An outcome the list does not show yet counts only once the docket is final.
  const decidedOn =
    granted.closed || docket.final ? docket.decidedOn : undefined;
  if (decidedOn && !keepDecided) return null;
  const qp = await fetchSource(docket.qpUrl);
  if (!qp.ok)
    throw new Error(
      `Supreme Court questions presented returned ${qp.status}: ${docket.qpUrl}`,
    );
  const qpText = (await readPdf(new Uint8Array(await qp.arrayBuffer()))).trim();
  if (!qpText) throw new Error(`Empty Supreme Court PDF: ${docket.qpUrl}`);
  return {
    ...granted,
    title: captionTitle(granted.caption),
    docketUrl: docketPageUrl(granted.docket),
    lowerCourtName: docket.lowerCourtName,
    qpUrl: docket.qpUrl,
    qpText,
    status: docket.status,
    decidedOn,
    proceedings: docket.proceedings,
  };
}

/** Read-only discovery seam: returns the exact source input used by upsertContent. */
export async function collectScotusCases(
  maxItems: number,
  now = new Date(),
  dependencies: SourceDependencies = {},
): Promise<CourtCaseData[]> {
  if (!Number.isInteger(maxItems) || maxItems <= 0)
    throw new Error("SCOTUS maxItems must be a positive integer");
  const fetchSource =
    dependencies.fetch ??
    ((url: string) => fetchWithRetry(url, { timeoutMs: 30_000 }));
  const readPdf =
    dependencies.readPdf ??
    (async (bytes: Uint8Array) =>
      (await extractText(bytes, { mergePages: true })).text);
  const retries = dependencies.retries ?? [];
  const storedPending = dependencies.storedPending ?? [];
  const currentTerm = termYear(now);
  const failures: unknown[] = [];
  const opinions: PublishedOpinion[] = [];
  let indexesRead = true;
  // The previous term supplies a recent window while a new October term is
  // still empty. No archive cursor, paid generation, or database writes here.
  for (const year of new Set([
    currentTerm,
    currentTerm - 1,
    ...retries.flatMap((retry) =>
      retry.kind === "opinion" ? [retry.year] : [],
    ),
  ])) {
    try {
      for (const kind of ["slipopinion", "relatingtoorders"]) {
        const url = `${BASE}/opinions/${kind}/${String(year).slice(-2)}`;
        const response = await fetchSource(url);
        if (!response.ok)
          throw new Error(
            `Supreme Court index returned ${response.status}: ${url}`,
          );
        const html = await response.text();
        const $ = cheerio.load(html);
        // Empty term tables are valid; a challenge/error page isn't.
        if (
          !$("th")
            .toArray()
            .some((cell) => $(cell).text().trim() === "Docket")
        )
          throw new Error(`Unrecognized Supreme Court index: ${url}`);
        opinions.push(...parseOpinionIndex(html, url));
      }
    } catch (error) {
      failures.push(error);
      indexesRead = false;
    }
  }
  opinions.sort((a, b) => b.filedDate.getTime() - a.filedDate.getTime());
  const cases = new Map<string, PublishedOpinion>();
  for (const opinion of opinions) {
    const existing = cases.get(opinion.caseNumber);
    if (!existing)
      cases.set(opinion.caseNumber, {
        ...opinion,
        pdfUrls: [...opinion.pdfUrls],
      });
    else if (existing.filedDate.getTime() === opinion.filedDate.getTime()) {
      existing.pdfUrls = [
        ...new Set([...existing.pdfUrls, ...opinion.pdfUrls]),
      ];
    }
  }
  const data: CourtCaseData[] = [];
  const selected = [...cases.values()].slice(0, maxItems);
  // A stored grant's ruling may land outside the recent window on a busy day.
  for (const caseNumber of [
    ...retries.map((retry) => retry.caseNumber),
    ...storedPending,
  ]) {
    const opinion = cases.get(caseNumber);
    if (opinion && !selected.includes(opinion)) selected.push(opinion);
  }
  const deliver = async (
    item: ScotusItem,
    build: () => Promise<CourtCaseData | null>,
  ) => {
    try {
      const built = await build();
      if (!built) return await dependencies.onSettled?.(item);
      await dependencies.onCase?.(built, item);
      data.push(built);
    } catch (error) {
      if (!dependencies.onError) throw error;
      await dependencies.onError(item, error);
      failures.push(error);
    }
  };
  for (const opinion of selected) {
    const year =
      2000 +
      Number(new URL(opinion.pdfUrls[0]!).pathname.split("/")[2]!.slice(0, 2));
    const item: ScotusItem = {
      kind: "opinion",
      year,
      caseNumber: opinion.caseNumber,
    };
    await deliver(item, async () => {
      const texts: string[] = [];
      for (const url of opinion.pdfUrls) {
        const response = await fetchSource(url);
        if (!response.ok)
          throw new Error(
            `Supreme Court PDF returned ${response.status}: ${url}`,
          );
        const text = (
          await readPdf(new Uint8Array(await response.arrayBuffer()))
        ).trim();
        if (!text) throw new Error(`Empty Supreme Court PDF: ${url}`);
        texts.push(
          opinion.pdfUrls.length > 1 ? `Source: ${url}\n\n${text}` : text,
        );
      }
      return {
        caseNumber: opinion.caseNumber,
        title: opinion.title,
        court: SCOTUS_COURT,
        // Browse needs the published decision date, not the lawsuit's filing date.
        filedDate: opinion.filedDate,
        description: opinion.description,
        status: opinion.status,
        fullText: texts.join("\n\n"),
        url: opinion.pdfUrls[0]!,
      };
    });
  }
  // Granted cases follow the rulings, so a ruling keeps the first generation
  // slot. A list failure must not hide rulings already stored above. Without
  // every index, a ruled case could pass for pending and overwrite its ruling.
  if (indexesRead) {
    const revisit = new Set([
      ...storedPending,
      ...retries.flatMap((retry) =>
        retry.kind === "pending" ? [retry.caseNumber] : [],
      ),
    ]);
    let chosen: GrantedCase[] = [];
    try {
      const listed = (
        await readGrantedLists(
          [currentTerm + 1, currentTerm, currentTerm - 1],
          currentTerm + 1,
          fetchSource,
          readPdf,
        )
      ).filter((item) => !cases.has(item.docket));
      // Every stored or queued grant is re-read each run, which is what moves
      // a case from Granted to Argued to decided. On top of those, at most
      // maxItems new grants. Stored rows are bounded by the lists themselves,
      // about 60 cases a term, and leave the set once decided.
      const fresh = orderPending(
        listed.filter((item) => !item.closed && !revisit.has(item.docket)),
        now,
      ).slice(0, maxItems);
      chosen = orderPending(
        [...listed.filter((item) => revisit.has(item.docket)), ...fresh],
        now,
      );
      for (const retry of retries)
        if (
          retry.kind === "pending" &&
          !cases.has(retry.caseNumber) &&
          !listed.some((item) => item.docket === retry.caseNumber)
        )
          await dependencies.onSettled?.(retry);
    } catch (error) {
      failures.push(error);
    }
    for (const item of chosen) {
      await deliver({ kind: "pending", caseNumber: item.docket }, async () => {
        const pending = await readPendingCase(
          item,
          revisit.has(item.docket),
          fetchSource,
          readPdf,
        );
        return pending && pendingCaseData(pending);
      });
    }
  }
  if (failures.length)
    throw new AggregateError(
      failures,
      "SCOTUS cases failed; successful cases were processed and failures queued",
    );
  return data;
}
