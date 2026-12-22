import { and, eq, inArray, or, sql } from "@acme/db";
import { db } from "@acme/db/client";
import { Bill } from "@acme/db/schema";

import type { NewsArticle, NewsStory } from "../court-news/news-feed.js";
import type { StructuredLlmCandidate } from "../utils/ai/provider.js";
import type { BillRecord, ScoutedBill } from "./bill.js";
import type { BillMention } from "./extract.js";
import type { BillSources } from "./sources.js";
import { fetchNewsArticles, groupStories } from "../court-news/news-feed.js";
import { wholeNumberSetting } from "../court-scout/run.js";
import { scrapeTargeted as scrapeFederal } from "../scrapers/congress.js";
import { scrapeTargeted as scrapeState } from "../scrapers/open-states.js";
import { getLocalStructuredLlm } from "../utils/ai/provider.js";
import { createLogger } from "../utils/log.js";
import { JURISDICTIONS } from "./bill.js";
import { confirmBill } from "./confirm.js";
import { readMentions } from "./extract.js";
import { groupAndRank, isCeremonial } from "./pick.js";
import { resolveMention } from "./resolve.js";
import { createBillSources } from "./sources.js";

const logger = createLogger("bill-news-scout");

/** Bills need a week: a bill is introduced once and stays in the news for days. */
export const BILL_NEWS_WINDOW = "when:7d";

/** Google News searches that surface a bill being introduced, passed or fought over. */
export const BILL_NEWS_QUERIES = [
  { id: "introduces-bill-congress", terms: "introduces bill Congress" },
  { id: "senator-introduces-bill", terms: "senator introduces bill" },
  { id: "house-passes-bill", terms: "House passes bill" },
  { id: "senate-passes-bill", terms: "Senate passes bill" },
  { id: "bill-would-ban", terms: "bill would ban" },
  { id: "bill-would-require", terms: "bill would require" },
  { id: "california-bill", terms: "California bill lawmakers" },
  { id: "texas-bill", terms: "Texas bill filed legislature" },
  { id: "massachusetts-bill", terms: "Massachusetts bill legislature" },
  { id: "north-carolina-bill", terms: "North Carolina bill General Assembly" },
] as const satisfies readonly { id: string; terms: string }[];

export interface BillScoutSettings {
  /** New bills added per run. */
  maxNew: number;
}

export function billScoutSettings(
  environment: NodeJS.ProcessEnv = process.env,
): BillScoutSettings {
  return {
    maxNew: wholeNumberSetting(
      environment,
      "BILL_NEWS_SCOUT_MAX_NEW",
      10,
      1,
      100,
    ),
  };
}

/** Why a story or a bill was left out. Each reason carries what it is about. */
export type Skip =
  | { reason: "other state"; story: NewsStory }
  | { reason: "unresolved"; story: NewsStory; detail: string }
  | {
      reason: "exists" | "ceremonial" | "waiting on text" | "over the limit";
      bill: ScoutedBill;
    };

export interface ScoutResult {
  articles: number;
  stories: number;
  mentions: number;
  picks: ScoutedBill[];
  skips: Skip[];
}

export interface ScoutDeps {
  models: readonly StructuredLlmCandidate[];
  sources: BillSources;
  fetchArticles: () => Promise<NewsArticle[]>;
  /** The subset of these bills already stored. */
  existing: (bills: readonly BillRecord[]) => Promise<Set<string>>;
}

const key = (bill: Pick<BillRecord, "billNumber" | "jurisdiction">) =>
  `${JURISDICTIONS[bill.jurisdiction].sourceWebsite}|${bill.billNumber}`;

/** Lower case with runs of spaces collapsed, as companion titles are compared. */
export const companionTitle = (title: string) =>
  title.replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Bills already in `bill`, by the table's unique key: number and source. A
 * federal bill also counts as stored when a bill with the same title in the
 * same congress is, because House and Senate companions share a title
 * ("DEATH BETS Act" is S. 4035 and H.R. 11160) and readers would see one law
 * twice.
 */
