# @acme/supervisor

Runs the Billion scrapers on `big-mac`, one job at a time.

## Why this exists

The scrapers used to be driven by four near-identical zsh scripts in
`~/.local/bin` on the host, started by hand over SSH. On 2026-07-28 three
backfills died the moment the SSH session that launched them closed — one had
logged a single header line and no iterations. Nothing noticed, and the archive
drain those jobs existed to perform did not happen.

Three properties follow from that, and they are what this app is for:

- **Jobs outlive the shell that started them.** launchd owns the supervisor
  (`KeepAlive`), the supervisor owns the jobs. Closing a terminal changes
  nothing; so does a reboot.
- **Only one job runs at a time, structurally.** Each old script re-implemented
  `docker container inspect <other-job>` to avoid overlap, which was O(n²) in
  scripts and silently wrong for any job nobody remembered to add. There is now
  one runner and one queue.
- **Scheduling is code.** Intervals, priorities, timeouts, budgets and backoff
  live in `src/config.ts`, get typechecked, and are covered by tests — instead
  of being encoded in `sleep` calls and `grep` on another process's stdout.

## Jobs

Defined in `src/config.ts`. Each names a script in the scraper's `dist/` and
the arguments it takes; the supervisor supplies everything else.

After content ingestion or repair, the supervisor queues `content-images-daily`
as a follow-up. This includes federal/state bills, targeted import batches,
presidential documents, and content/description repairs. Ballot and candidate
cache scrapers do not need header artwork. Partially failed imports also trigger
the pass because they may have saved rows before failing.

The follow-up uses persisted job timestamps: any content run newer than the last
successful image pass needs another pass. It survives supervisor restarts and
repeats for later import batches. Failed image passes preserve the previous
success timestamp and retry with backoff. The daily schedule remains as a
fallback for content inserted outside the supervisor.

The scheduled and backfill image jobs use `--drain`: their limits are batch
sizes, and they repeat until no missing or stale images remain. A failed batch
exits with an error instead of retrying the same failed candidates in a tight
loop. The manual `court-image-smoke` job deliberately processes at most one
court candidate and stops. Direct CLI imports should be followed by
`pnpm --filter @acme/scraper content-images --drain`. Without `--drain`, the CLI
processes one batch. Image generation runs serially with ingestion and may wait
behind higher-priority scheduled jobs.

Every production image job keeps suitability review enabled. With
`SCRAPER_IMAGE_PROVIDER=codex`, the OAuth proxy generates artwork with
`gpt-image-2` and its Responses text model reviews both app crops. Generation
falls back to local FLUX on transport failure; review falls back to the local
multimodal model and then DeepSeek. The default local image mode retains local
FLUX and local-first review. The reviewer inspects the
wide article-header and square browse-card crops, allows one feedback-guided
regeneration, and records an exhausted rejection so later drains skip it.
`--skip-review` remains available as an explicit manual outage mode, but no
supervisor job uses it.

