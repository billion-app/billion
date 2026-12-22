import assert from "node:assert/strict";
import test from "node:test";

import {
  fetchNewsArticles,
  groupStories,
  NEWS_QUERIES,
  newsSearchUrl,
  parseNewsFeed,
} from "./news-feed.js";

const item = (
  title: string,
  outlet: string,
  id: string,
  pubDate = "Mon, 21 Dec 2026 22:22:27 GMT",
  link = `https://news.google.com/rss/articles/${id}?oc=5`,
) =>
  `<item><title>${title}</title><link>${link}</link><guid isPermaLink="false">${id}</guid><pubDate>${pubDate}</pubDate><description>&lt;a href="x"&gt;${title}&lt;/a&gt;</description><source url="https://example.com">${outlet}</source></item>`;

const feed = (...items: string[]) =>
  `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Google News</title>${items.join("")}</channel></rss>`;

void test("a news feed item becomes a headline without the outlet, the outlet, a Google News link and a date", () => {
  const articles = parseNewsFeed(
    feed(
      item(
        "California sues CMS over $2.26B Medicaid funding freeze - Healthcare Finance News",
        "Healthcare Finance News",
        "a1",
      ),
      item(
        "ACLU sues DHS over &apos;inhumane conditions&apos; - ABC News - Breaking News, Latest News and Videos",
        "ABC News - Breaking News, Latest News and Videos",
        "a2",
      ),
    ),
  );
  assert.deepEqual(articles, [
    {
      url: "https://news.google.com/rss/articles/a1?oc=5",
      headline: "California sues CMS over $2.26B Medicaid funding freeze",
      outlet: "Healthcare Finance News",
      publishedAt: new Date("2026-12-21T22:22:27Z"),
    },
    {
      url: "https://news.google.com/rss/articles/a2?oc=5",
      headline: "ACLU sues DHS over 'inhumane conditions'",
      outlet: "ABC News - Breaking News, Latest News and Videos",
      publishedAt: new Date("2026-12-21T22:22:27Z"),
    },
  ]);
});

void test("an item with a link off Google News, no date or no outlet is skipped, and a page that is not a feed is an error", () => {
  assert.deepEqual(
    parseNewsFeed(
      feed(
        item(
          "Elsewhere - Outlet",
          "Outlet",
          "b1",
          undefined,
          "https://evil.example/a",
        ),
        item("No date - Outlet", "Outlet", "b2", "soon"),
        item("No outlet", "", "b3"),
      ),
    ),
    [],
  );
  assert.throws(
    () => parseNewsFeed("<html><body>Sorry</body></html>"),
    /not a news RSS feed/,
  );
});

void test("the same headline under several mastheads is one story; a different write-up of the same event is another", () => {
  const at = (hour: number) => new Date(Date.UTC(2026, 11, 21, hour));
  const stories = groupStories([
    {
      url: "u-ghana",
      headline:
        "Rochester, NY sues Trump administration over Lake Ontario name change",
      outlet: "Modern Ghana",
      publishedAt: at(9),
    },
    {
      url: "u-cnn",
      headline:
        "Rochester, NY sues Trump administration over Lake Ontario name change",
      outlet: "CNN",
      publishedAt: at(7),
    },
    {
      url: "u-pbs",
      headline:
        "Upstate New York governments sue Trump over renaming Lake Ontario",
      outlet: "PBS",
      publishedAt: at(8),
    },
    // The same article found by a second search.
    {
      url: "u-cnn",
      headline:
        "Rochester, NY sues Trump administration over Lake Ontario name change",
      outlet: "CNN",
      publishedAt: at(7),
    },
  ]);
  assert.deepEqual(
    stories.map((story) => [
      story.url,
      story.alsoReportedBy.map((article) => article.url),
    ]),
    [
      ["u-cnn", ["u-ghana"]],
      ["u-pbs", []],
    ],
  );
});

void test("each search asks Google News for the last two days", () => {
  const url = new URL(newsSearchUrl(NEWS_QUERIES[0]));
  assert.equal(url.origin + url.pathname, "https://news.google.com/rss/search");
  assert.equal(url.searchParams.get("q"), "sues administration when:2d");
});

void test("a caller can widen the search window, and every search uses it", async () => {
  const asked: (string | null)[] = [];
  await fetchNewsArticles(
    [{ terms: "senator introduces bill" }],
    async (url) => {
      asked.push(new URL(url).searchParams.get("q"));
      return feed(item("A bill - Outlet", "Outlet", "c1"));
    },
    "when:7d",
  );
  assert.deepEqual(asked, ["senator introduces bill when:7d"]);
});

void test("one failed search is skipped; every search failing is an error", async () => {
  const queries = NEWS_QUERIES.slice(0, 2);
  const articles = await fetchNewsArticles(queries, async (url) => {
    if (url.includes("sues%20administration")) throw new Error("HTTP 503");
    return feed(item("States sue - Outlet", "Outlet", "c1"));
  });
  assert.deepEqual(
    articles.map((article) => article.headline),
    ["States sue"],
  );
  await assert.rejects(
    fetchNewsArticles(queries, async () => {
      throw new Error("HTTP 503");
    }),
    /Every news search failed/,
  );
});
