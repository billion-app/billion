import * as cheerio from "cheerio";
import TurndownService from "turndown";

import { fetchWithRetry } from "./fetch.js";
import { isUsableSourceText } from "./reprocessing-policy.js";

/** Bills are not refreshed here: `sourceForStoredBill` fetches and stores their text. */
export interface SourceRefreshInput {
  type: "government_content" | "court_case";
  url: string;
}

async function fetchFederalRegisterText(
  url: string,
): Promise<string | undefined> {
  const metadataUrl = url.endsWith(".json") ? url : `${url}.json`;
  const response = await fetchWithRetry(metadataUrl, { timeoutMs: 30_000 });
  const metadata = (await response.json()) as { body_html_url?: string | null };
  if (!metadata.body_html_url) return undefined;
  return fetchReadablePage(metadata.body_html_url);
}

async function fetchReadablePage(url: string): Promise<string | undefined> {
  const response = await fetchWithRetry(url, { timeoutMs: 30_000 });
  const html = await response.text();
  const $ = cheerio.load(html);
  $("script, style, nav, header, footer, form, noscript, svg").remove();

  const root = $(
    "article, main, .document-content, .article-content, .opinion-content",
  ).first();
  const selected = root.length > 0 ? root.html() : $("body").html();
  if (!selected) return undefined;

  const markdown = new TurndownService({ headingStyle: "atx" })
    .turndown(selected)
    .trim();
  return isUsableSourceText(markdown) ? markdown : undefined;
}

/** Re-fetch source text for a row that the original scrape left empty. */
export async function refreshSourceText(
  input: SourceRefreshInput,
): Promise<string | undefined> {
  try {
    if (
      input.type === "government_content" &&
      input.url.includes("federalregister.gov/documents/")
    ) {
      return await fetchFederalRegisterText(input.url);
    }
    return await fetchReadablePage(input.url);
  } catch {
    return undefined;
  }
}
