/**
 * California bill text from the Legislature's official "pubinfo" export.
 *
 * leginfo.legislature.ca.gov answers scripted requests with a Cloudflare
 * challenge (HTTP 403), so the text links Open States publishes for California
 * cannot be fetched by ingestion. The Legislature publishes the same text as a
 * database export on downloads.leginfo.legislature.ca.gov, which is not behind
 * the challenge. Each `pubinfo_daily_<Day>.zip` holds the bill versions that
 * changed that day, and the seven of them cover a rolling week, which is the
 * window in which a new or amended bill reaches the daily refresh.
 *
 * Each version row in `BILL_VERSION_TBL.dat` names a `.lob` file holding that
 * version's CAML XML. The row key is the same version id that Open States puts
 * in its leginfo PDF link (`version=20270AB199INT`).
 */
import { strFromU8, unzipSync } from "fflate";

import { fetchWithRetry } from "../utils/fetch.js";
import { createLogger } from "../utils/log.js";

const logger = createLogger("CA pubinfo");

const PUBINFO_BASE_URL = "https://downloads.leginfo.legislature.ca.gov";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Version id → CAML XML for every version in the past week's daily exports. */
export type PubinfoVersions = ReadonlyMap<string, string>;

/** The version id in an Open States leginfo link, if it carries one. */
export function caVersionIdFromUrl(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith("leginfo.legislature.ca.gov")) {
      return undefined;
    }
    return parsed.searchParams.get("version") ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * Pair each version row with its `.lob` file. Cells are tab-separated and
 * wrapped in backticks; the version id is the first cell and the lob file name
 * is the cell ending in `.lob`.
 */
export function readVersionTable(
  table: string,
  lobs: ReadonlyMap<string, string>,
): Map<string, string> {
  const versions = new Map<string, string>();
  for (const line of table.split("\n")) {
    const cells = line.split("\t").map((cell) => cell.replace(/^`|`$/g, ""));
    const versionId = cells[0]?.trim();
    const lobName = cells.find((cell) => cell.endsWith(".lob"));
    const xml = lobName ? lobs.get(lobName) : undefined;
    if (versionId && xml) versions.set(versionId, xml);
  }
  return versions;
}

/** Unpack one daily export into version id → CAML XML. */
export function readDailyExport(zip: Uint8Array): Map<string, string> {
  const files = unzipSync(zip, {
    filter: (file) =>
      file.name.endsWith("BILL_VERSION_TBL.dat") ||
      /BILL_VERSION_TBL_\d+\.lob$/.test(file.name),
  });
  const lobs = new Map<string, string>();
  let table = "";
  for (const [name, bytes] of Object.entries(files)) {
    const base = name.split("/").pop()!;
    if (base === "BILL_VERSION_TBL.dat") table = strFromU8(bytes);
    else lobs.set(base, strFromU8(bytes));
  }
  return readVersionTable(table, lobs);
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number(code)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(parseInt(code, 16)),
    )
    .replace(/&amp;/g, "&");
}

function flatten(xml: string): string {
  return decodeEntities(
    xml
      .replace(/<\/(?:xhtml:)?p>|<\/caml:[A-Za-z]+>/g, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function element(xml: string, name: string): string | undefined {
  const match = new RegExp(
    `<caml:${name}[^>]*>([\\s\\S]*?)</caml:${name}>`,
  ).exec(xml);
  return match?.[1];
}

/**
 * Flatten CAML XML to the plain text the HTML text page shows: the title, the
 * Legislative Counsel's digest, then the bill. The rest of the
 * `caml:Description` header is bookkeeping (ids, author codes, vote flags).
 */
export function camlToText(xml: string): string {
  const description = element(xml, "Description") ?? "";
  const title = element(description, "Title");
  const digest = element(description, "DigestText");
  const bill = xml.replace(/<caml:Description[\s\S]*?<\/caml:Description>/, "");
  return [
    title && flatten(title),
    digest && `LEGISLATIVE COUNSEL'S DIGEST\n${flatten(digest)}`,
    flatten(bill),
  ]
    .filter(Boolean)
    .join("\n\n");
}

let weekOfVersions: Promise<PubinfoVersions> | undefined;

async function loadWeek(): Promise<PubinfoVersions> {
  const versions = new Map<string, string>();
  for (const day of DAYS) {
    const url = `${PUBINFO_BASE_URL}/pubinfo_daily_${day}.zip`;
    try {
      const res = await fetchWithRetry(url);
      const zip = new Uint8Array(await res.arrayBuffer());
      for (const [id, xml] of readDailyExport(zip)) versions.set(id, xml);
    } catch (error) {
      logger.warn(`Could not read ${url}`, error);
    }
  }
  logger.info(`Loaded ${versions.size} bill version(s) from the past week`);
  return versions;
}

/**
 * Plain text of one California bill version, or undefined when it did not
 * change within the past week. Downloads the week's exports once per process.
 */
export async function caPubinfoText(
  versionId: string,
): Promise<string | undefined> {
  weekOfVersions ??= loadWeek();
  const xml = (await weekOfVersions).get(versionId);
  return xml ? camlToText(xml) : undefined;
}