async function storedBills(bills: readonly BillRecord[]): Promise<Set<string>> {
  if (!bills.length) return new Set();
  const rows = await db
    .select({ billNumber: Bill.billNumber, source: Bill.sourceWebsite })
    .from(Bill)
    .where(
      inArray(Bill.billNumber, [...new Set(bills.map((b) => b.billNumber))]),
    );
  const stored = new Set(rows.map((row) => `${row.source}|${row.billNumber}`));
  const federal = bills.filter((bill) => bill.kind === "federal");
  if (!federal.length) return stored;
  const companions = await db
    .select({ title: Bill.title, congress: Bill.congress })
    .from(Bill)
    .where(
      and(
        eq(Bill.sourceWebsite, JURISDICTIONS.us.sourceWebsite),
        or(
          ...federal.map((bill) =>
            and(
              eq(Bill.congress, bill.congress),
              eq(
                sql`lower(regexp_replace(trim(${Bill.title}), '\\s+', ' ', 'g'))`,
                companionTitle(bill.title),
              ),
            ),
          ),
        ),
      ),
    );
  const storedTitles = new Set(
    companions.map((row) => `${row.congress}|${companionTitle(row.title)}`),
  );
  for (const bill of federal)
    if (storedTitles.has(`${bill.congress}|${companionTitle(bill.title)}`))
      stored.add(key(bill));
  return stored;
}

export function defaultDeps(
  models: readonly StructuredLlmCandidate[],
): ScoutDeps {
  return {
    models,
    sources: createBillSources(),
    fetchArticles: () =>
      fetchNewsArticles(BILL_NEWS_QUERIES, undefined, BILL_NEWS_WINDOW),
    existing: storedBills,
  };
}

/** The local model alone: the scout never pays for a hosted one. */
export function localModels(): StructuredLlmCandidate[] {
  const local = getLocalStructuredLlm();
  if (!local)
    logger.warn(
      "LOCAL_LLM_BASE_URL is not set; the bill scout skips the model",
    );
  return local ? [local] : [];
}

/**
 * Search the news, read each headline, find the real bill behind it and pick
 * the most covered bills Billion does not hold. Writes nothing: a bill already
 * stored is skipped, so a rerun picks the next ones.
 */
