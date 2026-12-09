/**
 * California bill text from the Legislature's official bulk data server.
 *
 * leginfo.legislature.ca.gov now answers automated clients with a Cloudflare
 * challenge, so the bill pages Open States links to are unreadable from the
 * scraper. downloads.leginfo.legislature.ca.gov publishes the same texts as
 * zipped database dumps with no such challenge: seven rotating daily dumps of
 * each day's changes, and one archive per two-year session rebuilt about
 * weekly. Each dump holds `BILL_VERSION_TBL.dat`, one row per bill version,
 * and a CAML XML `.lob` file with each version's text.
 *
 * A text changed in the last seven days is in a daily dump; anything older is
 * in its session archive. The archives are read by Range request, so a run
 * downloads the version tables plus one entry per bill, never a whole archive.
 */

import type { CheerioAPI } from "cheerio";
import { load } from "cheerio";

import type { Fetcher, RemoteZip } from "../utils/remote-zip.js";
import { fetchWithRetry } from "../utils/fetch.js";
import { openRemoteZip } from "../utils/remote-zip.js";

const PUBINFO_BASE_URL = "https://downloads.leginfo.legislature.ca.gov";
const DAILY_DUMP_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const VERSION_TABLE = "BILL_VERSION_TBL.dat";

/** leginfo's bill key: session, special-session digit, identifier ("202720280AB1"). */
const LEGINFO_BILL_ID = /^(\d{8})(\d)([A-Z]+)(\d+)$/;

export interface CaliforniaBillText {
  billId: string;
  versionId: string;
  /** The Legislature's name for the version, e.g. "Introduced", "Amended Senate". */
  action: string;
  /** YYYY-MM-DD. */
  date: string;
  text: string;
  /** The reader-facing leginfo page for the bill, kept as the citation. */
  citationUrl: string;
  archiveUrl: string;
}

interface VersionRow {
  versionId: string;
  billId: string;
  /** 99 for the introduced text; each amendment counts down, so lowest is latest. */
  versionNum: number;
  date: string;
  action: string;
  lobFile: string;
}

interface PubinfoArchive {
  zip: RemoteZip;
  versions: ReadonlyMap<string, VersionRow[]>;
}

export function leginfoBillUrl(billId: string): string {
  return `https://leginfo.legislature.ca.gov/faces/billTextClient.xhtml?bill_id=${billId}`;
}

/**
 * The leginfo bill key for an Open States bill: the `bill_id` on its leginfo
 * text link when it has one, else built from an eight-digit regular session
 * and the identifier. Special-session identifiers are not guessed at.
 */
export function californiaBillId(bill: {
  textUrl?: string;
  session: string;
  identifier: string;
}): string | undefined {
  if (bill.textUrl) {
    const url = new URL(bill.textUrl);
    const fromLink = url.searchParams.get("bill_id");
    if (
      url.hostname === "leginfo.legislature.ca.gov" &&
      fromLink &&
      LEGINFO_BILL_ID.test(fromLink)
    ) {
      return fromLink;
    }
  }
  const candidate = `${bill.session.trim()}0${bill.identifier.replace(/\s+/g, "").toUpperCase()}`;
  return LEGINFO_BILL_ID.test(candidate) ? candidate : undefined;
}

/**
 * Split a pubinfo `.dat` dump into rows. Each value is wrapped in backticks,
 * except unquoted numbers, dates and NULL; values are tab-separated and rows
 * end at a newline outside a quoted value.
 */
