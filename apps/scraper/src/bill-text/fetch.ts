import type { BillIdentity, BillSource, BillSourceVersion } from "./types";
import { congressFetch, stripHtml } from "../scrapers/congress-api.js";
import { fetchWithRetry } from "../utils/fetch.js";
import { createLogger } from "../utils/log.js";
import {
  BillDownloadError,
  BillParseError,
  parseBillXml,
  parseFlatText,
} from "./parse";

const logger = createLogger("bill-text");

export interface ApiTextVersion {
  type: string;
  date: string | null;
  formats: { type: string; url: string }[];
}

/**
 * Order text versions newest-first so we store the *operative* text.
 *
 * This used to be `[...textVersions].reverse()`, which assumes the API returns
 * oldest-first. It returns newest-first, so the reverse picked the version a
 * bill was introduced as — for every bill, forever. H.R. 7008 passed the House
 * with a substitute that added SEC. 3, "Requiring Voters To Provide Photo
 * Identification"; we stored the January introduced draft, which contains none
 * of it, and the app told readers the bill was only about stock trading.
 *
 * Sort explicitly rather than trusting either order. Versions without a date
 * sort last: an undated version is not evidence of being current.
 */
export function orderTextVersionsNewestFirst(
  versions: readonly ApiTextVersion[],
): ApiTextVersion[] {
  return [...versions].sort((a, b) => {
    const aTime = a.date ? Date.parse(a.date) : NaN;
    const bTime = b.date ? Date.parse(b.date) : NaN;
    const aValid = !Number.isNaN(aTime);
    const bValid = !Number.isNaN(bTime);
    if (aValid && bValid) return bTime - aTime;
    if (aValid) return -1;
    if (bValid) return 1;
    return 0;
  });
}

/**
 * The stage a document was published at, read from its file name:
 * "BILLS-119hr8800eh.xml" is "eh". A public law has no stage suffix
 * ("PLAW-119publ21.htm"), so its collection name stands in.
 */
export function versionCodeFromUrl(url: string): string | undefined {
  const match = /\/([A-Z]+)-\d+[a-z]+\d+([a-z]*)\.[a-z]+$/.exec(
    new URL(url).pathname,
  );
  if (!match) return undefined;
  return match[2] || match[1]!.toLowerCase();
}

interface Document {
  structure: BillSource["structure"];
  url: string;
  /** The same version's Formatted Text, read when its XML cannot be sectioned. */
  flatUrl?: string;
}

/** XML when the version lists it. Flat text only for a version with no XML. */
function documentOf(version: ApiTextVersion): Document | undefined {
  const urlOf = (type: string) =>
    version.formats.find((format) => format.type === type)?.url;
  const xml = urlOf("Formatted XML");
  const text = urlOf("Formatted Text");
  if (xml) return { structure: "xml", url: xml, flatUrl: text };
  if (text) return { structure: "flat", url: text };
  return undefined;
}

/**
 * congress.gov serves Formatted Text as one <pre> block in a complete HTML
 * page. A cut download has no closing tag and an error page has no <pre>, and
 * either would otherwise be stored as the whole bill.
 */
function wholeFormattedText(html: string, url: string): string {
  if (!/<pre[\s>]/i.test(html) || !/<\/html>\s*$/i.test(html)) {
    throw new BillDownloadError(`${url} is not a complete Formatted Text page`);
  }
  return html;
}

/**
 * A public law's text is its enrolled bill's text, but congress.gov lists the
 * law only as HTML and USLM, and dates the enrolled version too rarely for it
 * to sort first. Reading the law as HTML would make an enacted bill one flat
 * unit with no section locators, so its enrolled XML is read instead.
 */
function enrolledInPlaceOfLaw(
  newest: ApiTextVersion,
  versions: readonly ApiTextVersion[],
): ApiTextVersion {
  const isLaw = /public law/i.test(newest.type);
  if (!isLaw || documentOf(newest)?.structure === "xml") return newest;
  const enrolled = versions.find(
    (version) =>
      /enrolled/i.test(version.type) &&
      documentOf(version)?.structure === "xml",
  );
  return enrolled ?? newest;
}

/**
 * The complete newest official text of a bill.
 *
 * Returns `undefined` only when congress.gov lists no version in a format we
 * read. A failed or cut download throws, so the caller's retry queue tries the
 * bill again, and a failed newest version never degrades to an older one, which
 * would store a different bill than the one in force.
 *
 * XML that downloads whole but cannot be partitioned into sections
 * (`BillParseError`) will fail the same way on every retry. That version's
 * Formatted Text is read instead, as one flat unit: the same words, without
 * section locators.
 */
export async function fetchBillSource(
  id: BillIdentity & { congress: number },
): Promise<BillSource | undefined> {
  const data = await congressFetch<{ textVersions?: ApiTextVersion[] }>(
    `/bill/${id.congress}/${id.billType.toLowerCase()}/${id.billNumber}/text`,
  );

  const versions = data.textVersions ?? [];
  for (const newest of orderTextVersionsNewestFirst(versions)) {
    const listed = enrolledInPlaceOfLaw(newest, versions);
    const document = documentOf(listed);
    if (!document) continue;

    const code = versionCodeFromUrl(document.url);
    if (!code) {
      throw new Error(
        `${id.billType}${id.billNumber}: no version code in ${document.url}`,
      );
    }
    const version: BillSourceVersion = {
      code,
      label: listed.type,
      // congress.gov dates a version at midnight Eastern, so the UTC date is the
      // published date.
      date: listed.date ? listed.date.slice(0, 10) : null,
      url: document.url,
    };

    const bill = {
      congress: id.congress,
      billType: id.billType,
      billNumber: id.billNumber,
    };
    const flat = async (url: string) =>
      parseFlatText(
        stripHtml(
          wholeFormattedText(await (await fetchWithRetry(url)).text(), url),
        ),
        { bill, version: { ...version, url } },
      );
    if (document.structure === "flat") return flat(document.url);

    const xml = await (await fetchWithRetry(document.url)).text();
    try {
      return parseBillXml(xml, { bill, version });
    } catch (error) {
      if (!(error instanceof BillParseError) || !document.flatUrl) throw error;
      logger.warn(
        `${id.billType}${id.billNumber} (${code}): XML could not be sectioned (${error.message}); reading its Formatted Text as one unit`,
      );
      return flat(document.flatUrl);
    }
  }
  return undefined;
}
