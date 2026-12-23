import type { CaseCandidate } from "../court-scout/candidates.js";
import type { StructuredLlmCandidate } from "../utils/ai/provider.js";
import type { ExtractedLead } from "./extract.js";
import type { UnmatchedLead } from "./lead.js";
import type { MatchCandidate } from "./match.js";
import type { NewsArticle } from "./news-feed.js";
import { aggregateCandidates } from "../court-scout/candidates.js";
import { wholeNumberSetting } from "../court-scout/run.js";
import {
  listWatches,
  newsWatchesAddedSince,
  noticeGroupsSince,
} from "../scrapers/federal-courts-store.js";
import { getLocalStructuredLlm } from "../utils/ai/provider.js";
import { createLogger } from "../utils/log.js";
import { confirmMatch } from "./confirm.js";
import { extractLeads } from "./extract.js";
import {
  canMatchACaption,
  comparableName,
  declineKey,
  FeedCaseIndex,
} from "./match.js";
import {
  fetchNewsArticles,
  groupStories,
  headlineOverlap,
  SAME_HEADLINE_OVERLAP,
} from "./news-feed.js";
import {
  declineCases,
  expireLeads,
  insertLeads,
  knownArticles,
  matchLeadToCase,
  unmatchedLeads,
} from "./store.js";

const logger = createLogger("court-news-leads");
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A lead is compared with cases that had a notice this recently. Three days is
 * how long the feed table keeps a minor notice, so nothing older is complete.
 */
export const FEED_WINDOW_DAYS = 3;
/**
 * A new story is compared with the headlines of leads this recent, to catch
 * the same headline under another masthead. A search reaches back two days.
 */
const KNOWN_ARTICLE_DAYS = 4;
/**
 * How long one run may spend asking the model. Matching runs inside the
 * hourly feed job, before the watched cases' timelines are rebuilt; the
 * leads left over wait for the next run.
 */
export const MATCH_TIME_BUDGET_MS = 10 * 60 * 1000;

export interface NewsLeadSettings {
  /** New news watches per UTC day. */
  maxNew: number;
}

export function newsLeadSettings(
  environment: NodeJS.ProcessEnv = process.env,
): NewsLeadSettings {
  return {
    maxNew: wholeNumberSetting(
      environment,
      "COURT_NEWS_LEADS_MAX_NEW",
      10,
      1,
      100,
    ),
  };
}

/**
 * News leads run on the local model only: a search or an hourly match never
 * pays for a hosted one. Empty when no local model is configured.
 */
function localModels(): StructuredLlmCandidate[] {
  const local = getLocalStructuredLlm();
  if (!local)
    logger.warn("LOCAL_LLM_BASE_URL is not set; news leads skip the model");
  return local ? [local] : [];
}

export interface CollectResult {
  articles: number;
  stories: number;
  /** Stories no stored lead already covers; these went to the model. */
  fresh: number;
  leads: ExtractedLead[];
  stored: number;
}

/**
 * Search the news and keep the stories about a federal civil case. Without
 * `apply` it searches and reads but stores nothing. A story already stored is
 * not read again, so a rerun adds nothing.
 */
export async function collectLeads(options: {
  apply: boolean;
  now?: Date;
  models?: readonly StructuredLlmCandidate[];
  fetchArticles?: () => Promise<NewsArticle[]>;
}): Promise<CollectResult> {
  const now = options.now ?? new Date();
  const models = options.models ?? localModels();
  if (!models.length)
    return { articles: 0, stories: 0, fresh: 0, leads: [], stored: 0 };
  const articles = await (options.fetchArticles ?? fetchNewsArticles)();
  const stories = groupStories(articles);
  const known = await knownArticles(
    stories.map((story) => story.url),
    new Date(now.valueOf() - KNOWN_ARTICLE_DAYS * DAY_MS),
  );
  const knownUrls = new Set(known.map((article) => article.url));
  const fresh = stories.filter(
    (story) =>
      ![story, ...story.alsoReportedBy].some(({ url }) => knownUrls.has(url)) &&
      !known.some(
        ({ headline }) =>
          headlineOverlap(headline, story.headline) >= SAME_HEADLINE_OVERLAP,
      ),
  );
  logger.info(
    `${articles.length} headlines, ${stories.length} stories, ${fresh.length} not seen before`,
  );
  let read: ExtractedLead[] = [];
  try {
    if (fresh.length) read = await extractLeads(fresh, { models });
  } catch (error) {
    // The stories were not stored, so the next search reads them again.
    logger.warn(error instanceof Error ? error.message : String(error));
  }
  const leads = read.filter((lead) => canMatchACaption(lead.parties));
  if (read.length > leads.length)
    logger.info(
      `${read.length - leads.length} federal case stories name too little to find their case`,
    );
  const stored = options.apply ? await insertLeads(leads) : 0;
  return {
    articles: articles.length,
    stories: stories.length,
    fresh: fresh.length,
    leads,
    stored,
  };
}