export function parseDumpRows(dump: string): (string | null)[][] {
  const rows: (string | null)[][] = [];
  let row: (string | null)[] = [];
  let at = 0;
  while (at < dump.length) {
    let value: string | null;
    if (dump[at] === "`") {
      let end = at + 1;
      while (end < dump.length) {
        const close = dump.indexOf("`", end);
        if (close < 0) {
          end = dump.length;
          break;
        }
        const next = dump[close + 1];
        if (
          next === undefined ||
          next === "\t" ||
          next === "\n" ||
          next === "\r"
        ) {
          end = close;
          break;
        }
        end = close + 1;
      }
      value = dump.slice(at + 1, end);
      at = end + 1;
    } else {
      let end = at;
      while (end < dump.length && !"\t\r\n".includes(dump[end]!)) end++;
      const raw = dump.slice(at, end);
      value = raw === "NULL" ? null : raw;
      at = end;
    }
    row.push(value);
    if (dump[at] === "\t") {
      at++;
      continue;
    }
    while (dump[at] === "\r" || dump[at] === "\n") at++;
    if (row.some((field) => field !== null && field !== "")) rows.push(row);
    row = [];
  }
  return rows;
}

function indexVersions(dump: string): Map<string, VersionRow[]> {
  const versions = new Map<string, VersionRow[]>();
  for (const fields of parseDumpRows(dump)) {
    const [versionId, billId, versionNum, date, action] = fields;
    const lobFile = fields[14];
    const active = fields[15];
    if (active !== "Y" || !versionId || !billId || !lobFile) continue;
    const row: VersionRow = {
      versionId,
      billId,
      versionNum: Number(versionNum),
      date: (date ?? "").slice(0, "YYYY-MM-DD".length),
      action: action?.trim() ?? "",
      lobFile,
    };
    const rows = versions.get(billId) ?? [];
    rows.push(row);
    versions.set(billId, rows);
  }
  return versions;
}

async function openArchive(
  url: string,
  fetcher: Fetcher,
): Promise<PubinfoArchive> {
  const zip = await openRemoteZip(url, fetcher);
  const table = zip.entries.get(VERSION_TABLE);
  // A session archive built before its session's first bill carries only the
  // code tables. That is an empty index, not a broken archive.
  const versions = table
    ? indexVersions((await zip.read(table)).toString("utf8"))
    : new Map<string, VersionRow[]>();
  return { zip, versions };
}

const DROPPED_ELEMENTS = new Set([
  "caml:Id",
  "caml:VersionNum",
  "caml:History",
  "caml:LegislativeInfo",
  "caml:Authors",
  "caml:RelatingClause",
  "caml:DigestKey",
  "caml:MeasureIndicators",
  "colgroup",
]);

const BLOCK_ELEMENTS = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "li",
  "tr",
  "caml:AuthorText",
  "caml:Title",
  "caml:Subject",
  "caml:Num",
  "caml:ActionLine",
  "caml:Preamble",
  "caml:LawHeadingText",
]);

const SPACE_CLASSES = new Set(["EnSpace", "EmSpace", "ThinSpace"]);

// domhandler is not a direct dependency, so its node type comes off cheerio's.
const rootNode = ($: CheerioAPI) => $.root().get(0)!;
type XmlNode = ReturnType<typeof rootNode>["children"][number];

/**
 * Flatten a CAML bill document into paragraphs: the author line, title,
 * Legislative Counsel's digest, then the bill body. Version metadata, vote
 * keys and indicator flags are dropped; they describe the document rather
 * than say anything a reader needs.
 */
export function camlToText(xml: string): string {
  // An amended version carries its redline as XMetaL processing instructions:
  // struck text inside a deletion mark's `data`, which holds raw markup the
  // XML parser cannot read, and empty start and end marks around insertions.
  // The current text is what remains once they are all removed.
  const $ = load(xml.replace(/<\?xm-[\s\S]*?\?>/g, ""), { xml: true });
  const paragraphs: string[] = [];
  let line = "";
  let digestHeaded = false;

  const flush = () => {
    const text = line.replace(/\s+/g, " ").trim();
    if (text) paragraphs.push(text);
    line = "";
  };

  const walk = (node: XmlNode, inCell: boolean) => {
    if (node.type === "text") {
      line += node.data;
      return;
    }
    if (node.type !== "tag") return;
    const element = node;
    const name = element.name;
    if (DROPPED_ELEMENTS.has(name)) return;
    if (name === "br") {
      flush();
      return;
    }
    if (name === "span" && SPACE_CLASSES.has(element.attribs.class ?? "")) {
      line += " ";
      return;
    }
    if (name === "td" || name === "th") {
      if (line.trim()) line += " | ";
      for (const child of element.children) walk(child, true);
      return;
    }
    if (
      (name === "caml:GeneralSubject" || name === "caml:DigestText") &&
      !digestHeaded
    ) {
      flush();
      paragraphs.push("LEGISLATIVE COUNSEL'S DIGEST");
      digestHeaded = true;
    }
    if (name === "caml:Bill" || name === "caml:Resolution") {
      flush();
      paragraphs.push("BILL TEXT");
    }

    const block = BLOCK_ELEMENTS.has(name) && !inCell;
    if (block) flush();
    for (const child of element.children) walk(child, inCell);
    if (block) flush();
  };

  for (const node of rootNode($).children) walk(node, false);
  flush();
  return paragraphs.join("\n\n");
}

