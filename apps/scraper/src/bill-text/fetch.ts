import type { BillIdentity, BillSource, BillSourceVersion } from "./types";
import { congressFetch, stripHtml } from "../scrapers/congress-api.js";
import { fetchWithRetry } from "../utils/fetch.js";
import { parseBillXml, parseFlatText } from "./parse";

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
}

/** XML when the version lists it. Flat text only for a version with no XML. */
function documentOf(version: ApiTextVersion): Document | undefined {
  const urlOf = (type: string) =>
    version.formats.find((format) => format.type === type)?.url;
  const xml = urlOf("Formatted XML");
  if (xml) return { structure: "xml", url: xml };
  const text = urlOf("Formatted Text");
  if (text) return { structure: "flat", url: text };
  return undefined;
}

/**
 * The complete newest official text of a bill.
 *
 * Returns `undefined` only when congress.gov lists no version in a format we
 * read. Every other failure throws, so the caller's retry queue tries the bill
 * again: a failed XML download never degrades to flat text, and a failed newest
 * version never degrades to an older one. Either would store a different bill
 * than the one in force and present it as current.
 */
export async function fetchBillSource(
  id: BillIdentity & { congress: number },
): Promise<BillSource | undefined> {
  const data = await congressFetch<{ textVersions?: ApiTextVersion[] }>(
    `/bill/${id.congress}/${id.billType.toLowerCase()}/${id.billNumber}/text`,
  );

  for (const listed of orderTextVersionsNewestFirst(data.textVersions ?? [])) {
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

    const body = await (await fetchWithRetry(document.url)).text();
    const meta = {
      bill: {
        congress: id.congress,
        billType: id.billType,
        billNumber: id.billNumber,
      },
      version,
    };
    return document.structure === "xml"
      ? parseBillXml(body, meta)
      : parseFlatText(stripHtml(body), meta);
  }
  return undefined;
}
