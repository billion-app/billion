import { load } from "cheerio";

import type { FederalCourt } from "./federal-courts-registry.js";
import { fetchWithRetry } from "../utils/fetch.js";
import { COURT_FEEDS } from "./federal-courts-registry.js";

/** One feed item: a notice that one kind of event was entered on a docket. */
export interface CourtFeedItem {
  /** Identifies the docket entry; several items share it when it has several event types. */
  guid: string;
  /** The court's own event name, e.g. "Order on Motion to Dismiss". */
  entryType: string;
  courtCode: string;
  caseNumber: string;
  caption: string;
  /** Opens only with a PACER login; kept as the citation. */
  documentUrl: string | null;
  docketUrl: string;
  /**
   * The defendant whose docket this is, in a criminal case: a district court
   * gives each defendant a docket of their own under the shared number.
   */
  defendant: number | null;
  publishedAt: Date;
}

export interface ParsedCourtFeed {
  items: CourtFeedItem[];
  /** Feed items that did not read as a docket notice. */
  unreadable: number;
}

const USER_AGENT = "BillionCivicBot/1.0 (+https://billion.app)";

function courtUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.endsWith(".uscourts.gov")
      ? url.href
      : null;
  } catch {
    return null;
  }
}

/** A NUL or a lone surrogate half would be stored as a broken character. */
function isTextCodePoint(code: number): boolean {
  return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff);
}

/**
 * District courts escape a caption for HTML before escaping it for XML, so the
 * XML parser hands back "PUBLIC&#039;S TRUST". A caption that already held an
 * entity is escaped once more: ncmd's "&#0167" (a section sign) survives both
 * decodes.
 */
function htmlText(value: string): string {
  return load(value, null, false)
    .text()
    .replace(/&#(\d{1,7});?/g, (entity, code: string) =>
      isTextCodePoint(Number(code))
        ? String.fromCodePoint(Number(code))
        : entity,
    )
    .trim();
}

/**
 * cand and ncwd enter case-wide notices under defendant 8888, which names no
 * one.
 */
const CASE_WIDE_DOCKET = 8888;

function defendantNumber(digits: string | undefined): number | null {
  if (digits === undefined) return null;
  const defendant = Number(digits);
  return defendant === CASE_WIDE_DOCKET ? null : defendant;
}

/**
 * Some courts date a notice centuries ahead: ilcd and ctd served "Thu, 30 Dec
 * 3926" on Dec 22, 2026. Such a notice would sort above every real step
 * forever, so a date more than a day past the read is unreadable.
 */
const LATEST_PLAUSIBLE_MS = 24 * 60 * 60 * 1000;

/**
 * Reads a CM/ECF "Recent Entries" feed. A feed with no items is a quiet court;
 * a response with no channel at all is a court that has stopped publishing.
 */
export function parseCourtFeed(
  xml: string,
  court: FederalCourt,
  readAt = new Date(),
): ParsedCourtFeed {
  const $ = load(xml, { xml: true });
  if (!$("rss > channel").length)
    throw new Error(`${court.code}: response is not a court RSS feed`);
  if ($("rss > channel > description").text().includes("not configured"))
    throw new Error(`${court.code}: court has turned its feed off`);

  const items: CourtFeedItem[] = [];
  let unreadable = 0;
  $("rss > channel > item").each((_, element) => {
    const field = (name: string) => $(element).children(name).text().trim();
    const title = COURT_FEEDS[court.feed].title.exec(field("title"))?.groups;
    // The description is a scrap of HTML: "[Event name] (<a href=…>12</a>)".
    const description = load(field("description"), null, false);
    const entryType = /^\[([^\]]+)\]/.exec(description.text())?.[1]?.trim();
    const guid = courtUrl(field("guid"));
    const docketUrl = courtUrl(field("link"));
    const publishedAt = new Date(field("pubDate"));
    if (
      !title?.caseNumber ||
      !entryType ||
      !guid ||
      !docketUrl ||
      Number.isNaN(publishedAt.valueOf()) ||
      publishedAt.valueOf() > readAt.valueOf() + LATEST_PLAUSIBLE_MS
    ) {
      unreadable++;
      return;
    }
    items.push({
      guid,
      entryType,
      courtCode: court.code,
      caseNumber: title.caseNumber,
      // A sealed or miscellaneous matter can have a number and no name.
      caption: htmlText(title.caption ?? "") || title.caseNumber,
      documentUrl: courtUrl(description("a").attr("href")),
      docketUrl,
      defendant: defendantNumber(title.defendant),
      publishedAt,
    });
  });
  if (unreadable && !items.length)
    throw new Error(
      `${court.code}: none of ${unreadable} feed items could be read`,
    );
  return { items, unreadable };
}

/** The feeds declare ISO-8859-1, which `Response.text()` would misread. */
function decodeXml(bytes: ArrayBuffer): string {
  const head = new TextDecoder("latin1").decode(bytes.slice(0, 200));
  const encoding = /encoding=["']([\w-]+)["']/.exec(head)?.[1] ?? "utf-8";
  return new TextDecoder(encoding).decode(bytes);
}

export async function fetchCourtFeed(
  court: FederalCourt,
): Promise<ParsedCourtFeed> {
  const response = await fetchWithRetry(
    COURT_FEEDS[court.feed].url(court.code),
    {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/rss+xml, application/xml, text/xml",
      },
      timeoutMs: 60_000,
    },
  );
  return parseCourtFeed(decodeXml(await response.arrayBuffer()), court);
}
