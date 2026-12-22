import { load } from "cheerio";

import { fetchWithRetry } from "../utils/fetch.js";
import { createLogger } from "../utils/log.js";

const logger = createLogger("court-news-leads");

const USER_AGENT = "BillionCivicBot/1.0 (+https://billion.app)";

/**
 * The searches that find lawsuit stories. Each returns about a hundred
 * headlines; they overlap, and the overlap is removed by article URL.
 */
export const NEWS_QUERIES = [
  { id: "sues-administration", terms: "sues administration" },
  { id: "sues-federal-government", terms: "sues federal government" },
  { id: "states-sue", terms: "states sue lawsuit" },
  { id: "federal-judge-lawsuit", terms: "federal judge lawsuit" },
  { id: "judge-blocks", terms: "judge blocks" },
  { id: "judge-rules-administration", terms: "judge rules administration" },
  { id: "appeals-court-ruling", terms: "appeals court ruling" },
] as const satisfies readonly { id: string; terms: string }[];

export type NewsQuery = (typeof NEWS_QUERIES)[number];

/** How far back each search reaches. The job runs twice a day. */
export const SEARCH_WINDOW = "when:2d";

export interface NewsArticle {
  /** A Google News link that redirects to the outlet's page. */
  url: string;
  headline: string;
  outlet: string;
  publishedAt: Date;
}

/** One story: the first article seen, and others with a near-identical headline. */
export interface NewsStory extends NewsArticle {
  alsoReportedBy: Omit<NewsArticle, "publishedAt">[];
}

export function newsSearchUrl(
  query: { terms: string },
  window: string = SEARCH_WINDOW,
): string {
  const q = encodeURIComponent(`${query.terms} ${window}`);
  return `https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`;
}

function googleNewsUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "news.google.com"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

/** Reads a Google News search feed. Items missing a field are skipped. */
export function parseNewsFeed(xml: string): NewsArticle[] {
  const $ = load(xml, { xml: true });
  if (!$("rss > channel").length)
    throw new Error("Response is not a news RSS feed");
  const articles: NewsArticle[] = [];
  $("rss > channel > item").each((_, element) => {
    const item = $(element);
    const outlet = item.children("source").text().trim();
    const title = item.children("title").text().replace(/\s+/g, " ").trim();
    const url = googleNewsUrl(item.children("link").text().trim());
    const publishedAt = new Date(item.children("pubDate").text().trim());
    // Titles end with " - Outlet".
    const suffix = ` - ${outlet}`;
    const headline = title.endsWith(suffix)
      ? title.slice(0, -suffix.length).trim()
      : title;
    if (!url || !outlet || !headline || Number.isNaN(publishedAt.valueOf()))
      return;
    articles.push({ url, headline, outlet, publishedAt });
  });
  return articles;
}

const HEADLINE_STOPWORDS = new Set(["a", "an", "the", "of", "to", "in", "on"]);

function headlineWords(headline: string): Set<string> {
  return new Set(
    headline
      .toLowerCase()
      .replace(/[’']/g, "")
      .split(/[^a-z0-9]+/)
      .filter((word) => word && !HEADLINE_STOPWORDS.has(word)),
  );
}

/** Share of words two headlines have in common, 0 to 1. */
export function headlineOverlap(a: string, b: string): number {
  const first = headlineWords(a);
  const second = headlineWords(b);
  let shared = 0;
  for (const word of first) if (second.has(word)) shared++;
  const union = first.size + second.size - shared;
  return union === 0 ? 0 : shared / union;
}

/**
 * Wire copy runs under many mastheads with the headline barely changed. At or
 * above this overlap two headlines are the same article, so one lead covers
 * them. Different write-ups of one story stay separate; each can still match
 * the same case.
 */
export const SAME_HEADLINE_OVERLAP = 0.8;

/** One story per near-identical headline, the earliest article first. */
export function groupStories(articles: readonly NewsArticle[]): NewsStory[] {
  const byUrl = new Map(articles.map((article) => [article.url, article]));
  const ordered = [...byUrl.values()].sort(
    (a, b) =>
      a.publishedAt.valueOf() - b.publishedAt.valueOf() ||
      a.url.localeCompare(b.url),
  );
  const stories: NewsStory[] = [];
  for (const article of ordered) {
    const story = stories.find(
      (candidate) =>
        headlineOverlap(candidate.headline, article.headline) >=
        SAME_HEADLINE_OVERLAP,
    );
    if (story) {
      const { url, headline, outlet } = article;
      story.alsoReportedBy.push({ url, headline, outlet });
    } else stories.push({ ...article, alsoReportedBy: [] });
  }
  return stories;
}

/**
 * Run every search. One failed search is logged and skipped; the others still
 * count, and the next run repeats them all. Throws when every search fails.
 */
export async function fetchNewsArticles(
  queries: readonly { terms: string }[] = NEWS_QUERIES,
  fetchFeed: (url: string) => Promise<string> = async (url) =>
    (
      await fetchWithRetry(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/rss+xml" },
        maxRetries: 2,
        timeoutMs: 20_000,
      })
    ).text(),
  window: string = SEARCH_WINDOW,
): Promise<NewsArticle[]> {
  const articles: NewsArticle[] = [];
  let failed = 0;
  // One at a time: every search is the same host.
  for (const query of queries) {
    try {
      articles.push(
        ...parseNewsFeed(await fetchFeed(newsSearchUrl(query, window))),
      );
    } catch (error) {
      failed++;
      logger.warn(
        `Search "${query.terms}" failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  if (queries.length > 0 && failed === queries.length)
    throw new Error("Every news search failed");
  return articles;
}
