import type { CourtWatchRow } from "../scrapers/federal-courts-store.js";
import type { StructuredLlmCandidate } from "../utils/ai/provider.js";
import type { ScoredCase } from "./score.js";
import {
  activeScoutWatches,
  addScoutWatch,
  closeWatch,
  scoutWatchesAddedSince,
  unwatchedNoticeGroups,
} from "../scrapers/federal-courts-store.js";
import { createLogger } from "../utils/log.js";
import { aggregateCandidates } from "./candidates.js";
import { prefilterCandidates } from "./prefilter.js";
import { scoreCandidates } from "./score.js";

const logger = createLogger("court-watch-scout");
const DAY_MS = 24 * 60 * 60 * 1000;

/** Notices from this many days back make a case a candidate. */
export const ACTIVITY_DAYS = 7;
/** A scout watch with no stored notice for this long is closed. */
export const QUIET_DAYS = 60;

export interface ScoutSettings {
  /** A case scoring below this is never watched. */
  minScore: number;
  /** New scout watches per UTC day. */
  maxNew: number;
}

function integer(
  environment: NodeJS.ProcessEnv,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = environment[key]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`${key} must be a whole number from ${min} to ${max}`);
  return value;
}

export function scoutSettings(
  environment: NodeJS.ProcessEnv = process.env,
): ScoutSettings {
  return {
    minScore: integer(environment, "COURT_WATCH_SCOUT_MIN_SCORE", 75, 0, 100),
    maxNew: integer(environment, "COURT_WATCH_SCOUT_MAX_NEW", 5, 1, 100),
  };
}

/** Highest score first; a major step and a fresher notice break ties. */
export function rankScored(scored: readonly ScoredCase[]): ScoredCase[] {
  return [...scored].sort(
    (a, b) =>
      b.publicInterest - a.publicInterest ||
      Number(b.candidate.hasMajorStep) - Number(a.candidate.hasMajorStep) ||
      b.candidate.latestAt.valueOf() - a.candidate.latestAt.valueOf() ||
      a.candidate.caseNumber.localeCompare(b.candidate.caseNumber),
  );
}

export function selectWatches(
  scored: readonly ScoredCase[],
  { minScore, slots }: { minScore: number; slots: number },
): ScoredCase[] {
  return rankScored(scored)
    .filter((entry) => entry.publicInterest >= minScore)
    .slice(0, Math.max(0, slots));
}

/** Scout watches whose case has been quiet, or never stored a notice, for too long. */
export function quietScoutWatches<
  T extends Pick<CourtWatchRow, "createdAt"> & { lastNoticeAt: Date | null },
>(watches: readonly T[], now: Date): T[] {
  const cutoff = now.valueOf() - QUIET_DAYS * DAY_MS;
  return watches.filter(
    (watch) => (watch.lastNoticeAt ?? watch.createdAt).valueOf() < cutoff,
  );
}

export interface ScoutResult {
  closed: { courtCode: string; caseNumber: string; caption: string }[];
  /** Everything the model scored, best first. */
  ranked: ScoredCase[];
  /** The ones past the threshold and inside the day's allowance. */
  picked: ScoredCase[];
  candidates: number;
  passedPrefilter: number;
  slots: number;
}

/**
 * One scout pass. Without `apply` it reads and scores but writes nothing.
 * Scoring is skipped when today's allowance is already used, so a rerun costs
 * nothing and adds nothing.
 */
export async function runScout(options: {
  apply: boolean;
  now?: Date;
  settings?: ScoutSettings;
  models?: readonly StructuredLlmCandidate[];
}): Promise<ScoutResult> {
  const now = options.now ?? new Date();
  const settings = options.settings ?? scoutSettings();

  const quiet = quietScoutWatches(await activeScoutWatches(), now);
  for (const watch of quiet) {
    if (options.apply) await closeWatch(watch.courtCode, watch.caseNumber);
  }
  const closed = quiet.map(({ courtCode, caseNumber, caption }) => ({
    courtCode,
    caseNumber,
    caption,
  }));

  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const slots = Math.max(
    0,
    settings.maxNew - (await scoutWatchesAddedSince(today)),
  );
  const empty = {
    closed,
    ranked: [],
    picked: [],
    candidates: 0,
    passedPrefilter: 0,
    slots,
  };
  if (slots === 0) {
    logger.info("Today's allowance of new watches is already used");
    return empty;
  }

  const candidates = aggregateCandidates(
    await unwatchedNoticeGroups(
      new Date(now.valueOf() - ACTIVITY_DAYS * DAY_MS),
    ),
  );
  const { kept, dropped, cut } = prefilterCandidates(candidates);
  logger.info(
    `${candidates.length} cases with recent notices; ${kept.length} go to the model (${cut} cut by the limit; dropped: ${
      [...dropped].map(([why, n]) => `${why} ${n}`).join(", ") || "none"
    })`,
  );
  if (!kept.length) return { ...empty, candidates: candidates.length };

  const ranked = rankScored(
    await scoreCandidates(kept, { models: options.models }),
  );
  const picked = selectWatches(ranked, {
    minScore: settings.minScore,
    slots,
  });
  if (options.apply) {
    for (const { candidate, reason } of picked) {
      await addScoutWatch({
        courtCode: candidate.courtCode,
        caseNumber: candidate.caseNumber,
        caption: candidate.caption,
        reason,
      });
    }
  }
  return {
    closed,
    ranked,
    picked,
    candidates: candidates.length,
    passedPrefilter: kept.length,
    slots,
  };
}
