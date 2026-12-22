import { isDeepStrictEqual } from "node:util";
import pLimit from "p-limit";

import type { Scraper } from "../utils/types.js";
import type { FederalCourt } from "./federal-courts-registry.js";
import { matchLeads } from "../court-news/run.js";
import { upsertContent } from "../utils/db/operations.js";
import { createLogger } from "../utils/log.js";
import { buildWatchedCase } from "./federal-courts-case.js";
import { fetchCourtFeed } from "./federal-courts-feed.js";
import { FEDERAL_COURTS, federalCourt } from "./federal-courts-registry.js";
import {
  listWatches,
  pruneFeedEntries,
  storedFeedItems,
  storedWatchedCase,
  storeFeedItems,
} from "./federal-courts-store.js";
import { federalCourtsConfig } from "./federal-courts.config.js";

const logger = createLogger("Federal courts");

// Each court is its own host, so reading several at once loads no one server.
const FEED_CONCURRENCY = 6;
/**
 * A feed covers about 20 hours and the job runs hourly, so a court that fails
 * one read loses nothing: the next read still holds its notices. The run fails
 * only when enough courts fail to suggest the problem is ours or system-wide.
 */
const MAX_FAILED_FEED_SHARE = 0.25;

/** Read each court's feed and store its notices. Returns the courts that failed. */
export async function ingestCourtFeeds(
  courts: readonly FederalCourt[],
  dependencies = { fetch: fetchCourtFeed, store: storeFeedItems },
): Promise<string[]> {
  const limit = pLimit(FEED_CONCURRENCY);
  const failed: string[] = [];
  const storedByCourt = await Promise.all(
    courts.map((court) =>
      limit(async () => {
        try {
          const feed = await dependencies.fetch(court);
          if (feed.unreadable)
            logger.warn(
              `${court.code}: skipped ${feed.unreadable} unreadable feed item(s)`,
            );
          return await dependencies.store(feed.items);
        } catch (error) {
          failed.push(court.code);
          logger.warn(
            `${court.code}: feed not read (${error instanceof Error ? error.message : String(error)})`,
          );
          return 0;
        }
      }),
    ),
  );
  const stored = storedByCourt.reduce((sum, count) => sum + count, 0);
  logger.info(
    `Read ${courts.length - failed.length} of ${courts.length} court feeds; ${stored} new notice(s)`,
  );
  return failed;
}

/**
 * Bring every actively watched case's `court_case` in line with its stored
 * notices. It compares against what is stored, not against what this run
 * fetched, so a run that died between storing and writing is finished by the
 * next one.
 */
export async function materializeWatchedCases(
  write: typeof upsertContent = upsertContent,
): Promise<void> {
  for (const watch of await listWatches("active")) {
    const court = federalCourt(watch.courtCode);
    if (!court) {
      logger.warn(
        `Watched case ${watch.caseNumber} names unregistered court ${watch.courtCode}`,
      );
      continue;
    }
    const data = buildWatchedCase(
      court,
      watch.caseNumber,
      await storedFeedItems(watch.courtCode, watch.caseNumber),
    );
    if (!data) {
      logger.info(
        `Watched case ${watch.courtCode} ${watch.caseNumber} has no stored notices yet: the case is quiet, or the feed writes its docket number differently`,
      );
      continue;
    }
    // A row written before steps were stored has the same text and no timeline.
    const stored = await storedWatchedCase(court.name, watch.caseNumber);
    if (
      stored &&
      stored.fullText === data.fullText &&
      isDeepStrictEqual(stored.timeline, data.timeline)
    )
      continue;
    const outcome = await write({ type: "court_case", data });
    if (outcome.status === "written")
      logger.success(
        `Updated ${court.code} ${watch.caseNumber}: ${data.title}`,
      );
    else
      logger.warn(
        `${court.code} ${watch.caseNumber} ${outcome.status}: ${outcome.reason}`,
      );
  }
}

/**
 * Watch the cases in the news that the feed has just shown. It runs here, on
 * every read, so a story's case is watched within the hour of its next filing
 * and gets its timeline in the same run. A failure must not cost the feed
 * read: the leads are still there next hour.
 */
async function matchNewsLeads(): Promise<void> {
  try {
    const { matched } = await matchLeads({ apply: true });
    for (const { lead, feedCase, newWatch } of matched)
      logger.success(
        `${newWatch ? "Watching" : "Already watching"} ${feedCase.courtCode} ${feedCase.caseNumber} (${feedCase.caption}) from the news: ${lead.headline}`,
      );
  } catch (error) {
    logger.warn(
      `News leads not matched (${error instanceof Error ? error.message : String(error)})`,
    );
  }
}

export const federalCourts: Scraper = {
  ...federalCourtsConfig,
  scrape: async (options) => {
    const maxCourts =
      options?.maxItems ??
      Number(process.env.FEDERAL_COURTS_MAX_ITEMS || FEDERAL_COURTS.length);
    if (!Number.isInteger(maxCourts) || maxCourts < 1)
      throw new Error("Federal courts maxItems must be a positive integer");
    const courts = FEDERAL_COURTS.slice(0, maxCourts);
    const failed = await ingestCourtFeeds(courts);
    const pruned = await pruneFeedEntries();
    if (pruned) logger.info(`Pruned ${pruned} notice(s) past their window`);
    await matchNewsLeads();
    await materializeWatchedCases();
    if (failed.length > courts.length * MAX_FAILED_FEED_SHARE)
      throw new Error(
        `${failed.length} of ${courts.length} court feeds failed: ${failed.join(", ")}`,
      );
  },
};