function latestVersion(rows: readonly VersionRow[]): VersionRow {
  return rows.reduce((latest, row) =>
    row.versionNum < latest.versionNum ? row : latest,
  );
}

/**
 * One resolver per run. The daily dumps and each session's version table are
 * fetched once, on first use, and shared by every bill in the run.
 */
export function createCaliforniaPubinfo(
  options: { fetcher?: Fetcher; baseUrl?: string } = {},
) {
  const fetcher = options.fetcher ?? fetchWithRetry;
  const baseUrl = options.baseUrl ?? PUBINFO_BASE_URL;

  let dailies: Promise<PubinfoArchive[]> | undefined;
  const sessions = new Map<string, Promise<PubinfoArchive>>();

  const newestDailiesFirst = () =>
    (dailies ??= Promise.all(
      DAILY_DUMP_DAYS.map((day) =>
        openArchive(`${baseUrl}/pubinfo_daily_${day}.zip`, fetcher),
      ),
    ).then((archives) =>
      archives.sort((a, b) => b.zip.lastModified - a.zip.lastModified),
    ));

  const sessionArchive = (billId: string) => {
    const firstYear = billId.slice(0, 4);
    let archive = sessions.get(firstYear);
    if (!archive) {
      archive = openArchive(`${baseUrl}/pubinfo_${firstYear}.zip`, fetcher);
      sessions.set(firstYear, archive);
    }
    return archive;
  };

  async function findVersion(
    billId: string,
  ): Promise<{ archive: PubinfoArchive; row: VersionRow } | undefined> {
    for (const archive of await newestDailiesFirst()) {
      const rows = archive.versions.get(billId);
      if (rows?.length) return { archive, row: latestVersion(rows) };
    }
    const archive = await sessionArchive(billId);
    const rows = archive.versions.get(billId);
    return rows?.length ? { archive, row: latestVersion(rows) } : undefined;
  }

  return {
    /**
     * The latest active version of a bill, or undefined when no dump has one.
     * Network and archive-format failures throw.
     */
    async billText(billId: string): Promise<CaliforniaBillText | undefined> {
      const found = await findVersion(billId);
      if (!found) return undefined;
      const { archive, row } = found;
      const entry = archive.zip.entries.get(row.lobFile);
      if (!entry) {
        throw new Error(
          `${archive.zip.url}: ${row.versionId} names ${row.lobFile}, which the archive does not contain`,
        );
      }
      const xml = (await archive.zip.read(entry)).toString("utf8");
      return {
        billId,
        versionId: row.versionId,
        action: row.action,
        date: row.date,
        text: camlToText(xml),
        citationUrl: leginfoBillUrl(billId),
        archiveUrl: archive.zip.url,
      };
    },
  };
}

export type CaliforniaPubinfo = ReturnType<typeof createCaliforniaPubinfo>;

let sharedPubinfo: CaliforniaPubinfo | undefined;

/** The process-wide resolver: a scraper process is one run. */
export function californiaPubinfo(): CaliforniaPubinfo {
  return (sharedPubinfo ??= createCaliforniaPubinfo());
}
