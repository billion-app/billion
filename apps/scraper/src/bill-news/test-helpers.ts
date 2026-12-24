import type { NewsStory } from "../court-news/news-feed.js";
import type { BillRecord } from "./bill.js";
import { federalRecord, stateRecord } from "./bill.js";

export const story = (
  headline: string,
  n: number,
  alsoReportedBy: NewsStory["alsoReportedBy"] = [],
): NewsStory => ({
  url: `https://news.google.com/rss/articles/x${n}`,
  headline,
  outlet: `Outlet ${n}`,
  publishedAt: new Date(`2026-12-${String(10 + n).padStart(2, "0")}T12:00:00Z`),
  alsoReportedBy,
});

export const federal = (billType: string, number: string, title: string) =>
  federalRecord({ congress: 119, billType, number, title });

export const texas = (identifier: string, title: string): BillRecord =>
  stateRecord({ state: "tx", session: "90R", identifier, title })!;