export async function scoutBills(
  deps: ScoutDeps,
  options: { settings: BillScoutSettings; now?: Date },
): Promise<ScoutResult> {
  const now = options.now ?? new Date();
  const empty: ScoutResult = {
    articles: 0,
    stories: 0,
    mentions: 0,
    picks: [],
    skips: [],
  };
  if (!deps.models.length) return empty;
  const articles = await deps.fetchArticles();
  const stories = groupStories(articles);
  logger.info(`${articles.length} headlines, ${stories.length} stories`);
  const mentions = await readMentions(stories, { models: deps.models });
  logger.info(`${mentions.length} stories are about one bill`);

  const skips: Skip[] = [];
  const resolved: { bill: BillRecord; story: NewsStory }[] = [];
  const lookups = new Map<string, Promise<BillRecord | null>>();
  for (const [index, mention] of resolutionOrder(mentions).entries()) {
    if (mention.jurisdiction === "other") {
      skips.push({ reason: "other state", story: mention.story });
      continue;
    }
    logger.info(
      `Resolving ${index + 1}/${mentions.length}: ${mention.story.headline}`,
    );
    try {
      const bill = await resolveOnce(mention, deps, now, lookups);
      logger.info(`  ${bill ? bill.billNumber : "no bill fit"}`);
      if (bill) resolved.push({ bill, story: mention.story });
      else
        skips.push({
          reason: "unresolved",
          story: mention.story,
          detail: "no bill fit the story",
        });
    } catch (error) {
      skips.push({
        reason: "unresolved",
        story: mention.story,
        detail: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const ranked = groupAndRank(resolved);
  const stored = await deps.existing(ranked);
  const picks: ScoutedBill[] = [];
  for (const bill of ranked) {
    if (stored.has(key(bill))) skips.push({ reason: "exists", bill });
    else if (isCeremonial(bill.title))
      skips.push({ reason: "ceremonial", bill });
    else if (picks.length >= options.settings.maxNew)
      skips.push({ reason: "over the limit", bill });
    else if (
      bill.kind === "federal" &&
      !(await deps.sources.federalHasText(bill))
    )
      skips.push({ reason: "waiting on text", bill });
    else picks.push(bill);
  }
  return {
    articles: articles.length,
    stories: stories.length,
    mentions: mentions.length,
    picks,
    skips,
  };
}

/**
 * Stories that write the bill's number come first, then the most widely
 * reported, so a spent Open States budget costs the weakest stories.
 */
export function resolutionOrder(
  mentions: readonly BillMention[],
): BillMention[] {
  return [...mentions].sort(
    (a, b) =>
      Number(b.identifier !== null) - Number(a.identifier !== null) ||
      b.story.alsoReportedBy.length - a.story.alsoReportedBy.length,
  );
}

/** A written identifier is looked up once however many stories carry it. */
function resolveOnce(
  mention: BillMention,
  deps: ScoutDeps,
  now: Date,
  lookups: Map<string, Promise<BillRecord | null>>,
): Promise<BillRecord | null> {
  const written = mention.identifier;
  const lookup = () =>
    resolveMention(mention, {
      sources: deps.sources,
      now,
      confirm: (target, candidates) =>
        confirmBill(target, candidates, deps.models),
    });
  if (!written) return lookup();
  const cacheKey = `${mention.jurisdiction}|${written.kind === "federal" ? `${written.billType}${written.number}` : written.identifier}`;
  const known = lookups.get(cacheKey);
  if (known) return known;
  const started = lookup();
  lookups.set(cacheKey, started);
  return started;
}

export interface IngestGroup {
  label: string;
  bills: ScoutedBill[];
  run: () => Promise<void>;
}

/**
 * One group per federal congress and per state session, because each
 * scraper's targeted path takes one of those at a time.
 */
export function ingestGroups(picks: readonly ScoutedBill[]): IngestGroup[] {
  const groups = new Map<string, IngestGroup>();
  for (const bill of picks) {
    const label =
      bill.kind === "federal"
        ? `U.S. Congress ${bill.congress}`
        : `${bill.jurisdiction.toUpperCase()} session ${bill.session}`;
    const group = groups.get(label) ?? {
      label,
      bills: [],
      run: () => Promise.resolve(),
    };
    group.bills.push(bill);
    groups.set(label, group);
  }
  return [...groups.values()].map((group) => {
    const [first] = group.bills;
    const names = group.bills.map((bill) =>
      bill.kind === "federal" ? bill.billNumber : bill.identifier,
    );
    return {
      ...group,
      run: () =>
        first?.kind === "federal"
          ? scrapeFederal(names, first.congress)
          : scrapeState(names, first!.jurisdiction, first!.session),
    };
  });
}

export interface IngestResult {
  label: string;
  bills: number;
  error?: string;
}

/** Ingest each group; a failed group is recorded and the others still run. */
export async function ingestPicks(
  groups: readonly IngestGroup[],
): Promise<IngestResult[]> {
  const results: IngestResult[] = [];
  for (const group of groups) {
    try {
      await group.run();
      results.push({ label: group.label, bills: group.bills.length });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error(`${group.label} failed: ${message}`);
      results.push({
        label: group.label,
        bills: group.bills.length,
        error: message,
      });
    }
  }
  return results;
}

/** The run fails only when it tried something and nothing worked. */
export function allGroupsFailed(results: readonly IngestResult[]): boolean {
  return results.length > 0 && results.every((result) => result.error);
}
