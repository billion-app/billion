# Scraper CLI

The scraper collects government records and prepares the explanations the app reads. It writes directly to the selected database and can invoke paid providers. For the internal data flow, read [Scraper pipeline](../../docs/scraper.md). For production scheduling and deployment, read [Supervisor](../supervisor/README.md).

Commands below run from the repository root.

## Configure and run one source

```bash
pnpm env:setup --target scraper --scraper congress --file .env
pnpm env:doctor --target scraper --scraper congress --file .env
pnpm --filter @acme/scraper run start congress --max-items 1 --concurrency 1
```

Check the database target printed at startup. Local commands load root `.env.local` before `.env`, and existing process variables win. The doctor with `--file .env` validates that file; it does not prove a separate local override selects the same database. See [environment loading](../../docs/launch.md#loading-policy).

The first incremental Congress run starts at the beginning of the source feed. To inspect recent activity instead, use:

```bash
pnpm --filter @acme/scraper run start congress --recent 1 --concurrency 1
```

Source limits and generation budgets are different. `--max-items` limits source work in ordinary discovery; `--recent` selects a recent window. `SCRAPER_MAX_NEW_ITEMS_PER_RUN` limits items that generate assets, including existing records needing regeneration. Neither is a durable daily quota, and retry work has its own limits. Inspect `--help` and the source adapter before starting a larger job.

## Active sources

[The registry](src/scrapers.ts) defines what the CLI accepts and what `all` runs.

| CLI name                | Source                                                      | Destination                                    |
| ----------------------- | ----------------------------------------------------------- | ---------------------------------------------- |
| `whitehouse`            | White House presidential actions                            | `government_content`                           |
| `federalregister`       | Federal Register presidential documents                     | `government_content`                           |
| `legistar`              | City of San José meetings, matters, documents, and votes    | Normalized `local_*` tables                    |
| `legistar-santaclara`   | City of Santa Clara meetings, matters, documents, and votes | Normalized `local_*` tables                    |
| `congress`              | Congress.gov bills, text, summaries, and actions            | `bill`                                         |
| `congress-floor`        | House and Senate floor logs, matched to Congress.gov        | `floor_passage`; `bill` through `congress`     |
| `open-states`           | State legislation through Open States                       | `bill`                                         |
| `scc-cvig`              | Santa Clara County voter-guide PDFs                         | Candidate statements in `civic_api_cache`      |
| `santa-cruz-locations`  | Election-specific Santa Cruz vote-center lists              | County locations in `civic_api_cache`          |
| `ca-regional-measures`  | Official five-county Regional Transit Measure RTM           | Regional source records in `civic_api_cache`   |
| `ca-official-guide`     | Date-scoped California official measure and candidate guide | Official guide records in `civic_api_cache`    |
| `ca-election-logistics` | California SOS election-specific key dates                  | Statewide voting guidance in `civic_api_cache` |
| `ca-sos-statements`     | California candidate-statement pages and PDF fallback       | Candidate statements in `civic_api_cache`      |
| `scotus`                | Supreme Court opinion indexes/PDFs and granted-case lists   | `court_case`                                   |
| `ecourt-records`        | Publicly indexed Massachusetts criminal docket snapshots    | `court_case`                                   |
| `federal-courts`        | Filing notices from federal district and appeals courts     | `court_feed_entry`, watched `court_case` rows  |

`congress-floor` brings in a measure the day a chamber passes it, before
Congress.gov has its text. See
[Measures passed on the floor](../../docs/scraper.md#measures-passed-on-the-floor-congress-floor)
for what each run does. To see what the floor logs report, without storing
anything or calling Congress.gov:

```bash
pnpm --filter @acme/scraper run start congress-floor --day 2026-12-19 --chamber senate --dry
```

`--day` reads one legislative day in place of the last three, `--chamber` reads
one chamber, and `--bill "S.Res. 1011"` limits the run to the named measures.
Without `--dry` the run writes: check the database target first, and bound
generation with `SCRAPER_MAX_NEW_ITEMS_PER_RUN`. `CONGRESS_FLOOR_MAX_ITEMS`
caps how many measures one run checks against Congress.gov.

`ca-election-polling` refreshes the PPIC likely-voter report catalog and supported
index discoveries. It stores raw statewide polling shares separately from official
reported votes. Check the database target before running this bounded refresh:

```bash
SCRAPER_MAX_NEW_ITEMS_PER_RUN=0 pnpm --filter @acme/scraper run start ca-election-polling --max-items 1 --concurrency 1
```

The command writes one report and uses no generation. The initial supported
report covers the November 3, 2026 governor race and all fourteen statewide
propositions. It does not supply individual downballot candidate polls. See
[California statewide polling](../../docs/scraper.md#california-statewide-polling)
for discovery coverage and revision behavior.

`all` starts registered scrapers concurrently and validates the whole set's environment first. It is broader than a production scheduled refresh. The supervisor names jobs separately so it can control timing, retention, and budgets.

`ecourt-records` discovers criminal cases from the independent [eCourt Records archive](https://ecourtrecords.org/), then refreshes the indexed case pages. The current index includes Orleans District Court case `2626CR000731` (Commonwealth v. Peters). It preserves charges as allegations, docket text, scheduled events, the source URL, and the date of the latest docket entry. The supervisor checks up to five indexed criminal cases daily with two generation slots. New cases are selected before stored ones; stored cases rotate by their last source refresh. Failed cases enter the shared retry queue with backoff, allowing healthy cases to keep advancing while failures remain visible. Run a bounded manual refresh with `pnpm --filter @acme/scraper run start ecourt-records --max-items 1 --concurrency 1` after checking the selected database. The archive says its snapshots may omit later activity, so a successful job only confirms what the archive currently publishes; check the court for an authoritative status. The official MassCourts case portal disallows crawling in its robots policy and is not scraped.

The `scotus` source reads the Court's current and previous October-term indexes,
combines entries for the same docket and publication date, and processes the
newest decisions first. It includes opinions relating to emergency orders,
such as the September 14, 2026 mail-ballot ruling in `26A305`. It does not cover
every unsigned order, circuit court, or district court decision. The complete
official PDF text remains separate from the generated explanation; when opinions
use separate PDFs, their URLs are retained alongside their text. Browse uses the
decision's publication date, stored in the shared `filedDate` field, rather than
the original lawsuit's filing date. No CourtListener token is needed.

After the decisions, `scotus` reads the Court's granted and noted lists for the
next, current, and previous October terms (the next term's list may not exist
yet) and stores each case that has no ruling as a pending case. A pending case
needs three official pages: the list line (granted and argument dates, lower
court), the docket JSON (`/RSS/Cases/JSON/<docket>.json`) and the
questions-presented PDF. Its text is the question sheet followed by a short
docket of milestones: the grant, the argument date, party briefs and the
argument. Amicus filings, extensions and conference notices are left out because
each one would change the stored text and pay for a new brief.

Each run re-reads every case already stored as `Granted` or `Argued`, so a
stored case moves to `Argued` after its argument and picks up its outcome. An
unchanged case costs two requests and no generation, because its text hash does
not change. On top of those, a run adds at most `--max-items` new cases, ordered
by soonest argument date, then newest grant, then argued cases. A case already
stored leaves that queue, so later runs reach the argued cases. The stored set is
bounded by the lists themselves, about 60 cases a term, and shrinks as cases are
decided.

The status is `Granted` or `Argued`, read from the docket. The row uses the
same court and docket number as a ruling, so when the opinion is published it
updates the pending row instead of adding a second one. A stored case whose
ruling has aged out of the recent window still gets it. Its brief says what
question the Court will decide, never a holding (the brief record's
`pendingReview` field). A consolidated case is stored once per docket, but the
opinion index lists only the lead docket, and a Rule 46 dismissal has no opinion
at all. When the docket of such a stored case records a judgment or dismissal,
the row becomes `Decided; see docket`, dated by that entry, and leaves pending
review. A dismissal "only as to" one party leaves the case open. While the list
still shows the case open, the docket outcome counts only once the docket shows
an issued judgment or a whole-case dismissal, because the list is the Court's
own summary and a docket entry alone can be partial. A case that is neither
stored nor queued and whose docket already shows a judgment is skipped.

To scan the latest published decision with one generation slot, after checking the selected database:

```bash
SCRAPER_MAX_NEW_ITEMS_PER_RUN=1 pnpm --filter @acme/scraper run start scotus --max-items 1 --concurrency 1
```

This command writes and may pay for one item's enrichment. Each run also selects
up to `max-items` due retries, sharing the same generation budget. The supervisor's
`scotus-daily` job scans 20 recent decisions, then the stored pending cases and up
to 20 new ones, plus up to 20 due retries with five generation slots per run.
Failures and budget-deferred rulings are stored in `scraper_retry`. An open
pending case deferred only by the budget is not queued, because the list or its
stored row brings it back next run. A case decided on its docket is queued when
its brief is deferred, because its row no longer reads `Granted` or `Argued`
and the retry is the only thing that brings it back. A ruling is keyed
by term and docket (`2026/25-170`) and remains eligible outside the recent
window; its term's index is fetched even after it ages out of the two-term scan.
A pending case is keyed `pending/<docket>`, so its retry never asks for an
opinion index, including one for a term that has not started. A queued case is
read even when its docket shows it decided, so its row gets a brief. Its retry
is cleared when the case is stored, ruled on, or no longer on any list. When one term's index page cannot be read, the other
terms' rulings are still stored, pending cases wait for the next run, and the
job fails.
Healthy cases are processed despite failures in other PDFs; outstanding failures
then fail the job so the supervisor retries with backoff. Budget deferral alone
is expected and does not fail the job.
Until that configuration is deployed, production does not run the new source.
When a refreshed docket already exists under the old CourtListener court-URL
alias, its source fields and court name are updated on the original ID rather
than creating a second card. Changed court text is written only together with
its new brief, which replaces the old generated summary, article, and
perspectives. A refresh that runs out of budget, or whose brief fails, leaves
the stored case and its current explanation untouched and retries later. Other historical records are not bulk rewritten. Files under
[scrapers/disabled](src/scrapers/disabled/README.md) remain inactive.

### Watch a federal case

`federal-courts` reads the public RSS feed of each registered federal court, stores the filing notices, and rebuilds the timeline of every watched case. It uses no model and needs no model keys; a rebuilt case is queued for translation like any other record. [Federal court dockets](../../docs/scraper.md#federal-court-dockets) explains the source and why it runs hourly.

Preview what a court's feed holds without a database:

```bash
pnpm --filter @acme/scraper exec tsx src/scrapers/federal-courts-preview.ts dcd cadc
```

Before changing [the entry-type registry](src/scrapers/federal-courts-entry-types.ts), tabulate how it classifies every event name in saved feeds, then run it again after the change and diff the two tables. It takes saved feed XML named by court code, or a TSV of feed items with the event name in the fourth column:

```bash
pnpm --filter @acme/scraper exec tsx src/scrapers/federal-courts-event-table.ts "$PWD"/apps/scraper/src/scrapers/__fixtures__/federal-courts/*.xml > before.tsv
```

The event table reads names alone. To check how names read within their cases, count the timeline lines that say a whole case ended, by docket kind and party count, and list every case whose timeline ends it more than once on one day. A dismissal order and the clerk's judgment that follows it often land on the same day, so treat each listed case as a lead to check:

```bash
pnpm --filter @acme/scraper exec tsx src/scrapers/federal-courts-endings.ts "$PWD"/apps/scraper/src/scrapers/__fixtures__/federal-courts/*.xml
```

After checking the selected database, read the three highest-priority courts. `--max-items` counts court feeds, in registry order:

```bash
pnpm --filter @acme/scraper run start federal-courts --max-items 3
```

`court-watch` manages the watchlist. `add` and `close` print what they would do and write only with `--apply`; a production database also needs `--yes`.

```bash
pnpm --filter @acme/scraper run court-watch list
pnpm --filter @acme/scraper run court-watch add --court dcd --case 1:26-cv-03856 --reason "Watchdog group sues the Defense Department"
pnpm --filter @acme/scraper run court-watch add --court dcd --case 1:26-cv-03856 --reason "Watchdog group sues the Defense Department" --apply
pnpm --filter @acme/scraper run court-watch close --court dcd --case 1:26-cv-03856 --apply
```

`--court` takes a code from [the court registry](src/scrapers/federal-courts-registry.ts), and `--case` may leave out a district docket number's leading zeros. `add` takes the case name from the newest stored notice; pass `--caption` for a case the feed has not shown yet. The case appears after the next `federal-courts` run that finds a notice for it. Adding a closed case again reopens it.

`court-watch-scout` picks cases for the watchlist; [how it chooses](../../docs/scraper.md#federal-court-dockets) is in the scraper guide. Without flags it scores the stored notices and prints the ranked cases with their scores and reasons, and writes nothing. `--apply` writes, and a production database also needs `--yes`, as for `court-watch`. The model is the structured-generation provider, local first.

```bash
pnpm --filter @acme/scraper run court-watch-scout
pnpm --filter @acme/scraper run court-watch-scout --apply
```

`COURT_WATCH_SCOUT_MIN_SCORE` (default 60) and `COURT_WATCH_SCOUT_MAX_NEW` (default 5 a day) set the bar and the pace. The supervisor runs it every morning as `court-watch-scout-daily`.

`court-news-leads` finds federal lawsuits in the news and watches each one the stored feed shows; [how it works](../../docs/scraper.md#news-leads) is in the scraper guide. Without flags it searches, reads the headlines with the local model, prints the leads and the matches it would make, and writes nothing. `--apply` stores the leads and the watches, and a production database also needs `--yes`. `--match-only` skips the search and matches the leads already stored.

```bash
pnpm --filter @acme/scraper run court-news-leads
pnpm --filter @acme/scraper run court-news-leads --apply
pnpm --filter @acme/scraper run court-news-leads --match-only --apply
```

`COURT_NEWS_LEADS_MAX_NEW` (default 10 a day) caps the new watches. The supervisor runs the search twice a day as `court-news-leads`, and every `federal-courts` run matches the stored leads again.

`bill-news-scout` adds bills the news is talking about that Billion does not hold yet; [how it works](../../docs/scraper.md#bill-news-scout) is in the scraper guide. Without flags it searches, reads the headlines with the local model, finds each bill in congress.gov or Open States, and prints what it would add and what it skipped, and writes nothing. `--apply` adds the picks through the congress and Open States scrapers, and a production database also needs `--yes`.

```bash
pnpm --filter @acme/scraper run bill-news-scout
pnpm --filter @acme/scraper run bill-news-scout --apply
```

`BILL_NEWS_SCOUT_MAX_NEW` (default 10 a run) caps the new bills. It needs `LOCAL_LLM_BASE_URL`, `CONGRESS_API_KEY` and `OPEN_STATES_API_KEY`. The supervisor runs it on Tuesday mornings as `bill-news-scout`.

The database tests are opt-in. They need a migrated local database and remove only the rows they create. Run them one at a time, because the timeline test turns every active watch into a case, including the scout test's:

```bash
FEDERAL_COURTS_TEST_POSTGRES_URL=postgresql://LOCAL_USER@127.0.0.1:5432/LOCAL_FIXTURE_DB pnpm --filter @acme/scraper exec tsx --test --test-concurrency=1 src/scrapers/federal-courts-db.test.ts src/court-scout/run-db.test.ts src/court-news/run-db.test.ts
```

Each source declares its environment contract in an adjacent `*.config.ts`. Use those contracts and [the environment guide](../../docs/launch.md#scraper-and-scheduled-data-jobs) for required provider keys and current defaults.

### Refresh local decisions

San José and the City of Santa Clara have separate scraper names and body
policies. `legistar-santaclara` does not ingest Santa Clara County. Read the
[local-government model](../../docs/local-government-legistar.md) before adding
another jurisdiction or changing document policy.

After checking the selected database, run a bounded source refresh:

```bash
pnpm env:doctor --target scraper --scraper legistar-santaclara --file .env
LEGISTAR_MAX_ITEMS=5 pnpm --filter @acme/scraper run start legistar-santaclara --concurrency 1
```

Use `legistar` for San José. These commands write source records and extract
eligible official PDFs. They do not generate decision briefs. Public-comment
attachments remain links and counts, with no text extraction or model use.
`LEGISTAR_SKIP_DOCUMENT_TEXT=1` skips document extraction when inspecting
source ingestion alone. A capped run does not delete unvisited meetings.

Apply the committed database migration before deploying the new scraper image.
From merged main, use the [supervisor deployment procedure](../supervisor/README.md)
and `pnpm deploy:scraper <merged-sha>`. The supervisor defines
`legistar-daily` and `legistar-santaclara-daily` as separate jobs. Verify each
job's ingestion health and active records after deployment. The app's city list
requires an active supported jurisdiction with a live decision occurrence at an
included body, so configuration alone does not expose an empty city.

### Prepare local decision briefs

Check the database target and provider configuration before generation. Start
with an inventory page that makes no model calls and writes nothing:

```bash
pnpm --filter @acme/scraper local-decision-briefs --jurisdiction santaclara --limit 1
```

The command accepts `sanjose` or `santaclara` and requires a limit from 1 to 20.
It scans decisions in UUID order and skips briefs that already validate against
current sources. When a full page is scanned, it prints an `--after` cursor.
Resume with that UUID to reach later records:

```bash
pnpm --filter @acme/scraper local-decision-briefs --jurisdiction santaclara --limit 1 --after <uuid>
```

Add `--write` to authorize generation and persistence for that bounded page:

```bash
pnpm --filter @acme/scraper local-decision-briefs --jurisdiction santaclara --limit 1 --write
```

The limit bounds selected decisions, not dollars. Each eligible decision uses
at most two model calls, one to generate and one to check quoted evidence,
with no retries or provider fallback. The total is at most twice `--limit`. Decisions
without eligible native page text cannot produce a brief. The output reports
examined, attempted, and published counts. Inspect logged failures as well as
the totals. A dry-run candidate is not proof that generation will succeed.

Generation validates document hashes, current decision context, original page
numbers, and exact supporting quotes. A separate model call receives only each
claim and its quotes. Every claim must pass that evidence check before the
brief is stored. Missing or duplicate verdicts reject the entire brief. The API repeats
validation on reads and hides stale or invalid briefs without calling a model.
After a bounded write, inspect each published claim against its official PDF
page before expanding the rollout. Confirm that the quote supports the claim
and that proposals are not described as adopted outcomes. Exact quote matching
alone does not establish either fact.

### Court brief rollout and verification

New SCOTUS enrichment generates a validated court brief and reuses its takeaway
for the card summary. It does not generate a redundant Markdown explanation.
The normal run's generation slots cover missing, stale, and invalid briefs too.
Legacy Markdown records remain readable until refreshed. Source text, URLs,
separate opinion documents, and case UUIDs remain intact.

Historical generation is opt-in. First inspect the database host with the
environment doctor. Inventory is read-only unless `--apply` is supplied:

```bash
pnpm --filter @acme/scraper run reprocess-content --type court_case --limit 1
pnpm --filter @acme/scraper run reprocess-content --type court_case --id UUID --limit 1 --concurrency 1 --apply
```

Court writes require an explicit positive limit, including `--type all`. This is
an item cap, not a dollar quota; each selected item may also generate optional
lenses or artwork. Production writes additionally require the tool's `--yes`
acknowledgement. Verify the active provider and credit before opting into paid
generation. The deterministic tests below do not prove paid provider availability.

Use a migrated local fixture database for the complete deterministic chain.
Both database tests refuse remote hosts and remove only their own UUIDs. The
new test uses the real generator with an AI SDK test model, exercises ordinary
upsert/cache behavior and real tRPC detail, and writes optional response artifacts.
It lives in `packages/api/test` so the scraper build does not import the API's
auth context. All fixture reads and writes use the shared Drizzle schema.
The Expo test renders the actual court component through React Native Web:

```bash
mkdir -p /tmp/billion-court-brief-check
SCOTUS_TEST_POSTGRES_URL=postgresql://LOCAL_USER@127.0.0.1:5432/LOCAL_FIXTURE_DB pnpm --filter @acme/scraper exec tsx --test src/scrapers/scotus-db.test.ts
SCOTUS_TEST_POSTGRES_URL=postgresql://LOCAL_USER@127.0.0.1:5432/LOCAL_FIXTURE_DB COURT_BRIEF_TEST_ARTIFACT_DIR=/tmp/billion-court-brief-check pnpm --filter @acme/api exec tsx --test test/court-brief-db.test.ts
COURT_BRIEF_TEST_ARTIFACT_DIR=/tmp/billion-court-brief-check pnpm --filter @acme/expo exec tsx --test src/components/ui/CourtBrief.test.ts
pnpm --filter @acme/scraper exec tsx --test src/utils/ai/court-brief.test.ts
```

These cover `26A305` with full official PDF text, synthetic merits and separate
concurrence/dissent documents, sparse evidence, invalid citations/quotes,
source/version invalidation, missing briefs, cache reuse without budget, and
retry behavior. `court-brief.html` is the rendered artifact; the JSON files are
actual tRPC results for valid, missing, invalid, and stale cases.

To check the full article route in a browser, start Expo with fixture transport
instead of a live API, then run the script in another terminal. It delivers the
real response artifacts above through local tRPC transport and checks all four
states plus the original-text tab. It saves a screenshot and closes its browser:

```bash
EXPO_PUBLIC_API_URL=http://127.0.0.1:4013 pnpm --filter @acme/expo exec expo start --web --port 8091
COURT_BRIEF_TEST_ARTIFACT_DIR=/tmp/billion-court-brief-check node scripts/verify-court-brief-web.mjs
```

The browser script uses `pnpm dlx agent-browser` and binds its fixture server to
`127.0.0.1:4013`. Stop Expo when finished. The database fixture refuses to replace
an existing `26A305` record, so use an empty local fixture database.

The court identity/source-refresh database regression is opt-in. Set
`SCOTUS_TEST_POSTGRES_URL` to a migrated local database, then run:

```bash
pnpm --filter @acme/scraper exec tsx --test src/scrapers/scotus-db.test.ts
```

It refuses remote hosts and uses a fixture model, never a provider. It checks
through typed Drizzle queries that a refresh with no generation slot leaves the
stored case untouched, and that a refresh with a new brief keeps the original
ID and replaces the old explanation. It removes only its own fixture UUID
afterward.

## Build for production

```bash
pnpm --filter @acme/scraper build
node apps/scraper/dist/main.js congress --max-items 1 --concurrency 1
```

Vite writes Node ESM entries and shared chunks to `apps/scraper/dist/`. Deploy the whole directory and runtime dependencies. [vite.config.ts](vite.config.ts) lists the build entries; linked workspace source is bundled and third-party packages remain runtime dependencies.

Production entries read process variables and do not load local dotenv files. CI packages the build in `Dockerfile.scraper`; the [deployment guide](../supervisor/README.md) explains image pinning and the production host.

## Repair and backfill

Use the focused command for the missing asset. Check its help and preview mode first; write defaults differ by command.

| Command                      | Purpose                                                                    |
| ---------------------------- | -------------------------------------------------------------------------- |
| `reprocess-content`          | Inspect or repair incomplete content; read-only until `--apply`            |
| `backfill-bill-descriptions` | Fill missing bill descriptions; writes require `--apply`                   |
| `repair-bill-descriptions`   | Repair misleading bill summaries through a reviewed manifest               |
| `backfill-bill-headlines`    | Write missing bill headlines for one source; writes require `--apply`      |
| `retroactive-briefs`         | Generate missing, stale or pre-v9 briefs; `--dry-run`, `--plan`            |
| `backfill-brief-quotes`      | Add source quotes to briefs whose changes have none; writes need `--apply` |
| `refresh-state-bill-text`    | Re-read stored TX, MA or NC bill text; writes need `--apply`               |
| `bill-text`                  | Plan, or store and brief, one federal bill                                 |
| `retroactive-lenses`         | Generate missing or stale perspectives; supports `--dry-run`               |
| `content-images`             | Generate header artwork                                                    |
| `resize-content-images`      | Resize existing stored artwork; read-only until `--apply`                  |
| `bill-interest`              | Score editorial interest; supports `--dry-run`                             |
| `notify-followers`           | Send saved-bill updates and opted-in new-bill and executive-order alerts   |
| `prune-bills`                | Inspect retention candidates; read-only until `--apply`                    |

`content-images` accepts `--type bill`, `--type government_content`, or
`--type court_case` for a bounded single-domain run. Production's manual
`court-image-smoke` supervisor job uses `--type court_case --other-limit 1`
with suitability review enabled; it is a real generation check, not a fixture.

New generated artwork stores two immutable JPEGs. Lists use the 384-pixel card
variant; readers use the image up to 1280 pixels wide. Both preserve aspect
ratio and avoid enlarging small originals. Metadata is published after both
objects pass checksum verification. Older paths keep working at their original
size until explicitly resized.

To resize existing artwork without model calls, preview a bounded batch first.
`--target` must match the database selected by the loaded environment. Apply also
checks that Storage belongs to that database project. The preview reads only
metadata and downloads no images.

```bash
pnpm --filter @acme/scraper resize-content-images --target production --limit 25
pnpm --filter @acme/scraper resize-content-images --target production --limit 25 --apply
```

Apply downloads each original once, verifies its checksum, uploads and verifies
both variants, then updates the existing metadata only if it has not changed
since selection. It preserves the generation revision, prompt and old objects.
A failed upload leaves the metadata unchanged. Run another bounded batch to
continue; already resized rows are excluded. `--limit` accepts 1 through 1000.
The command spends Storage bandwidth but does not generate new artwork.

The resize integration test uses real Postgres and a local Storage fixture.
Use an empty, migrated local database whose name ends in `_test`:

```bash
IMAGES_TEST_DATABASE_URL=postgresql://localhost/billion_images_test pnpm --filter @acme/scraper exec tsx --test src/resize-content-images.integration.test.ts
```

For example:

```bash
pnpm --filter @acme/scraper retroactive-lenses --type bill --limit 1 --dry-run
```

Use `reprocess-content --assets briefs` with `--type bill` or
`--type court_case` to repair structured briefs without also regenerating
perspectives. Production writes still require `--apply --yes`
and an explicit limit for court cases.

### Reading long bills

A bill of up to 60,000 characters is read whole and costs no extra model call.
A longer bill is analysed section by section before its brief is written, which
takes one model call per batch of sections and a few more to condense the
notes. [Article generation](../../docs/article-generation.md#0-read-the-bill-full-or-digest-mode)
explains the two modes.

**The call budget.** One scraper run may make 400 section-analysis calls across
all its bills (`DEFAULT_CALL_BUDGET`). This is separate from
`SCRAPER_MAX_NEW_ITEMS_PER_RUN`, which counts items, and it has no environment
variable. When the budget runs out mid-bill, the finished notes stay in
`bill_analysis_cache` and the bill is reported as deferred with the reason
`bill analysis incomplete: …`. A bill that was never stored is not written. A
bill already in the database keeps its row and its previous brief. The next run
resumes from the cache and pays only for what is missing.

**Plan before you spend.** `--plan` reads the analysis cache and prints, for
each bill, its mode, units (sections), characters, pieces and how many are
cached, the note batches a run would start with, digest groups, and the size of
the writer's input. It makes no model call and writes nothing. Digest groups
are planned from the notes themselves, so they are reported only once every
note is cached, and the writer input is exact only once every digest is cached.
Until then the plan prints the upper bound.

```bash
# What the next 20 briefs would cost
pnpm --filter @acme/scraper retroactive-briefs --limit 20 --plan

# One federal bill, fetched fresh from congress.gov
pnpm --filter @acme/scraper bill-text --bill "H.R. 8800" --plan
pnpm --filter @acme/scraper bill-text --bill "H.R. 8800" --congress 119 --run --max-calls 400
```

`bill-text --run` puts the bill through the same path as the scraper against
the selected database: it stores the bill and its sections, reads it within
`--max-calls`, writes the brief and the lens, and prints the brief's headline,
changes and located quotes with the tokens and time spent. `--out FILE` also
saves the stored brief as JSON. It prints the database host at startup. It
spends model calls and writes durable rows, so check the host first.

**Backfill.** `retroactive-briefs` selects bills with no brief, a brief for an
older content hash, or a brief older than version 9, and takes `--max-calls`
for its own run-wide budget. `retroactive-briefs`, `retroactive-lenses` and
`reprocess-content` all get a bill's text the same way:

- A bill stored with sections is read back as stored.
- A congress.gov bill without sections predates sectioned storage, and its
  stored text may be an old 1,000-word cut. Its newest official text is fetched
  from congress.gov and stored first, so these jobs need `CONGRESS_API_KEY`.
- A state bill has no sectioned format. Its stored text is complete and is read
  as one unit, with the locator `Full text` on every quote.

For a bounded bill-description repair, inspect first, then generate a manifest
for review and apply only that manifest. The command reads stored bill sources;
it does not call congress.gov or regenerate briefs, lenses, or images.

```bash
pnpm --filter @acme/scraper repair-bill-descriptions --source congress.gov --limit 100
pnpm --filter @acme/scraper repair-bill-descriptions --source congress.gov --limit 100 --generate --output /tmp/bill-description-repairs.json
pnpm --filter @acme/scraper repair-bill-descriptions --apply --manifest /tmp/bill-description-repairs.json --yes
```

Use repeatable `--id` for a targeted repair. Inventory is read-only; generation
requires an explicit output path, and production apply requires `--yes`.

[Maintenance and reprocessing](../../docs/scraper.md#maintenance-backfill--reprocessing-scripts) explains write gates, source recovery, and retention behavior. The source hash and each asset's cache determine whether a rerun needs generation. `SCRAPER_FORCE_AI_REGEN=1` bypasses reuse, so use it only for an intentional regeneration.

### Add a discussion draft

Sponsors sometimes publish a bill's text for feedback before they introduce
it. A draft has no bill number and no Congress.gov record, so no scraper finds
it. `ingest-draft-bill.ts` stores one from the sponsor's PDF (it needs
`pdftotext` from Poppler) and generates its brief like any other bill:

```bash
pnpm --filter @acme/scraper exec tsx src/ingest-draft-bill.ts \
  --pdf https://sarajacobs.house.gov/imo/media/doc/safe_ai_act.pdf \
  --name "SAFE AI Act" \
  --title "Safe and Accountable Federal Evaluations on Artificial Intelligence Act" \
  --sponsor "Sara Jacobs (D-CA)" --released 2026-12-02 --chamber House --dry
```

The row's bill number is `<name> (discussion draft)`, its status is
`Discussion draft`, and the reader names the PDF's host as the source. Drop
`--dry` to write. When the bill is introduced, the Congress.gov scraper stores
it as a separate row under its real number.

## Ballot source collection

`ca-regional-measures` collects the November 3, 2026 Regional Transit Measure
from the Public Transit Revenue Measure District and San Mateo County Elections.
It preserves the official district overview, ballot question and extracted legal
text in a separate `ca-regional-measures-v1` cache. The ballot question uses a
transcription reviewed against the resolution PDF page 8, printed page 7. The
PDF text layer misreads the commas after "everyone" and "workers" as periods.
The parser accepts only the reviewed question or that exact extraction variant,
after whitespace normalization. Any other question change requires source review
and fails the refresh before a cache write. The full legal text remains exactly
as extracted. It also records official PDF
links for the impartial analysis and primary arguments. Those scanned documents
are linked, not summarized. The collector makes no model calls. `CA_REGIONAL_MEASURES_MAX_ITEMS` defaults
to 1, the only supported collection size. `--max-items` overrides this value.

Check the selected database host before this bounded write:

```bash
SCRAPER_MAX_NEW_ITEMS_PER_RUN=0 pnpm --filter @acme/scraper start ca-regional-measures --max-items 1 --concurrency 1
```

The collection fails if the district scope, election date, ballot question or
required document links cannot be verified. A failure preserves the previous
cache. The daily supervisor job refreshes this separate seven-day cache.
Registering the job does not deploy it.

`ca-official-guide` discovers the linked measure and candidate pages in the
California Secretary of State guide. It preserves official summaries, Yes/No
vote meanings, fiscal impacts, published pro/con summaries, candidate statements,
office-duty bullets and proposed-law PDF links. Set `CA_GUIDE_ELECTION_DATE` to the exact election date. Every source page
must carry that date in its election banner. An incomplete bounded sample cannot
replace the stored collection. Candidate columns are parsed for both partisan
and nonpartisan offices. An explicit “No candidate statement” notice is valid;
missing or unrecognized candidate markup aborts the refresh so it cannot erase
stored statements.

`ca-election-logistics` discovers upcoming California election pages and reads
their key-dates tables. It stores the published date wording and guidance with
links and retrieval time. It does not resolve a residential address or collect
assigned polling locations. The source table must match the election date in the
page URL, including its year.

Read-only previews make no database or model calls:

```bash
pnpm --filter @acme/scraper exec tsx src/scrapers/ca-official-guide-preview.ts 2026-11-03 1
pnpm --filter @acme/scraper exec tsx src/scrapers/ca-election-logistics-preview.ts https://www.sos.ca.gov/elections/upcoming-elections/general-election-november-3-2026/key-dates-deadlines
```

After checking the database target and configuring the selected scraper, run:

```bash
CA_GUIDE_ELECTION_DATE=2026-11-03 pnpm --filter @acme/scraper start ca-official-guide
pnpm --filter @acme/scraper start ca-election-logistics --max-items 1
```

Both jobs use the existing civic cache table and invoke no AI. The supervisor
registers daily refreshes; deploying its configuration and populating the target
database are separate operational steps. Guide records expire after seven days;
voting guidance expires after one day. The guide schedule explicitly selects
November 3, 2026 and must be updated for another election.

The ballot API reads these records even when `includeEnrichment` is false. It
joins guide details only to provider-selected California statewide contests,
with an exact election date and unique measure number or candidate name/office.
It does not construct a person's ballot from a statewide roster. Each API read
checks source-cache expiry independently of the address lookup cache.

`santa-cruz-locations` discovers the vote-center list linked from a configured
Santa Cruz election page. It validates the visible election date, URL, and
opening schedules before storing addresses, published hours, and local
exceptions. The API attaches these countywide centers only when Democracy Works
returns an address-matched ballot with one consistent Santa Cruz county division.
Undated drop-box records are excluded.

Configure `SANTA_CRUZ_ELECTION_DATE` and `SANTA_CRUZ_ELECTION_PAGE_URL`; the daily
job selects the November 3, 2026 general election. `SANTA_CRUZ_LOCATIONS_MAX_ITEMS`
and `--max-items` accept one election collection per run. Missing published lists
or inconsistent source dates fail without replacing stored records.

```bash
pnpm --filter @acme/scraper exec tsx src/scrapers/santa-cruz-locations-preview.ts 'https://votescount.santacruzcountyca.gov/Home/Elections/November3,2026CaliforniaGeneralElection.aspx' 2026-11-03
pnpm --filter @acme/scraper start santa-cruz-locations --max-items 1
```

Coverage is California statewide guide content and statewide voting guidance,
plus published Santa Cruz vote centers. Santa Clara locations and other states
remain outside these collectors. The Santa Clara CVIG scraper has only 2024
PDF discovery configured. Its year-scoped cache and the separate
`ca-sos-statements` cache are not used by this date-scoped ballot path.

### Proposition review dry-run

Consequence analysis is gated by [the reviewed revision contract](../../docs/proposition-consequences.md). Capture an official guide payload using the existing bounded guide collector; do not run ingestion against an unchecked database target. The following review commands only read local files and select one proposition:

```bash
pnpm --filter @acme/api exec tsx src/tools/review-proposition.ts /absolute/path/guide.json 5
pnpm --filter @acme/api exec tsx src/tools/review-proposition.ts /absolute/path/guide.json 5 /absolute/path/revision.json
```

The first prints the source snapshot and hash for review. The second prints the candidate revision and whether the publication gate accepts it, exiting nonzero if blocked. It never calls a model, approves a revision, or writes data. Do not put credentials in captured payloads. An editor must review claim support and uncertainty under #334 before an approved revision is committed; see the remaining pipeline gates in the contract above.

### Cross-measure discovery and drafting

`measure-relationships` examines an election's measures together. It discovers
all measure pages from the official index, captures each measure's complete
legal PDF and official analysis once, then evaluates every unordered pair. It
requires no authored relationship or selected proposition numbers. California
is the current source adapter; the discovery and reader copy are not specific
to an election or tax issue. Multiple relationships can attach to one measure.

These commands write local files, not the database. Collection needs `pdftotext`
on PATH and caps each source download at 5 MB. An election exceeding the explicit
measure or pair budget fails instead of silently sampling. Run from the repo root:

```bash
pnpm --filter @acme/scraper measure-relationships collect 2028-11-07 /tmp/measure-corpus.json --max-measures 20
pnpm --filter @acme/scraper measure-relationships generate /tmp/measure-corpus.json /tmp/relationship-drafts.json --max-pairs 190 --max-model-calls 190 --max-prompt-chars 200000
```

The date must match the official site's current election. The example budgets
allow all pairs for up to 20 measures; choose explicit smaller limits for a
bounded run. Collection refuses to overwrite its output. **Generate calls the
configured scraper structured-output model and can spend money.** It uses one
selected provider, no automatic retries or provider fallback, an output-token
cap and a per-call timeout. All budgets are checked before model calls. Complete
evidence exceeding the prompt budget fails; it is never silently truncated.

The generic prompt distinguishes material operational relationships from shared
topics and generic conflict boilerplate. An unrelated pair returns no draft;
a one-measure election makes no model calls. Related drafts require valid claim
citations and exact legal-text quotations from both measures with section/page
locators. Monetary claims also require a `money` entry using the shared nominal/budget
contract. Supply a sourced, period/jurisdiction/timing/accounting-matched denominator
only when verified; otherwise label the comparison unavailable or inapplicable.
Percentages are computed from validated USD data, never invented in the prompt.
Denominator citations are part of whole-revision approval. Models can still
misinterpret law, so quotation and money validation are grounding,
not editorial approval. Passage scenarios are hypothetical; Yes-total comparisons
are optional and generated only where supported. Pair explanations do not claim
to model simultaneous three-way or larger legal interactions exhaustively.

The output records both related and unrelated assessments. Each completed pair
is saved atomically, with an input hash bound to full evidence, prompt version
and actual model. Rerun with the same output path to resume after interruption;
unchanged positive and negative assessments are reused without model calls.
Changed evidence or prompts require fresh assessments. `complete: false` marks
an interrupted run. Source capture and generated prose remain separate.

Every generated revision is **pending**. Inspect its causal warrants, each claim,
all four cases and uncertainties against the captured documents under #334 before
approval. Extract reviewed drafts into an array and explicitly record reviewer,
review time, findings, revision and the full evidence hash. The hash command does
not approve anything:

```bash
pnpm --filter @acme/scraper measure-relationships review-hash /tmp/one-reviewed-draft.json
pnpm --filter @acme/scraper measure-relationships register /tmp/measure-corpus.json /tmp/approved-relationships.json
```

`register` refuses pending, unsupported, stale or changed revisions. It writes
immutable revision files and regenerates the server registry from those files;
new pairs need no hand-written imports, API switches or renderer edits. Commit
these local artifacts through review. Normal guide ingestion refreshes the
registered approved source hashes (at most 200 distinct documents) without
regenerating explanations. Publication still requires matching guide identities,
source documents and whole-revision approval. The reader omits Related measures
when no relevant approved relationship exists, including missing/stale evidence.

The older two-measure `measure-relationship-preview.ts` remains a read-only
recapture tool for an existing authored draft; it is not the discovery workflow.
The [source-captured pilot](../../docs/evidence/447/README.md) is still pending.

### Trillion argument graphs

`trillion` seeds the argument graph for one measure ([design](../../docs/trillion-design.md)). Graphs publish without human review: every read re-runs a machine gate (schema, verbatim quotes, source freshness) and the app labels the graph AI-written until a person verifies it.

```bash
pnpm --filter @acme/scraper trillion collect 2026-11-03 40 /tmp/prop40-corpus.json --related 41,42
pnpm --filter @acme/scraper trillion generate /tmp/prop40-corpus.json /tmp/prop40-graph.json --max-model-calls 2
pnpm --filter @acme/scraper trillion check /tmp/prop40-graph.json /tmp/prop40-corpus.json
pnpm --filter @acme/scraper trillion eval /tmp/prop40-graph.json
pnpm --filter @acme/scraper trillion store /tmp/prop40-graph.json
```

`collect` fetches the measure's legal text, Legislative Analyst analysis and ballot arguments, the legal text of `--related` measures, and any curated historical precedent for that measure in [`trillion-precedents.ts`](src/scrapers/trillion-precedents.ts). Precedent entries are official PDFs (State Auditor, Legislative Analyst, past voter guides), with optional page ranges, or allowlisted LAO publication reports. PDFs are fingerprinted by bytes; LAO reports use their article text, including image descriptions, so navigation changes do not invalidate the record. The registry includes housing performance evidence for Prop 1 and rebate/reserve history for Prop 2; it is curated, not an exhaustive historical search. It makes no model calls and no database writes. `generate` makes two paid model calls (graph and summary) and drops any quote that fails verification; an unchanged corpus reuses the existing output without a call. `generate --base-url <url> --model <id>` uses any OpenAI-compatible endpoint instead of the configured providers, and saves the model's raw answer to `<output>.raw.json`. The summary’s “What it does” fields describe the proposal; standalone current rules, expiry dates and limits belong in the Analyst-backed “How it works today” background. Existing rules that define the proposal’s coverage or exceptions remain with its mechanics. `check` runs the publication gate offline. `eval` includes a repeatable clarity audit: comparisons and disputes without explanatory context, campaign arguments without an explained evidence link from the measure or Analyst, coverage labels to inspect, and a missing summary. These are editorial review leads, not proof of error or a publication gate. It also prints quality signals used to tune the prompt: disputes with fewer than three arguments or only one side, ballot arguments left outside any dispute, evidence not wired into the debate, and titles that describe the source instead of stating the claim. `store` writes to the selected database's `civic_api_cache`, so check the target first; a stored graph appears only after the next guide job has refreshed its source hashes.

To deepen a reviewed graph without losing its existing detail, use an additive draft:

```bash
pnpm --filter @acme/scraper trillion expand /tmp/prop40-graph.json /tmp/prop40-expanded.json --max-model-calls 1
```

`expand` makes one model call with no retries or database writes. It adds three to ten generated explanations or unanswered questions to existing claims, with evidence links and explicit reasons. It cannot replace existing cards, links, quotations, sources, glossary entries or summaries. New cards beyond the seed depth limit fail the draft instead of causing old cards to be pruned. Already human-verified graphs are rejected before the call because expansion needs its own editorial revision. Source hashes and existing quotations are checked before the call; the prompt budget never truncates evidence. Review the additions for faithful objections, qualified replies and unsupported causal steps before using `check` and `store`. Schema validation cannot establish argument quality.

The output includes a `.raw.json` draft and `.expansion.json` receipt recording the base revision, expansion model, fingerprint and added IDs. The graph retains the original seed's generation metadata so an unchanged scheduled seed reuses the expanded graph; changed sources, prompts or models still require fresh generation. Keep the receipt with the reviewed publication record. `eval` also reports structural claim–objection–reply paths and generated-card counts; these count links, not the strength of an argument or the adequacy of its evidence.

**In production,** the supervisor's `trillion-propositions-daily` job (4:00, before the guide job) keeps a graph for every proposition in the current guide:

```bash
pnpm --filter @acme/scraper trillion-propositions --dry-run
pnpm --filter @acme/scraper trillion-propositions --only 41 --max-model-calls 2
```

It captures each proposition's sources, adds the law of any other proposition its text or analysis names, and reuses the stored graph when the sources, prompt and model are unchanged, so most runs make no model calls and write nothing. A new or changed proposition costs two calls per attempt within the run's `--max-model-calls` budget, and only graphs that pass the publication gate are stored. One bad card does not sink a graph: cards, links and terms that fail to parse or fail a structure check are dropped with whatever they leave unconnected, and the rest is checked again. A graph can still fail as a whole, for example without its orientation branches or a disputed question. New drafts add “What was it like before?” with baseline, historical and budget evidence, and explicit unanswered topics when evidence is missing. Dispute highlights carry reasons and linked evidence rather than relying on node order. A prompt-version change makes existing inputs eligible for regeneration within the normal run budget; it does not regenerate on API reads. Each proposition gets three attempts, since a bad answer is often a one-off. Only when all three fail is the input remembered in `civic_api_cache` (`trillion-v1-failed`) and not retried for seven days unless something changes. Provider errors, and attempts cut short by the run budget, are retried on the next run instead. The job writes to the selected database, so check the target first; the guide job that follows fingerprints new graphs' sources, after which readers see them. On big-mac it uses the host's Codex proxy, pinned to `gpt-6.1-sol` for this job. The scraper image includes `poppler-utils` for `pdftotext`.

### Search research verification

[Shared research](../../docs/scraper-research.md) supplies bill history, further
reading, and perspectives from one persistent evidence collection. Apply its
committed migration before running the new scraper build. Keep production paused
until schema and provider readiness are verified separately.

Run the storage test against a separate local database named `billion_research*_test`.
The test checks real source persistence, shared notes, full-text retrieval,
original source versions and RLS. It skips without the explicit test URL.

```sh
POSTGRES_URL=postgresql://localhost/billion_research_test pnpm db:migrate
RESEARCH_TEST_DATABASE_URL=postgresql://localhost/billion_research_test pnpm --filter @acme/scraper exec tsx --test src/research/store.integration.test.ts
pnpm --filter @acme/scraper exec tsx --test 'src/research/*.test.ts' src/utils/ai/searxng-search.test.ts
```

A bounded provider comparison reads at most three queries from the JSON file and
opens at most two result pages per provider/query. It never calls a model or
writes the database. Without `--tavily` it spends no Tavily credits; adding that
flag explicitly permits at most three basic-search requests. Output includes
URLs, retrieval failures, source excerpts and topic-term matches. Term matches
are a review aid, not citation-quality approval.

```sh
SCRAPER_SEARXNG_BASE_URL=http://127.0.0.1:8888 pnpm --filter @acme/scraper search-benchmark src/research/benchmark-queries.json /tmp/search-trial.json
SCRAPER_SEARXNG_BASE_URL=http://127.0.0.1:8888 pnpm --filter @acme/scraper search-benchmark src/research/benchmark-queries.json /tmp/search-trial.json --tavily
```

Root `.env.local` can override `.env`; the benchmark needs `TAVILY_API_KEY` only
when comparison is explicitly enabled. Review the result pages before changing
`SCRAPER_SEARCH_PROVIDER`. The [Big Mac setup](../../deploy/big-mac/README.md#private-searxng-trial)
keeps the private search service separate from the production supervisor.

### Reader translation preparation

`content-translations --watch` now prepares full Chinese readers automatically,
including existing articles, while serving the shared translation queue. It
walks ten records at a time when fewer than twenty requests are runnable or in flight, then
waits a minute before restarting a completed walk. Successful ingestion also
queues the newly written reader immediately. Later enrichment edits are caught
by the repeating walk; all writes reuse the existing revision-aware cache and
lease handling. Generation still uses only the private Codex proxy.

Inspect the selected database host before a manual run. This command queues a
bounded page for the production worker without calling a model itself:

```bash
pnpm --filter @acme/scraper content-translations --prepare-only --limit 20
# Resume using the `after` UUID printed by the previous page:
pnpm --filter @acme/scraper content-translations --prepare-only --limit 20 --after <uuid>
```

The JSON result reports scanned, ready, queued, and failed records. A queued
record is not a completed translation. Failed records are retried on the next
walk, and failed generation retains the existing worker backoff. The automatic
walk is intentionally limited to Chinese; other supported languages continue
to queue when requested.

## Candidate research demand

The scheduled California researcher selects complete races from active,
address-matched ballot demand. It does not backfill the statewide catalog.
An empty demand set performs no source, discovery or model work. Provider
demand expires with its original 24-hour observation; reading a cached ballot
does not extend it. Existing published research keeps its independent source
freshness and review requirements.

For an explicit operator request, inspect the selected database host and the
authoritative snapshot first. This command records only the three requested
congressional races and a reason. It performs no source or model calls and does
not assert that those districts form one person's ballot:

```bash
pnpm --filter @acme/scraper california-research request --snapshot latest --apply \
  --race ca-sos-2026-11-03-110000100000 \
  --race ca-sos-2026-11-03-110000160000 \
  --race ca-sos-2026-11-03-110000190000 \
  --request-reason 'User requested November 3 research for CA10, CA16 and CA19'
```

Operator demand expires after the California election day. Repeating the
request converges on the same race records. Automatic reconciliation retains
the approved policy, complete-race publication checks and production budgets.
The older pilot collectors are manual jobs so they cannot bypass this scope.

A one-off `reconcile --race <key>` remains available with `--apply`, the approved
`--policy` and all normal budget flags. Add `--refresh-current` only with explicit
race keys to refresh a release inside the ordinary 12-hour reuse window. It
still fetches current sources and requires independent review; it does not reset
old drafts or relax publication checks.

To research fresh candidate narrative without collecting financial records, add
`--narrative-only` to a bounded reconciliation with explicit `--race` keys. It
requires the ordinary `--apply`, approved `--policy`, source and model budgets.
It cannot be combined with `--finance-only`. The collector uses no prior dossier,
retained narrative or finance cache and makes no finance-specific source requests.
Financial records stay unavailable, with the existing public absence disclosure.
Current eligible race releases are preserved even with `--refresh-current`.
Fresh substantive candidate Record or Priorities, independent review, source age
and whole-race publication checks still apply. This scope does not complete
financial research or clear previous rejected or unknown model attempts.

To update financial research without regenerating unchanged campaign prose, add
`--finance-only` to an explicit `--refresh-current` reconciliation. Every selected
candidate must already have a published revision with matching author and reviewer
attestations. The command fetches the retained nonfinancial archives again and
stops if qualified narrative context changed. Unused third-party discovery pages
can update without supplying new claims. It collects current finance and requires a real
new author response and independent review of the complete profile. All source,
model and token budgets still apply. It does not clear failed attempts or change
the automatic worker's ordinary discovery behavior.

Finance-only recovery reuses validated full FEC queries acquired within the past
12 hours, preserving their original timestamps. Only missing or changed exact
queries require another request. This reduces repeated requests after a failed
review without extending source freshness or clearing the failed attempt. HTTP
failure messages identify only the source origin and path. A bounded numeric
`Retry-After` value is included when the source supplies one.

During an active API backoff, an operator can explicitly select
`--finance-cache-only --finance-only --refresh-current --race <one-race-key> --max-races 1`.
This mode supports one House race and excludes preparation policies, discovery and
browser rendering. It validates each cache owner's exact dossier, identity, roster,
query, body hash, complete pagination and original twelve-hour age. The collector
then resolves the current full race scope and acquires both candidates before any
model dispatch. Missing exact API queries fail before DNS or HTTP; initial API
URLs and redirects to API hosts are forbidden. Static official files and retained
nonfinancial archives are still fetched over HTTP. The SOS roster fetch refuses
redirects in this mode.

An immutable `finance_cache_preflight` artifact records both completed acquisitions,
their dossier and source-set digests, each consumed raw query's original observation
and lookup time, and the unchanged provider retry fact. CLI results and work
checkpoints report cache hits, misses, denials and non-API transport attempts.
These are application acquisition counters, not an independent packet trace.
Cache-only research does not make the provider eligible, clear retry metadata,
renew source clocks, import model approvals or relax whole-profile review and
publication gates. Ordinary finance-only commands remain deferred during backoff.