| id                                           | schedule          | notes                                                                                                                                      |
| -------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `candidate-research-twice-daily`             | manual            | Legacy complete CA-17 collector; automatic research uses ballot demand                                                                     |
| `candidate-research-lt-governor-twice-daily` | manual            | Legacy Lieutenant Governor collector; automatic research uses ballot demand                                                                |
| `congress-daily`                             | daily 03:15 local | Refreshes federal bills and applies the 90-day editorial retention policy                                                                  |
| `congress-floor`                             | every 15 minutes  | Reads the House and Senate floor logs and brings in each measure they pass the same day; three generation slots                            |
| `open-states-{ca,ma,nc,tx}-daily`            | daily 03:30 local | Refreshes state measures and applies the same retention policy                                                                             |
| `bill-interest-daily`                        | daily 02:00 local | Scores missing or changed bills for interest, controversy, and outside attention                                                           |
| `whitehouse-daily`                           | daily 01:00 local | Reads presidential actions directly from the White House RSS feed                                                                          |
| `federalregister-daily`                      | daily 01:30 local | Refreshes executive orders and presidential documents                                                                                      |
| `scotus-daily`                               | daily 01:45 local | Reads 20 recent Court rulings, every stored case still waiting for a ruling, and up to 20 new granted cases; five generation slots per run |
| `ecourt-records-daily`                       | manual            | Up to five Massachusetts dockets; manual while the site returns 503 since Oct 2                                                            |
| `federal-courts-hourly`                      | every 60 minutes  | Reads federal court filing feeds, matches news leads and refreshes watched timelines                                                       |
| `court-watch-scout-daily`                    | daily 06:30 local | Watches up to five newly active federal cases a day; closes quiet scout and news watches                                                   |
| `court-news-leads`                           | every 720 minutes | Finds federal lawsuits in the news; up to ten matched cases a day are watched                                                              |
| `bill-news-scout`                            | Tuesdays 09:00    | Finds bills in the news that Billion does not hold and adds up to ten, using only free and local sources                                   |
| `content-images-daily`                       | daily 04:15 local | Generates illustrated Storage-backed header art for recent retained content                                                                |
| `notify-followers-hourly`                    | every 60 minutes  | Sends saved-bill updates and opted-in new-bill and executive-order alerts                                                                  |
| `court-image-smoke`                          | manual            | Generates and reviews at most one real court-case image for production verification                                                        |
| `backfill-content-images`                    | manual            | Drains missing or style-stale header art across all retained content                                                                       |
| `scc-cvig-weekly`                            | Sundays 03:15     | Santa Clara County voter guide                                                                                                             |
| `ca-regional-measures-daily`                 | daily 04:35 local | Refreshes one official regional measure with zero generation budget                                                                        |
| `ca-official-guide-daily`                    | daily 04:30 local | Date-scoped California official guide                                                                                                      |
| `ca-election-logistics-daily`                | daily 04:45 local | Official statewide election dates and guidance                                                                                             |
| `santa-cruz-locations-daily`                 | daily 05:00 local | Published Santa Cruz vote centers for the configured election                                                                              |
| `ca-sos-weekly`                              | Sundays 03:15     | California SoS candidate statements                                                                                                        |
| `retro-briefs`                               | manual            | Fills in missing structured briefs                                                                                                         |
| `backfill-brief-quotes`                      | manual            | Adds source quotes to stored bill briefs that have none                                                                                    |
| `backfill-court-briefs`                      | manual            | Fills historical court briefs without regenerating perspectives or imagery                                                                 |
| `retro-lenses`                               | manual            | Fills in missing dual-lens perspectives                                                                                                    |

The federal and state daily jobs are the point of the whole arrangement: the
app is a news feed, so a bill whose status changed today matters more than one
introduced in early 2025 that nothing has touched since. They re-read the head
of their update feeds every day and do not use `scraper_cursor` at all. State
jobs are isolated so an upstream failure in one jurisdiction cannot prevent the
other states from refreshing.

Know the tradeoff: these cover the _head_ of each feed, not all of it. Roughly
250 House bills are updated upstream per day, so an 80-bill window sees the most
recent activity rather than every change. Widen a window by raising `--recent`.

There is deliberately **no scheduled archive backfill**. The cursor walk starts
near the beginning of the congress (~17,000 measures), and each bill it enriches
pays for a brief and a dual-lens research loop. The retro jobs are
manual for the same reason — filling in the archive is a supervised spend, not
something a scheduler starts at 3am.

The three weekly scrapers are listed individually rather than as one `main.js
all` run, so that dropping `all` (which would drag the cursor walk back in)
cannot silently stop them.

Retention keeps bills with legislative activity in the past 90 days, every bill
saved by a user, the 50 most saved bills, the 50 highest controversy scores, and
the 50 bills with the strongest evidence of outside discussion. Those category
lists are global and deduplicated. Ranking and deletion happen inside PostgreSQL
and return only aggregate counts, so retention does not download candidate rows
from Supabase. The LLM scores are cached by bill content hash; changed bills stop
qualifying on a stale score until the daily scorer reassesses them. Unscored or
stale bills are protected, so an LLM outage delays pruning instead of deleting
unjudged candidates.
The manual `prune-bills` command remains available as a read-only-by-default
repair tool. PostgreSQL autovacuum makes freed space reusable; reported physical
disk size may not fall immediately after deletion.

A job that has never run fires immediately if it is interval-based, and waits
for its next occurrence if it is on a calendar schedule — deploying at 4pm must
not kick off the overnight run. A calendar job whose last run predates the most
recent occurrence _is_ due, so an outage over the scheduled time is caught up
rather than skipped.

## Operating it