export interface LeadMatch {
  lead: UnmatchedLead;
  feedCase: CaseCandidate;
  /** False when the case already had a watch, active or closed. */
  newWatch: boolean;
}

export interface MatchResult {
  expired: number;
  unmatched: number;
  matched: LeadMatch[];
  /** Leads whose candidates a model turned down, with the cases it was shown. */
  declined: { lead: UnmatchedLead; cases: CaseCandidate[] }[];
  slots: number;
}

/**
 * Match waiting leads to cases in the stored feed, and watch each matched
 * case. Without `apply` it reads and asks the model but writes nothing.
 *
 * Every step reads stored state, so a rerun or a run after a crash converges:
 * a matched lead is never matched again, a case name the model turned down is
 * never picked, and a case that already has a watch, closed ones included,
 * keeps it.
 */
export async function matchLeads(options: {
  apply: boolean;
  now?: Date;
  settings?: NewsLeadSettings;
  models?: readonly StructuredLlmCandidate[];
  timeBudgetMs?: number;
}): Promise<MatchResult> {
  const startedAt = performance.now();
  const timeBudgetMs = options.timeBudgetMs ?? MATCH_TIME_BUDGET_MS;
  const now = options.now ?? new Date();
  const settings = options.settings ?? newsLeadSettings();
  const result: MatchResult = {
    expired: options.apply ? await expireLeads(now) : 0,
    unmatched: 0,
    matched: [],
    declined: [],
    slots: 0,
  };
  const leads = await unmatchedLeads(now);
  result.unmatched = leads.length;
  if (!leads.length) return result;

  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  let slots = Math.max(
    0,
    settings.maxNew - (await newsWatchesAddedSince(today)),
  );
  result.slots = slots;
  const caseKey = (feedCase: { courtCode: string; caseNumber: string }) =>
    `${feedCase.courtCode} ${feedCase.caseNumber}`;
  const watched = new Set((await listWatches()).map(caseKey));
  const index = new FeedCaseIndex(
    aggregateCandidates(
      await noticeGroupsSince(
        new Date(now.valueOf() - FEED_WINDOW_DAYS * DAY_MS),
        { includeWatched: true },
      ),
    ),
  );

  let models = options.models;
  for (const lead of leads) {
    // With today's allowance used, a pick of an unwatched case could not be
    // kept, so the rest of the leads wait for tomorrow's.
    if (slots === 0) break;
    // The cases already turned down stay in the list, so the model sees a
    // new case beside the look-alikes it could not tell apart. It is asked
    // only when the list holds a name it has not turned down.
    const declined = new Set(lead.state.declinedCases);
    // Declines stored before one-side keys existed hold the full case name.
    const wasDeclined = (candidate: MatchCandidate) =>
      declined.has(declineKey(candidate)) ||
      declined.has(comparableName(candidate.feedCase.caption));
    const candidates = index.candidatesFor(lead.parties);
    if (candidates.every(wasDeclined)) continue;
    if (performance.now() - startedAt >= timeBudgetMs) {
      logger.info(
        "Out of time for matching; the remaining leads wait for the next run",
      );
      break;
    }
    models ??= localModels();
    if (!models.length) break;
    logger.info(
      `Asking which of ${candidates.length} case(s) is the story "${lead.headline}"`,
    );
    let chosen: CaseCandidate | null;
    try {
      chosen = await confirmMatch(lead, candidates, models);
      const pick = candidates.find(({ feedCase }) => feedCase === chosen);
      if (pick && wasDeclined(pick)) {
        logger.warn(
          `The model picked ${pick.feedCase.courtCode} ${pick.feedCase.caseNumber} "${pick.feedCase.caption}" for "${lead.headline}", a case name it already turned down for this story; the pick is dropped`,
        );
        chosen = null;
      }
    } catch (error) {
      // The models are down for every lead, not this one. The leads wait.
      logger.warn(error instanceof Error ? error.message : String(error));
      break;
    }
    if (!chosen) {
      const cases = candidates.map(({ feedCase }) => feedCase);
      if (options.apply) await declineCases(lead, candidates.map(declineKey));
      result.declined.push({ lead, cases });
      continue;
    }
    const newWatch = !watched.has(caseKey(chosen));
    if (options.apply && !(await matchLeadToCase(lead, chosen, now))) continue;
    if (newWatch) {
      slots--;
      watched.add(caseKey(chosen));
    }
    result.matched.push({ lead, feedCase: chosen, newWatch });
  }
  return result;
}
