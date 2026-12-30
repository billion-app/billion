import type { JobDefinition } from "./types.js";

/**
 * How many recently updated bills each daily refresh fetches. The generation
 * budget is the same number, so no fetched bill is ever turned away: these jobs
 * write with the local model, and a bill deferred by a smaller budget could fall
 * out of the window and never be stored.
 */
const CONGRESS_WINDOW = 80;
const STATE_WINDOW = 100;

/**
 * The jobs the supervisor knows how to run.
 *
 * These replace the hand-written runner scripts that lived in `~/.local/bin` on
 * big-mac. Each one names a script in the scraper's `dist/` and the arguments
 * it takes; the supervisor supplies serialisation, scheduling, backoff and
 * logging, so the job definitions stay declarative.
 */
export const jobs: readonly JobDefinition[] = [
  {
    id: "candidate-research-lt-governor-twice-daily",
    description:
      "Refresh the complete California Lieutenant Governor research race; revoke on source change or failure",
    script: "main.js",
    args: [
      "candidate-research",
      "--target",
      "ca-lieutenant-governor-2026",
      "--max-items",
      "1",
      "--concurrency",
      "1",
    ],
    env: { SCRAPER_MAX_NEW_ITEMS_PER_RUN: "0" },
    schedule: { kind: "manual" },
    priority: 17,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    id: "candidate-research-twice-daily",
    description:
      "Refresh one complete CA-17 research race; revoke on source change or failure",
    script: "main.js",
    args: ["candidate-research", "--max-items", "1", "--concurrency", "1"],
    env: { SCRAPER_MAX_NEW_ITEMS_PER_RUN: "0" },
    schedule: { kind: "manual" },
    priority: 17,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    id: "california-candidate-research-reconcile",
    description:
      "Research complete California races requested by address-matched ballots",
    script: "california-research.js",
    args: [
      "reconcile",
      "--snapshot",
      "latest",
      "--policy",
      "ca-california-candidate-research-2026-10-30-v2",
      "--include-pilot-races",
      "--apply",
      "--max-races",
      "48",
      "--max-candidates",
      "96",
      "--max-source-requests",
      "500",
      "--max-source-bytes",
      "250000000",
      "--max-model-calls",
      "192",
      "--max-input-tokens",
      "4000000",
      "--concurrency",
      "1",
    ],
    env: {
      SCRAPER_SEARCH_PROVIDER: "searxng",
      SCRAPER_FALLBACK_PRIORITY: "primary",
      SCRAPER_FALLBACK_MODEL: "gpt-6-luna",
      SCRAPER_FALLBACK_REASONING_EFFORT: "low",
      CANDIDATE_RESEARCH_REVIEW_MODEL: "gpt-6-astra",
    },
    // Manual while text generation stays off the Codex proxy: this job
    // requires it, so on a schedule it failed every 30 minutes doing nothing.
    schedule: { kind: "manual" },
    priority: 20,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    id: "congress-daily",
    description:
      "Refresh federal bills and retain 90 active days plus category leaders",
    script: "main.js",
    args: [
      "congress",
      "--recent",
      String(CONGRESS_WINDOW),
      "--retain",
      "50",
      "--retention-days",
      "90",
      "--concurrency",
      "4",
    ],
    schedule: { kind: "daily", hour: 3, minute: 15 },
    env: { SCRAPER_MAX_NEW_ITEMS_PER_RUN: String(CONGRESS_WINDOW) },
    priority: 0,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 24,
  },
  {
    id: "congress-floor",
    description:
      "Watch the House and Senate floor logs and bring in each measure they pass the same day",
    script: "main.js",
    args: ["congress-floor"],
    schedule: { kind: "interval", everyMinutes: 15 },
    env: { SCRAPER_MAX_NEW_ITEMS_PER_RUN: "3" },
    priority: 0,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  ...(["ca", "ma", "nc", "tx"] as const).map(
    (stateCode, index): JobDefinition => ({
      id: `open-states-${stateCode}-daily`,
      description: `Refresh ${stateCode.toUpperCase()} measures and retain 90 active days plus category leaders`,
      script: "main.js",
      args: [
        "open-states",
        "--recent",
        String(STATE_WINDOW),
        "--retain",
        "50",
        "--retention-days",
        "90",
        "--concurrency",
        "4",
      ],
      schedule: { kind: "daily", hour: 3, minute: 30 },
      env: {
        OPEN_STATES_STATES: stateCode,
        SCRAPER_MAX_NEW_ITEMS_PER_RUN: String(STATE_WINDOW),
      },
      priority: index + 1,
      idleTimeoutMinutes: 60,
      maxRuntimeHours: 24,
    }),
  ),
  {
    id: "legistar-daily",
    description: "Refresh San Jose local-government decisions",
    script: "main.js",
    args: ["legistar", "--concurrency", "2"],
    schedule: { kind: "daily", hour: 3, minute: 45 },
    priority: 4,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 24,
  },
  {
    id: "legistar-santaclara-daily",
    description: "Refresh Santa Clara local-government decisions",
    script: "main.js",
    args: ["legistar-santaclara", "--concurrency", "2"],
    schedule: { kind: "daily", hour: 4, minute: 0 },
    priority: 4,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 24,
  },
  {
    id: "bill-interest-daily",
    description:
      "Score missing or changed bills for interest, controversy, and attention",
    script: "bill-interest.js",
    args: ["--limit", "1000", "--concurrency", "4"],
    schedule: { kind: "daily", hour: 2, minute: 0 },
    priority: 0,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 24,
  },
  {
    id: "notify-followers-hourly",
    description: "Send opted-in bill updates and new executive-order alerts",
    script: "notify-followers.js",
    args: [],
    schedule: { kind: "interval", everyMinutes: 60 },
    priority: 8,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    id: "content-images-daily",
    description: "Generate illustrated header art for recent retained content",
    script: "content-images.js",
    args: [
      "--bill-limit",
      "80",
      "--other-limit",
      "20",
      "--concurrency",
      "1",
      "--drain",
    ],
    schedule: { kind: "daily", hour: 4, minute: 15 },
    priority: 6,
    idleTimeoutMinutes: 120,
    maxRuntimeHours: 12,
  },
  // The other registered scrapers. These used to ride along in a weekly
  // `main.js all` run; they are listed individually so that dropping the `all`
  // run does not silently stop them, and so each can be rescheduled or paused
  // without touching the others.
  //
  // Executive actions run daily because each new action is immediately
  // newsworthy even though the sources publish infrequently. White House RSS
  // runs first for same-day discovery; Federal Register follows as the durable
  // official record and skips documents the RSS feed already supplied.
  {
    id: "whitehouse-daily",
    description: "Executive orders and proclamations, same-day from the source",
    script: "main.js",
    args: ["whitehouse", "--concurrency", "2"],
    schedule: { kind: "daily", hour: 1, minute: 0 },
    priority: 4,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 12,
  },
  {
    id: "federalregister-daily",
    description: "Executive orders and presidential documents",
    script: "main.js",
    args: ["federalregister", "--concurrency", "2"],
    schedule: { kind: "daily", hour: 1, minute: 30 },
    priority: 5,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 24,
  },
  {
    id: "scotus-daily",
    description:
      "Refresh Supreme Court opinions, emergency order opinions, and cases the Court has agreed to hear",
    script: "main.js",
    args: ["scotus", "--max-items", "20", "--concurrency", "1"],
    env: { SCRAPER_MAX_NEW_ITEMS_PER_RUN: "5" },
    schedule: { kind: "daily", hour: 1, minute: 45 },
    priority: 5,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 12,
  },
  {
    id: "ecourt-records-daily",
    description:
      "Refresh publicly indexed criminal case dockets from eCourt Records",
    script: "main.js",
    args: ["ecourt-records", "--max-items", "5", "--concurrency", "1"],
    env: { SCRAPER_MAX_NEW_ITEMS_PER_RUN: "2" },
    // Manual since ecourtrecords.org started answering every client with
    // "Site temporarily unavailable" (HTTP 503) on 2026-10-02. Put it back on
    // its 02:15 schedule once the site serves pages again.
    schedule: { kind: "manual" },
    priority: 20,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    // Hourly because each court feed only reaches back about 20 hours; a
    // missed day is a hole in every watched case's timeline.
    id: "federal-courts-hourly",
    description:
      "Read federal court filing feeds, watch the cases in the news they show, and refresh the watched cases' timelines",
    script: "main.js",
    args: ["federal-courts"],
    schedule: { kind: "interval", everyMinutes: 60 },
    priority: 5,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    // After the overnight feed reads have filled court_feed_entry. The next
    // hourly run builds a timeline for each case this adds.
    id: "court-watch-scout-daily",
    description:
      "Watch the federal cases readers would most want to follow, and stop watching scout-picked cases that went quiet",
    script: "court-watch-scout.js",
    args: ["--apply", "--yes"],
    schedule: { kind: "daily", hour: 6, minute: 30 },
    priority: 5,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    // Twice a day keeps every story inside the search's two-day reach even
    // when a run is missed. Matching also runs in federal-courts-hourly, so a
    // lead stored here is matched within the hour of its case's next filing.
    id: "court-news-leads",
    description:
      "Find federal lawsuits in the news and watch each one the court feeds show",
    script: "court-news-leads.js",
    args: ["--apply", "--yes"],
    schedule: { kind: "interval", everyMinutes: 720 },
    priority: 5,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    // Reading a week of headlines takes the local model about 20 minutes and
    // each ingested bill 5 to 10, so a full run of ten is about two hours. The
    // idle limit covers one slow bill; the weekly cadence matches the week
    // the search reaches back.
    id: "bill-news-scout",
    description:
      "Find bills the news is talking about that Billion does not hold, and add up to ten",
    script: "bill-news-scout.js",
    args: ["--apply", "--yes"],
    schedule: { kind: "weekly", weekday: 2, hour: 9, minute: 0 },
    priority: 13,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 12,
  },
  {
    id: "scc-cvig-weekly",
    description: "Santa Clara County voter information guide",
    script: "main.js",
    args: ["scc-cvig", "--concurrency", "2"],
    schedule: { kind: "weekly", weekday: 0, hour: 3, minute: 15 },
    priority: 11,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 24,
  },
  {
    id: "ca-sos-weekly",
    description: "California Secretary of State candidate statements",
    script: "main.js",
    args: ["ca-sos-statements", "--concurrency", "2"],
    schedule: { kind: "weekly", weekday: 0, hour: 3, minute: 15 },
    priority: 12,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 24,
  },
  {
    id: "trillion-propositions-daily",
    description:
      "Keep a quote-verified Trillion debate for every proposition in the California guide",
    script: "trillion-propositions.js",
    // Unchanged propositions reuse their stored graph without a model call, so
    // most days this only re-fetches sources. Each new or changed graph costs
    // two calls; the budget bounds a day when many sources change at once.
    args: ["--max-model-calls", "48"],
    env: {
      CA_GUIDE_ELECTION_DATE: "2026-11-03",
      // The prompt was tuned on this model through the host's Codex proxy, which
      // big-mac already uses as its primary provider (SCRAPER_FALLBACK_PRIORITY).
      SCRAPER_FALLBACK_MODEL: "gpt-6.1-sol",
      // gpt-6.1-sol rejects the host default of "none".
      SCRAPER_FALLBACK_REASONING_EFFORT: "medium",
    },
    // Before the guide job, which fingerprints the sources of newly stored
    // graphs so readers can see them the same morning.
    schedule: { kind: "daily", hour: 4, minute: 0 },
    priority: 13,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    id: "ca-official-guide-daily",
    description: "Refresh the November 2026 official California ballot guide",
    script: "main.js",
    args: ["ca-official-guide"],
    env: { CA_GUIDE_ELECTION_DATE: "2026-11-03" },
    schedule: { kind: "daily", hour: 4, minute: 30 },
    priority: 13,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    id: "ca-regional-measures-daily",
    description: "Refresh the official November 2026 regional transit measure",
    script: "main.js",
    args: ["ca-regional-measures", "--max-items", "1", "--concurrency", "1"],
    env: { SCRAPER_MAX_NEW_ITEMS_PER_RUN: "0" },
    schedule: { kind: "daily", hour: 4, minute: 35 },
    priority: 14,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    id: "ca-election-polling-daily",
    description: "Refresh PPIC November 2026 California statewide polling",
    script: "main.js",
    args: ["ca-election-polling", "--max-items", "4", "--concurrency", "1"],
    env: { SCRAPER_MAX_NEW_ITEMS_PER_RUN: "0" },
    schedule: { kind: "daily", hour: 4, minute: 40 },
    priority: 14,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    id: "ca-election-logistics-daily",
    description:
      "Refresh official California election dates and voting guidance",
    script: "main.js",
    args: ["ca-election-logistics", "--max-items", "4"],
    schedule: { kind: "daily", hour: 4, minute: 45 },
    priority: 14,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    id: "santa-cruz-locations-daily",
    description: "Refresh published Santa Cruz November 2026 vote centers",
    script: "main.js",
    args: ["santa-cruz-locations", "--max-items", "1"],
    env: {
      SANTA_CRUZ_ELECTION_DATE: "2026-11-03",
      SANTA_CRUZ_ELECTION_PAGE_URL:
        "https://votescount.santacruzcountyca.gov/Home/Elections/November3,2026CaliforniaGeneralElection.aspx",
    },
    schedule: { kind: "daily", hour: 5, minute: 0 },
    priority: 15,
    idleTimeoutMinutes: 30,
    maxRuntimeHours: 12,
  },
  {
    id: "open-states-targeted",
    description:
      "Import an explicit state/session bill manifest without advancing the cursor",
    script: "main.js",
    // Resolved from the validated state-directory manifest before spawning.
    args: [],
    schedule: { kind: "manual" },
    priority: 17,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 72,
  },
  //
  // There is deliberately no scheduled archive backfill. The `scraper_cursor`
  // walk starts near the beginning of the congress, so an unattended job would
  // grind through ~17,000 measures paying for a brief, a dual-lens research
  // loop on each one it enriched. The daily job above keeps
  // *active* legislation current, which is what a news feed needs.
  //
  // The retro jobs are manual for the same reason: each is bounded by how much
  // unenriched content exists, which is currently most of the archive. Filling
  // that in is a deliberate, supervised spend, not something a scheduler starts
  // on its own at 3am.
  {
    id: "backfill-descriptions",
    description: "Fill in the card gist for bills stored without one",
    script: "backfill-bill-descriptions.js",
    // Prefers a real congress.gov summary if one has been published since the
    // bill was stored, and only falls back to generating one — so most of this
    // is fetching, not inference, and it is the cheapest of the backfills.
    //
    // Exists for rows written before a bill had to be complete to be stored at
    // all. Nothing produces description-less bills any more; this drains the
    // ones that already exist.
    args: ["--concurrency", "4", "--apply", "--yes"],
    schedule: { kind: "manual" },
    // Ahead of the other backfills: a blank gist is the most visible defect of
    // the three, and the cheapest to repair.
    priority: 19,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 24,
  },
  {
    id: "court-image-smoke",
    description: "Generate and review one real Supreme Court header image",
    script: "content-images.js",
    args: [
      "--type",
      "court_case",
      "--bill-limit",
      "0",
      "--other-limit",
      "1",
      "--concurrency",
      "1",
    ],
    schedule: { kind: "manual" },
    priority: 17,
    idleTimeoutMinutes: 120,
    maxRuntimeHours: 12,
  },
  {
    id: "backfill-content-images",
    description: "Generate illustrated header art for all retained content",
    script: "content-images.js",
    // A generous ceiling drains the current retained corpus in one durable
    // supervisor run. The query selects only missing or style-stale rows, so
    // rerunning this job after completion is a cheap no-op.
    args: [
      "--bill-limit",
      "1000",
      "--drain",
      "--other-limit",
      "1000",
      "--concurrency",
      "1",
    ],
    schedule: { kind: "manual" },
    priority: 18,
    idleTimeoutMinutes: 120,
    maxRuntimeHours: 72,
  },
  {
    id: "retro-briefs",
    description: "Generate structured briefs for content missing one",
    script: "retroactive-briefs.js",
    // The limit is a ceiling on candidates, not a target: the script selects
    // only bills whose brief is missing or stale, so a generous number costs
    // nothing once the backlog is drained. It was 200 against a backlog of 794,
    // which meant four manual triggers to finish one job — and no record of how
    // many passes were left.
    args: ["--limit", "1000", "--concurrency", "4"],
    schedule: { kind: "manual" },
    priority: 20,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 72,
  },
  {
    id: "backfill-brief-quotes",
    description: "Add source quotes to stored bill briefs that have none",
    script: "backfill-brief-quotes.js",
    // One model call per brief, on briefs that already exist: nothing a reader
    // sees changes except that a change gains the bill's own words.
    args: ["--limit", "1500", "--concurrency", "2", "--apply"],
    schedule: { kind: "manual" },
    priority: 20,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 72,
  },
  {
    id: "backfill-court-briefs",
    description: "Generate structured briefs for historical court cases",
    script: "reprocess-content.js",
    // This is deliberately brief-only: court perspectives and header artwork
    // have their own backfills and should not make a factual-brief repair fail.
    args: [
      "--type",
      "court_case",
      "--mode",
      "missing",
      "--limit",
      "1000",
      "--assets",
      "briefs",
      "--concurrency",
      "2",
      "--apply",
      "--yes",
    ],
    schedule: { kind: "manual" },
    priority: 20,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 72,
  },
  {
    id: "retro-lenses",
    description: "Generate dual-lens perspectives for content missing one",
    script: "retroactive-lenses.js",
    // The limit is a ceiling on candidates, not a target: the script selects
    // only content whose lens is missing or stale, so a generous number costs
    // nothing once the backlog is drained. It was 200 against a backlog of 731
    // (625 bills, 81 government items, 25 court cases), which meant four
    // triggers to finish one job and no record of how many passes were left —
    // the same trap 6a0d8ed fixed for retro-briefs.
    args: ["--type", "all", "--limit", "1000", "--concurrency", "4"],
    schedule: { kind: "manual" },
    priority: 21,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 72,
  },
  {
    id: "change-images",
    description: "Generate photographs for brief changes that warrant one",
    script: "change-images.js",
    // Bounded by the brief backlog rather than the archive: it only considers
    // changes inside briefs that already exist. Generation is local FLUX only,
    // so a long run costs GPU time and no money. ~35s per image at 1024x576,
    // and most changes are correctly decided to need no image at all.
    args: ["--limit", "2000", "--concurrency", "1"],
    schedule: { kind: "manual" },
    priority: 32,
    // A single image can take a minute on a cold pipeline; the default idle
    // timeout would kill a healthy run between two slow generations.
    idleTimeoutMinutes: 120,
    maxRuntimeHours: 72,
  },
  {
    id: "reprocess-bare",
    description: "Fill in bills left without required text or briefs",
    script: "reprocess-content.js",
    // `--mode missing` selects only rows whose derived assets are actually
    // incomplete, so a run costs nothing once there is nothing left to fix.
    // Deliberately no `--limit`: the selection is already the bound, and a
    // limit would silently leave a remainder that nothing tracks.
    //
    // `--apply` and `--yes` are required for it to write at all; without them
    // the command is read-only, which would make this job a slow no-op.
    args: [
      "--type",
      "bill",
      "--mode",
      "missing",
      "--concurrency",
      "3",
      "--apply",
      "--yes",
    ],
    // Manual, and it should stay manual. Unlike the retro jobs this one can
    // rewrite assets across the whole archive if the selection policy widens,
    // so it wants a human deciding when it runs.
    schedule: { kind: "manual" },
    priority: 31,
    idleTimeoutMinutes: 60,
    maxRuntimeHours: 72,
  },
];

export function findJob(jobId: string): JobDefinition | undefined {
  return jobs.find((job) => job.id === jobId);
}