```sh
# Deploy the current origin/main (refuses anything not merged)
pnpm deploy:scraper

# Check first, without touching the host
pnpm deploy:scraper --dry-run

# Watch it
ssh big-mac 'tail -f ~/Library/Logs/billion/supervisor.log'

# What ran, when, and what failed
ssh big-mac 'cat ~/.local/state/billion/supervisor-state.json'

# Run a job now, without waiting for its schedule
```

Requests are a directory rather than a socket or an HTTP port: no client is
needed, they survive a supervisor restart, and they are inspectable over SSH,
which is how this host is actually operated.

### Finite state-bill imports

Write `~/.local/state/billion/open-states-targeted.json` atomically on the host,
then `touch ~/.local/state/billion/requests/open-states-targeted`. For example:

```json
{ "state": "ca", "session": "20232024", "bills": ["SB 1470"] }
```

The manual job accepts one supported state, an explicit session, and 1–200 bill
identifiers. It runs the existing targeted CLI through the serial supervisor,
with ordinary enrichment and no cursor advancement or retention pass. Unknown
fields, empty lists, and CLI arguments in place of bill identifiers are rejected.
Keep the manifest unchanged until the job has finished, including interrupted
runs that will resume after restart. Check job state and the actual database
records before replacing the manifest for another batch or session. Preserve a
copy of each manifest alongside the operator's import log. Older imported bills
remain subject to the ordinary retention policy on later daily refreshes.

## Deployment model

```
push to main → CI (lint · format · typecheck · test) → ghcr.io/billion-app/billion-scraper:<sha>
                                                     → big-mac pulls; it never builds
```

`scripts/deploy-scraper.mjs` refuses any commit that is not an ancestor of
`origin/main`, so an unmerged branch has no path to production. It also
reinstalls the launchd plist and the wrapper from this repo on every deploy —
the host should never carry a hand-edited copy.

The image pin lives in exactly one place, `~/.config/billion/deploy.env`. It is
written only by the deploy script.

## Failure handling

A failed job backs off from 15 minutes, doubling, capped at a day — so a
permanently broken job costs one attempt a day rather than one per tick. Any
success resets the counter. Failed daily and weekly jobs retry after that
backoff rather than waiting for the next calendar occurrence. This includes a
job terminated during a graceful supervisor shutdown, which is recorded as a
failed attempt. State is written before a job starts as well as after it
finishes, so an unfinished attempt remains visible after a host outage.

Jobs have hard timeouts (`timeoutMinutes`). A job that ignores `SIGTERM` gets
`SIGKILL` 30 seconds later, because a wedged job blocks the single queue.

### Failure email

A failed run only shows in the host's logs, and nobody reads those daily. The
California daily import once exited green for three months while it added no
bills. So the supervisor emails through Resend when a job goes from healthy to
failing, and once more when it next succeeds. It sends nothing for the retries
in between, so one broken job sends two messages, not one per backoff attempt.
The failure email includes the last 40 lines of the job's output, which usually
names the cause.

Alerts need `RESEND_API_KEY`, `SUPERVISOR_ALERT_FROM_EMAIL` (a sender on a
domain verified in Resend) and `SUPERVISOR_ALERT_TO_EMAIL` in the host's
`scraper.env`. With any of them missing, the supervisor logs at startup that
alerts are off and keeps running. A Resend error is logged and never stops a
job. The logic lives in [`src/alerts.ts`](src/alerts.ts).

An email about a failure the owner did not need to handle is noise, so when
the failure investigator is installed on the host, alerts go through it. The
supervisor runs in Docker and has no agent, so it writes the failing alert to
`incidents/pending/` in the state directory instead of emailing, and leaves
recovery emails to the investigator. The host's
[failure investigator](../../deploy/big-mac/README.md#failure-investigator)
has Claude Code fix the job and ships the fix. It emails only when the job is
not running green again by the end, with the agent's findings above the
original alert, and once more when that job recovers. Without the
investigator, both alerts go straight to Resend as before.

A job only fails if it exits non-zero, so an alert depends on the job reporting
its own failure. An importer that defers every item for the same reason should
exit non-zero rather than succeed with nothing written.

### Reader translations

The same pinned scraper image runs a separate `com.billion.translations` launchd
service on big-mac. It polls durable `content_translation_request` rows every five
seconds and generates translations through the private Codex Responses proxy
configured by `SCRAPER_FALLBACK_BASE_URL` and `SCRAPER_FALLBACK_MODEL`. It selects
only that provider; paid scraper fallbacks are not used for translations. The
worker runs separately because ingestion jobs can occupy the supervisor for hours.

The worker also prepares Chinese readers in pages of ten when the runnable queue
has fewer than twenty requests. Each archive sweep fetches row IDs and revisions
for source content, briefs, lenses, and cached translations. Readers already
validated by that worker skip full-text reads until a revision changes or a day
passes. The revision includes PostgreSQL `xmin`, so direct SQL edits invalidate
the check even when timestamps stay unchanged. Deleted or corrupt translations
are rechecked, and pending or failed preparation is never cached. Restarting the
worker performs a full check. After finishing the archive, it waits five minutes
before the next sweep. Interactive queue polling still runs every five seconds.
The explicit `--prepare-only` command always validates full readers.

Vercel queues a cache miss and returns the existing English fallback. The reader
retries until the completed translation is available. Repeated reads deduplicate
requests and preserve retries and leases. A changed English source replaces the
request; an older worker cannot publish over it. Failed requests retry with a
bounded backoff, and a crashed worker's lease expires after fifteen minutes.
The API also requires the worker model version to match its current translation
prompt. During a rolling deploy, output produced by an older worker is requeued
rather than accepted under a newer source hash. Prompt changes refresh cached
translations lazily as readers request them; deploy the matching worker before
a bounded backfill. Monetary units are localized while preserving their exact
value, and quoted amounts remain verbatim.

Card headlines and summaries use the separate `translate-card-v1` prompt/cache version. Deploy a worker containing that prompt before serving newly queued card translations; an older worker’s result is rejected even if it copied the latest source hash. Reader translations retain their own version.

Source quotations and citations retain the protection rules in
[article generation](../../docs/article-generation.md).

`pnpm deploy:scraper` installs and verifies both services against the same merged
image. Deploying an older image without the worker disables the translation
service, preserving rollback support. Inspect the translation worker with:

```bash
ssh big-mac 'tail -50 ~/Library/Logs/billion/translations.log'
ssh big-mac 'tail -50 ~/Library/Logs/billion/translations.error.log'
```

For a bounded one-off run against an explicitly selected database, use
`pnpm --filter @acme/scraper content-translations --limit 1`. This writes cached
translations and consumes Codex capacity; `--watch` serves the queue continuously.

## November 3 California research bounds

`california-candidate-research-reconcile` selects only active requested races
from the current state-certified and San José local snapshot under its explicit
automation policy. Demand comes from trusted address-matched provider ballots
or explicit operator requests. It never falls back to the full catalog when
demand is empty or unmatched. An empty set makes no source or model calls and
does not withdraw existing publications. The two legacy pilot collectors are
manual jobs. See [candidate research demand](../scraper/README.md#candidate-research-demand)
for scoped operator requests. The researcher is manual for now: it requires
the Codex proxy for text, which production keeps off. Each run is serial, with
finite ceilings of 48 races, 96 candidates, 500 source
requests, 250 MB of response bodies, 192 model calls and 4 million conservative
input-token reservations. This job explicitly selects SearXNG and requires
`SCRAPER_SEARXNG_BASE_URL` in the supervisor environment. Discovery has no paid
provider fallback. Candidate discovery explicitly selects the Mwmbl engine with
name-only queries. The host's SearXNG settings must make that engine available;
it remains disabled for default searches by other jobs. It uses Luna with low
reasoning for authorship and Astra
for review under the same approved automation policy. Search work remains
bounded by the candidate and source-request ceilings. Other jobs and global
provider settings retain their existing configuration.

California discovery caches are scoped by generation, provider, SearXNG base
URL, engine selection and query policy. Switching to the local provider bypasses the old fixed discovery
cache while preserving fetched source documents for reuse. Restart the
scraper process after changing provider configuration. See
[shared research](../../docs/scraper-research.md) for cache behavior.

These bounds remove demonstrated admission bottlenecks in the local sample;
they do not establish a 24-hour capacity guarantee. The sample consumed more
than 500,000 input reservations while attempting ten candidates, most of whom
remained pending. Shared census retrieval alone consumed about 53.7 MB. Measure exhaustive
coverage and the full refresh cycle after controlled rollout. Rejections and
missing evidence remain pending; source freshness expires within 24 hours of
the oldest required current observation. Broader work is tracked in
[issue 537](https://github.com/billion-app/billion/issues/537).
