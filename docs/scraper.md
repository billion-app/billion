# Scraper pipeline

## Overview

`apps/scraper/` is a standalone Node.js process. It runs on demand or on a schedule and writes **directly to the database** via `@acme/db` — no HTTP, no tRPC, no auth. It's a trusted server-side process; routing writes through tRPC would add latency, require tokens, and force write endpoints to be secured for no benefit.

For setup, bounded examples, active source names, and production builds, use the [scraper CLI guide](../apps/scraper/README.md). The CLI's default is `all`, which starts every registered source concurrently. Production jobs are explicitly configured in [the supervisor](../apps/supervisor/README.md); they are not equivalent to a bare `all` run.

## Scrapers

[The registry](../apps/scraper/src/scrapers.ts) includes White House, Federal Register, Legistar, Congress, the House and Senate floor logs, SCOTUS, eCourt Records, federal court dockets, Open States, Santa Clara County voter guides, and California candidate statements. SCOTUS reads official Supreme Court opinion and order-opinion indexes and their full PDFs, including published emergency order opinions, and the Court's granted and noted lists for cases it has agreed to hear but not yet decided. It does not depend on CourtListener indexing or authentication. The eCourt Records adapter reads independently hosted Massachusetts criminal docket snapshots and does not treat them as an official live court feed.

Federal court dockets follow cases that are still in progress in the district and appeals courts. That source stores filing notices and generates nothing; see [Federal court dockets](#federal-court-dockets).

Congress and Open States normalize legislation into `bill`. White House and Federal Register documents share `government_content`; source identity and title normalization prevent duplicate presidential records. Legistar has its own normalized local-decision ingestion path, described in [Local government and Legistar](local-government-legistar.md).

The candidate-statement scrapers write `civic_api_cache` for request-time enrichment. They do not run the article pipeline. The `scrapers/disabled/` folder contains inactive adapters and its [README](../apps/scraper/src/scrapers/disabled/README.md) explains the requirements for reactivation.

The California official-guide scraper collects the current statewide proposition and candidate-statement pages as one dated cache payload. It stores the state's Yes/No descriptions alongside each measure and the office name and duty bullets alongside each submitted candidate statement. These are source text, not Billion explanations or verified candidate claims. If a page loses its expected vote or office-description markup, the refresh fails instead of replacing the previous complete cache with partial content. The app reads this payload through `civic.getCaliforniaGuide`.

Shared source HTTP requests use [fetchWithRetry](../apps/scraper/src/utils/fetch.ts), with timeouts, retry backoff, and per-host throttling. Inspect source-specific transport for integrations with separate clients.

## Incremental discovery (congress.gov)

An incremental run walks the Congress.gov feed forward from a stored cursor. A `--recent` run instead refreshes the newest activity and does not advance that cursor. Three
properties matter, and each exists because its absence caused a real outage:

**The cursor is the source's clock, not ours.** `scraper_cursor` holds the
`updateDate` of the newest bill we have _durably written_, keyed
`congress:{congress}`. It used to be `max(Bill.updatedAt)` — the time we last
wrote a row — passed to the API as `fromDateTime`, which filters on
congress.gov's clock. Comparing two unrelated clocks meant every bill a run
fetched but did not persist fell behind the cursor permanently.

**The cursor is a table, not a `max()` over bills.** A targeted `--bill`
backfill of a recent bill would push a derived max() forward and strand every
older bill behind it. Only the feed walk writes the cursor.

**The walk is oldest-first** (`sort=updateDate+asc`). Descending order only
works with an unbounded window; bounded at `maxBills` it takes the newest N and
strands the rest. Ascending drains monotonically — whatever a run does not
reach is the next run's first page. The cursor advances across records that were stored, deliberately skipped, or durably queued for retry. If recording a retry fails, it holds before that item so the next run re-offers it. See [the retry queue](#the-retry-queue).

There is no chamber filter: `/bill/{congress}` does not support one. A
`chamber=house` parameter was sent for years and silently ignored, so the feed
has always carried both chambers; `originChamber` from the detail endpoint is
what labels each row.

An empty cursor means a full walk from the start of the congress, which is how
backfills run — stop and restart freely, the cursor is durable.

`--bill "H.R. 7008"` (repeatable, plus `--congress`) fetches specific bills
directly and bypasses the cursor entirely, for backfilling a single bill or
regenerating one for testing.

The scheduled federal `--recent` refresh also records failed or deferred bills
in the retry queue. A count-limited source window cannot promise that an item
will still be present on the next run.

## Measures passed on the floor (`congress-floor`)

Congress.gov is slow on the day it matters most. When a chamber passes a measure, the chamber's own floor log says so within minutes. Congress.gov lists the action hours or a day later, and its text can take days more. S.Res. 1011 was agreed to by the Senate on December 19, 2026, and two days later Congress.gov still listed no text and no summary. The `congress-floor` source closes that gap in three stages: it announces the measure the same day, explains it from the Congressional Record, then hands it back to the ordinary Congress.gov pipeline.

Each run of [`runFloorWatch`](../apps/scraper/src/floor/watch.ts) does five things in order.

1. **Record.** It reads the House Clerk's and the Senate's floor logs for the last three days and stores each final decision on a bill or resolution in `floor_passage`, the floor ledger. [`classifyChamberDecision`](../packages/validators/src/bill-floor.ts) decides what a final decision is. A motion to reconsider, a cloture vote, an amendment or a nomination is not one. A row is one decision per chamber, measure, legislative day and result, so reading the same log again adds nothing. A missing log (HTTP 404) means the chamber did not meet.
2. **Announce.** Each measure with no bill row is fetched from Congress.gov and stored through `upsertContent` with a generation budget of zero. A passed measure that cannot be explained yet is stored with its official facts alone (see [Upsert and change detection](#upsert-and-change-detection)). A measure Congress.gov does not have is not stored and not shown. The floor log names a measure, and only Congress.gov confirms what that measure is.
3. **Locate.** For each measure stored with no text, the run searches that day's Congressional Record on GovInfo for the granule that prints the measure's text. See [Text from the Congressional Record](#text-from-the-congressional-record).
4. **Explain.** Each due measure is fetched and stored again, this time inside the run's generation budget. A measure whose text was just found gets its description and brief here.
5. **Settle.** A row is handed off, and never checked again, once Congress.gov carries both the decision and the official text. Any other row is checked again after 15 minutes, then 30, 60 and every 120. A row stops being checked ten days after its legislative day.

The watcher never writes a bill row. `fetchBill` remains the one place a federal bill row is computed, for every job. It reads the ledger and passes the bill's actions through [`withFloorActions`](../apps/scraper/src/floor/merge.ts), which adds each floor decision Congress.gov has not listed yet and marks it `source: "floor-log"`. The reader uses that marker to say where the fact comes from. A floor decision stops being added once Congress.gov lists the same chamber reaching the same result within a day of it. The one-day window exists because the Senate dates a decision by its legislative day and Congress.gov can date the same decision a day later. A decision Congress.gov never lists is dropped after ten days.

One chamber's log failing does not stop the other. The run exits with an error only when every log it asked for failed.

`floor/` is a private module. Code outside it imports [`floor/index.ts`](../apps/scraper/src/floor/index.ts) only, and `floor-guard.test.ts` fails on any other path. [`ledger.ts`](../apps/scraper/src/floor/ledger.ts) is the only reader and writer of `floor_passage`.

## State bills (Open States)

`open-states.ts` ingests state-legislature bills into the same `Bill` table and
the same AI pipeline as federal ones. Browse currently supports California,
Massachusetts, North Carolina, and Texas
(`OPEN_STATES_STATES=ca,ma,nc,tx`); each state walks its own cursor keyed
`open-states:{state}`.

**Identity.** A state bill's `billNumber` is `"CA SB 243 (2025-2026)"` and its
`sourceWebsite` is `openstates.org`. All three parts are load-bearing: the
uniqueness constraint is `(billNumber, sourceWebsite)`, SB 243 exists in most
states, and SB 243 exists in _every_ California session as an unrelated bill.
Changing that format silently duplicates every row already stored.
`Bill.congress` stays null for state bills — it is a federal field, and the
session lives in the bill number instead. Chamber is the state's own vocabulary:
California's lower house is the **Assembly**, not the House.

**One request per twenty bills.** The walk asks `/bills` for sponsorships,
abstracts, actions and versions inline rather than fetching each bill's detail
separately. This is a quota decision, not a style one — the free Open States
tier allows a few hundred requests a day, and at one request per bill a
California session would take weeks to drain. Bill _text_ is fetched from the state's own
site, so it does not draw on the API budget at all.

**California text comes from the Legislature's bulk data.** Since September
2026, `leginfo.legislature.ca.gov` answers the scraper with a Cloudflare
challenge, so the bill pages Open States links to cannot be read. The
Legislature publishes the same texts on
`downloads.leginfo.legislature.ca.gov`: seven rotating daily dumps
(`pubinfo_daily_Mon.zip` … `Sun`, one day's changes each) and one archive per
session (`pubinfo_2027.zip`). [`california-pubinfo.ts`](../apps/scraper/src/scrapers/california-pubinfo.ts)
looks a bill up by leginfo's `bill_id` (`202720280AB1`) in `BILL_VERSION_TBL.dat`,
newest daily dump first, then the session archive, and takes the active version
with the lowest `version_num` (99 is the introduced text; each amendment counts
down). The archives run past a gigabyte, so they are read with HTTP Range
requests: a run downloads each version table once (about 20 MB for the
2025–26 archive) and one CAML document per bill. CAML is flattened to the
author line, title, Legislative Counsel's Digest and bill body. The stored
version still cites the leginfo bill page, which readers can open in a browser.

**A run that stores nothing fails.** California deferred every new bill for
missing text for three months while its job exited 0. A `--recent` or targeted
Open States run now exits non-zero when it stored no new bill and at least ten
bills were deferred for the same reason (the new-item budget does not count).
The error line names the state, the reason and the count, and it is what the
supervisor's failure email shows.

Everything else matches the federal walk: ascending `updated_since` from a
durable cursor, retry queue, and the same three-way `upsertContent` outcome
contract. `updated_since` is date-granular, so the cursor rounds _back_ to its
own day — an unchanged bill re-offered is a no-op upsert, whereas rounding
forward would drop everything updated later that day.

`--recent 100` is the production freshness mode. It re-reads the 100 most
recently updated measures in each selected state without touching the ascending
backfill cursor. The supervisor runs this mode daily and isolates each supported
state in its own job, so one state's source failure cannot block the others.

`--bill "SB 243"` (with optional `--session 20252026`) fetches specific bills and
bypasses the cursor, the same way `--bill` does for congress.gov.

### Bulk backfill

`--bulk-dir <path>` imports an unzipped Open States session-CSV export through
the same normalization and upsert path as the API, with no API requests at all.
It is the fast way to seed a session before letting the incremental walk take
over.

It takes a local directory rather than downloading, because the archives at
<https://open.pluralpolicy.com/data/session-csv/> sit behind a **site login**,
not the API key — an unauthenticated fetch gets "Please log in to access download
links". Automating it would mean storing account credentials in the scraper. So:
sign in, download the session archive, unzip it, and point `--bulk-dir` at the
directory.

```sh
pnpm --filter @acme/scraper run start open-states --bulk-dir ~/Downloads/CA_2025-2026_csv --session 20252026
```

The import deliberately does **not** move the cursor. An export is a snapshot of
a whole session with no position in the update feed, so there is no high-water
mark to take from it, and writing one would strand every bill changed since the
export was built.

Open States documents the CSV format as experimental. The reader maps columns by
name with a few aliases and raises `BulkExportShapeError` listing the columns it
actually found if the shape has moved — it will not quietly import shifted data.
Pass `--session` for exports that omit a session column; it becomes part of each
bill's stable identity.

**Not ingested:** roll-call votes. `Bill` has no column for them and inventing
one is out of scope here; the `openStates` tRPC router already serves votes
live for the bill detail screen.

## Bill text: which version, and how it is stored

`fetchBillSource` (`apps/scraper/src/bill-text/fetch.ts`) fetches the
**operative** text — the most recent version by date, which for a passed bill is
the engrossed text, not what was introduced. The API returns versions
newest-first; a `.reverse()` here once assumed the opposite and stored every
bill's introduced draft. H.R. 7008 passed the House with a substitute adding a
photo-ID voting section, and none of it was in our copy.

The text is stored **complete, as sections**. The fetcher reads the version's
Formatted XML and `parseBillXml` splits it into sections that together hold
every character of the bill body. A public law is the exception: congress.gov
lists it only as HTML and USLM and seldom dates the enrolled version, so the
law sorts first. The enrolled bill is the law's text, so its XML is read
instead. Any other version that lists no XML is stored as one flat unit from
its Formatted Text. A failed or cut download throws, so the retry
queue tries the bill again, and the fetcher never substitutes an older version
for the newest one, which would present a different bill as the current one.
XML that downloads whole but cannot be divided into sections fails the same way
on every retry, so that version's Formatted Text is read as one flat unit
instead, with a warning. The words are the same; only section locators are lost.

`writeBillText` (`apps/scraper/src/bill-text/store.ts`) is the only writer of a
bill's text. In one transaction it writes a `bill_text_version` row, one
`bill_text_section` row per section, `Bill.textVersionId`, and `Bill.fullText`,
which holds the complete rendering of those sections. Writing unchanged text is
a no-op. State bills from Open States take the same path as one flat unit with
the version code `stored`.

### Text from the Congressional Record

A measure a chamber has just passed can have no text on Congress.gov for days. The Congressional Record usually prints it within a day. [`resolveBillSource`](../apps/scraper/src/bill-text/resolve.ts) picks a federal bill's text by this precedence:

1. The official text Congress.gov lists. It always wins, which is how a bill first read from the Record moves to its official text.
2. The text already stored for the bill, when it came from Congress.gov or the Record. A Record text is fetched once and then read back as stored. Without this, a GovInfo outage would remove the text from the bill's content hash and the bill would read as changed.
3. The Record text at the pointer the floor ledger holds.

[`locateRecordTexts`](../apps/scraper/src/bill-text/record.ts) finds that pointer. It lists the day's Record package (`CREC-YYYY-MM-DD`) and reads each granule's summary. A granule is a candidate when GovInfo's structured `references` name the measure and its `subGranuleClass` is not `ALLOTHER`, the class of general floor proceedings. Titles are not used: the proceedings on a measure carry its title too. For S.Res. 1011, granule `PgS6823-2` prints the text and `PgS6832` is the proceedings. A candidate only nominates a granule. `extractMeasureText` then has to find the measure's designation alone on a line, a body that opens like a measure, and the closing rule of underscores. If any of these is missing it returns nothing, and the bill waits. A wrong text would be explained to readers as the measure.

An unpublished day answers with an empty granule list, or 404, and is searched again on the next run. A published day that does not print the measure is searched again after six hours. GovInfo takes the same api.data.gov key as Congress.gov, `CONGRESS_API_KEY`.

A Record text is stored like any other, as a `bill_text_version` row with the code `crec`, a label such as "Congressional Record, December 19, 2026, page S6823", and the GovInfo details link. The brief writer is told what it is reading: its source block opens with "TEXT AS PRINTED IN THE CONGRESSIONAL RECORD (official version not yet published)" in place of "OFFICIAL BILL TEXT". When the official version is published it is stored under its own code and becomes the current text, and the brief is regenerated from it. The `crec` row is kept.

There is no size ceiling. `Bill.searchVector` indexes only the first 250,000
characters of `full_text`, because Postgres rejects `to_tsvector` input over
1,048,575 bytes. That window limits search recall for the tail of a very long
bill and nothing else: no brief, lens or summary reads through it. Searching
each section separately would remove it. That is follow-up work in #241 and is
not implemented. The bill detail API sends `full_text` whole up to 300,000
characters. For a longer bill it sends a notice with the section outline and the
official link instead (`packages/api/src/lib/content-detail.ts`), never the
opening of the bill presented as the whole.

## Upsert and change detection

`apps/scraper/src/utils/db/operations.ts` centralizes writes behind a discriminated-union `upsertContent(type, data)` (`type` ∈ bill | government_content | court_case). Each run:

1. Compute a SHA-256 over the type-specific key fields (title, summary, full text, status…).
2. Look up the existing row by its natural key (`(billNumber, sourceWebsite)`, `url`, or `caseNumber`).
3. **Unchanged hash** → skip AI entirely; backfill only missing AI assets.
4. **New bill without a source description** → generate the required description first. A bill with no summary source at all is skipped, unless a chamber has passed it.
   - **A new bill a chamber has passed** is never held back. When it cannot be stored complete (no text or summary yet, the run budget is spent, or generation fails), it is stored with its official facts alone: no description, no text and no brief. The reader shows it as passed and still waiting for its explanation. Its content hash leaves out the text and the summary, so it matches while neither is published and changes when either arrives. The arriving text then takes the ordinary changed path below. With no text or summary the outcome is `written`; in the budget and failure cases it stays `deferred`, so the retry queue still holds the bill.
5. **New or changed** → run the remaining AI pipeline, upsert via `onConflictDoUpdate`, append to `versions`.

### Completion and deferral

`upsertContent` distinguishes three outcomes:

| Outcome    | Meaning                                                                     |
| ---------- | --------------------------------------------------------------------------- |
| `written`  | Stored and as complete as its sources allow                                 |
| `skipped`  | Deliberately omitted; retrying unchanged source would reach the same result |
| `deferred` | Incomplete for a reason a later attempt may resolve                         |

New bills use an assembly path that generates required material before committing the bill and brief together. Failure leaves the bill available for retry. Existing content can refresh source fields while deferring missing enrichment. Read [operations.ts](../apps/scraper/src/utils/db/operations.ts) for the type-specific write and cleanup paths.

A `deferred` outcome does not by itself mean the cursor must stop. The source adapter must remember the unfinished item durably, as described below.

### The retry queue

A single monotonic cursor forces a false choice: advance past a bill we could
not finish and never see it again, or hold the cursor on it and stall every
bill behind one bad item. `scraper_retry` is the third option.

A `deferred` bill is written to `scraper_retry` — keyed
`(scraper_key, item_key)`, where `item_key` is `"{billType}/{billNumber}"` —
and the cursor then moves past it. Congress `--recent` runs use the same queue,
because a bill can leave the bounded recent window before its deferred brief is
generated. Each run drains what is due **after** fresh source records, so a
queue that has built up cannot push this week's legislation behind last month's
problem cases. The drain is capped at `max(10, source limit / 4)` for the same
reason, and retried bills deliberately do not feed the cursor: they sit behind
it by definition, so their timestamps could only drag it backwards.

Backoff doubles from 15 minutes and caps at a day, so a permanently broken bill
costs one attempt a day rather than one per run forever. Nothing is ever
dropped from the queue — dropping is the silent skip this table exists to
replace — but past 12 attempts the log escalates to an error. **Queue depth is
the health signal to watch:** rows are deleted the moment a bill lands, so a
non-empty table is a live to-do list.

The one thing that still holds the cursor is failing to _record_ the retry. An
unrecorded failure is a lost bill, and re-offering the whole page next run is
the cheap way to not lose it.

Two conditions bypass the queue entirely, because a retry would reach the same
answer: a bill congress.gov has published neither text nor a CRS summary for
(any later change moves its `updateDate` and puts it back in the feed), and a
bill too large to store whole.

### The new-item budget

`SCRAPER_MAX_NEW_ITEMS_PER_RUN` (default 10) caps how many items pay for AI
generation in one run. An item past the cap that we have never stored is
**not stored at all** and reported as `deferred`; one already in the database
gets its raw fields refreshed, skips the derived assets, and is still reported
`deferred` so the adapter can queue them for retry.

The cap counts **items that generate**, not new items, and each item draws at
most one slot however many assets it produces. A slot is claimed at the point
of generation, after each asset's own cache check, so a fully cached item costs
nothing and does not consume budget. Gating on "new" instead left the expensive
case uncapped: an existing bill whose content changed regenerated its brief and
its dual lens with no limit, which meant a backfill correcting stored text
ignored the budget almost entirely.

The daily Congress and Open States jobs set the budget to the size of their source window, so they never defer a bill for this reason. They write with the local model, which costs time rather than money.

A larger source window can therefore create deferred work without generating more content in that run. Size source limits and generation budgets together, then inspect the retry queue. Raising or bypassing the generation budget can invoke paid providers for many records.

Every derived asset must be gated on the budget for the cap to mean anything —
the dual lens in particular runs an agentic research loop. The article/summary/
image block, the lens, and the brief all claim through the
same per-item function.

`SCRAPER_FORCE_AI_REGEN=1` overrides the cache. An `isUsableSourceText()` gate
(`apps/scraper/src/utils/reprocessing-policy.ts`) refuses to feed AI any text
under 200 chars or that's mostly blank/all-caps/single-word lines — keeps the
model from "summarizing" garbage. Legislative headers (`SEC.`, `TITLE`,
`ARTICLE`…) are exempted so an all-caps bill heading doesn't get counted as
boilerplate. A companion `isUsableAIArticle()` checks a generated article is
≥500 chars and carries all four required section headings; both gates are shared
by the scrape path and the retroactive scripts.

## AI pipeline

Provider config lives in `apps/scraper/src/utils/ai/provider.ts`. The default text order is local inference, then OpenRouter, with deprecated direct DeepSeek used when neither modern provider is configured. Structured generation has its own provider order. `SCRAPER_FALLBACK_PRIORITY=primary` puts the Responses endpoint first for both text and structured output; otherwise it is an outage alternative. Structured results record the successful provider while existing lens cache identity remains stable. Search selection is independent (`SCRAPER_SEARCH_PROVIDER`); PDF vision fallback uses Gemini. Header artwork uses local FLUX by default, or the subscription-backed GPT image endpoint when `SCRAPER_IMAGE_PROVIDER=codex`. The scheduled header-art path falls back only to local generation; the older shared article-image helper can still use hosted BFL. See [host configuration](../deploy/big-mac/README.md#subscription-backed-header-artwork) for setup and verification.

Each new/changed item runs through:

1. **Summary** (`text-generation.ts`) — ≤100-char punchy summary, 8th-grade reading level.
2. **Article, for non-bill content** (`text-generation.ts`) — structured 4-section markdown: _What This Means For You_, _Overview_, _Impact & Implications_, _The Debate_; balanced across perspectives. Stored in `ai_generated_article`. Throws a typed `AIRateLimitError` on 429.
3. **Brief** (`bill-brief.ts`, bills only) — the structured document that replaces the markdown wall of text in the app: hook, stat tiles, before/after changes, affected groups, unknowns, glossary, optional prose. It is written from the complete bill: verbatim when the bill fits 60,000 characters, otherwise from notes on every section (`understandBill` in `bill-text/`). Each quote is found in the bill's sections and stored as the official span with a computed locator, or stripped if it is not there. Loaded political phrasing, or a claim that the bill is silent on something its text addresses, triggers one regeneration. The official CRS summary is non-quotable context. Cached in `content_brief` by `contentHash`. See [Article generation](./article-generation.md#the-pipeline).
4. **Dual lens** (`text-generation.ts`) — proponent/opponent arguments grounded in an agentic web-research loop, cached in `content_lens`. This is the most expensive step and the only one whose output is not reproducible: the same input can return different arguments, and the row is overwritten in place with no history. It is therefore cached on **its own inputs** (title + what it reads + article type + model version), not on the bill's overall `contentHash` — that hash also covers status and summary, so a routine action update ("Referred to committee" → "Received in the Senate") used to invalidate it and re-roll the dice. One such re-roll lost a finding that H.R. 7008 carried unrelated voter-ID provisions. A bill's lens reads the same understanding as its brief and is keyed on it. A court or government document has no sectioned source yet, so its lens and research read the first 24,000 characters (`windowedExcerpt`, the only place a source is cut), and its cache key is still its whole text.
5. **Imagery** uses source/search thumbnails and separately generated header art. `content-images.ts` writes header art to object storage and records metadata in `content_image`. Per-change brief artwork uses a separate path. See [the data layer](data-layer.md#source-records-and-derived-content).

The retired video feed no longer generates marketing cards or stores a `video` row.

Executive-order cards and article headers use the official White House
presidential-actions share image when both a source thumbnail and accepted
artwork are absent. The API selects this fallback by the stored `Executive Order`
subtype; other content keeps its existing behavior. Accepted artwork replaces
this generic fallback automatically. The fallback is official source branding,
not a depiction of the order’s policy.

### Header-art suitability review

`content-images.ts` generates a candidate with its selected image provider and
reviews centered crops before it uploads anything. Codex image mode uses
`gpt-image-2` generation and native Responses review; local mode uses FLUX and
the configured local multimodal model. If the local
review fails, it falls back to DeepSeek `deepseek-v4-flash-vision-exp`. Both
providers see the wide 2:1 crop used by the article header and the square crop
used by browse cards. They compare both crops with the source description and
check that the subject remains recognizable, the framing stays neutral and
professional, and the pixels contain no invented consequences, caricature,
readable text, logos, watermarks, or generation defects. Planning allows source-related reading activities and blank books, documents, or signs; it rejects requests for visible copy rather than treating those object names as writing. The rendered image must still pass both crop reviews before publication. If all three scene plans fail the readable-copy check, the item receives an `unsafe-visual-plan` rejection before image generation, with a bounded excerpt of the last plan retained as feedback. It becomes eligible again when its source hash or review style changes. Provider, schema, generation, and crop-review errors still fail the job.

The local review request constrains its response to the decision and reason JSON
schema. This prevents invented reason labels from unnecessarily depending on the
hosted fallback. The returned response is still validated for decision and reason
consistency before publication. Government artwork also receives a bounded
Section 1 excerpt from the official text when available, so a short feed summary
is not its only factual context. A rejection gives the visual planner one chance to regenerate with corrective
feedback. A second rejection is recorded in `content_image_review` with its
reasons and no new `content_image` row is written; any existing row is left
untouched. `--drain` counts that terminal rejection as completed and excludes
the same source hash and style version on later runs, so a recurring job cannot
spend forever on one unsuitable image.
For a bounded manual repair, `--type government_content --government-id <UUID>`
retries a selected missing or stale image even after a terminal rejection. It
keeps suitability review enabled, respects `--other-limit`, and cannot use
`--drain`; ordinary jobs still skip terminal rejections.

Network errors, malformed responses, and storage failures remain failed work;
they publish no new image and let the supervisor retry with its normal backoff.

`--skip-review` is an explicit manual outage mode. It publishes the first local
FLUX candidate without calling either reviewer, writes no review row, and
removes any review that described the previous image. Production jobs keep
review enabled.

Rows already in `content_image` predate this gate and are not retroactively
reviewed. The existing style version remains in place so enabling the review
does not trigger an archive-wide regeneration. If a generated image is absent,
the API still uses the source thumbnail when one exists, then the normal
content-type placeholder.

New bills that need an AI description generate it before the initial insert. A
provider outage therefore leaves the source item eligible for the next scrape
instead of persisting an incomplete bill that requires a manual repair.

### Bill headlines

Bill lists lead with `bill.headline`, a generated plain-language headline of
about 60–70 characters (80 at most). The official `title` can run past 250
characters, and the 100-character `description` is a sentence that the cap
sometimes cuts mid-thought, so neither reads well as the first line of a card.
The headline never replaces the official title, which stays on the record's own
page as source text.

A headline describes the source as it stood when it was written, so it is stored
with that `content_hash` in `headline_content_hash`. The API serves it only
while the two match; after a source change, cards fall back to the description
until a new headline exists. New bills get one before their first insert, and a
changed bill gets a new one in the same run. Generation is optional in both
cases: a failure is logged and never holds a bill back.

Headlines follow the description's lifecycle rules ("would" until a bill is
enacted) and are rejected rather than cut when they run long, end in an
ellipsis, or come back in Title Case. `backfill-bill-headlines` fills the
archive and retries failures. It requires a source and a limit, and it writes
only with `--apply` (and `--yes` on production):

```bash
pnpm --filter @acme/scraper backfill-bill-headlines --source congress.gov --limit 50
pnpm --filter @acme/scraper backfill-bill-headlines --source congress.gov --limit 50 --apply --yes
```

## Pipeline flow

```mermaid
flowchart TD
    fetch[Fetch and normalize source] --> hash[Compare source and asset hashes]
    hash --> reuse{Reusable assets?}
    reuse -->|yes| store[Refresh source fields as needed]
    reuse -->|no| budget{Source usable and budget available?}
    budget -->|yes| generate[Generate required assets]
    generate --> complete{Complete?}
    complete -->|yes| store
    complete -->|no| defer[Defer and record retry]
    budget -->|temporarily blocked| defer
    budget -->|no usable source| skip[Skip until source changes]
```

This is the bill path at a high level. Other content types have different minimum requirements; the implementation is in `utils/db/operations.ts`.

## Environment & provider-fallback contract

Each scraper declares its env requirements as a typed `ScraperEnvContract`
(`*.config.ts`), and `validateScraperEnv()` (`env.ts`) checks only the scrapers
that will actually run before any work starts — so a missing key fails fast and
loud instead of mid-run. The contract has four tiers:

- **`required`** — hard failure if absent (`POSTGRES_URL` everywhere;
  `CONGRESS_API_KEY` for congress).
- **`requiredAny`** — at least one of a group must be set. The text-AI group is
  `[OPENROUTER_API_KEY, LOCAL_LLM_BASE_URL, DEEPSEEK_API_KEY]`: the local
  endpoint is preferred, OpenRouter is the fallback, and DeepSeek is the direct
  text fallback. The `content-images` review uses the same local endpoint first
  and requires `DEEPSEEK_API_KEY` only when no local endpoint is configured.
  `--skip-review` bypasses both providers. The civic scrapers omit this group
  entirely (no AI).
- **`recommended`** — warn but proceed (e.g. `COURTLISTENER_API_KEY` for scotus).
- **`optional`** — image/stock/model overrides and the per-scraper item caps.

**Per-scraper item caps.** Each content scraper reads its own
`*_MAX_ITEMS` (`CONGRESS_MAX_ITEMS`, `FEDERALREGISTER_MAX_ITEMS`,
`SCOTUS_MAX_ITEMS`, `SCC_CVIG_MAX_ITEMS`, `CA_SOS_MAX_ITEMS`,
`FEDERAL_COURTS_MAX_ITEMS`) which bounds how
many source records that scraper pulls per run. The `--max-items` flag overrides
all of them for one run. This is distinct from `SCRAPER_MAX_NEW_ITEMS_PER_RUN`,
which caps how many fetched items may _pay for AI_ (see
[The new-item budget](#the-new-item-budget)).

## Maintenance, backfill & reprocessing scripts

The scrape path can defer new records and leave existing records needing enrichment. These commands repair stored content; source adapters and their retry queues handle records that have not landed yet. This section
also includes the manual retention command. All are `pnpm`-scripted in
`apps/scraper` and share the pipeline's database safety conventions.

| Command                      | File                            | What it fills                               | Safety                                                           |
| ---------------------------- | ------------------------------- | ------------------------------------------- | ---------------------------------------------------------------- |
| `reprocess-content`          | `reprocess-content.ts`          | Any derived asset across all content tables | **Read-only by default**; needs `--apply` (+ `--yes` on prod)    |
| `retroactive-briefs`         | `retroactive-briefs.ts`         | Missing/stale bill `content_brief` rows     | `--dry-run` to preview                                           |
| `bill-text`                  | `bill-text/cli.ts`              | One federal bill's text, analysis and brief | `--plan` makes no model call and writes nothing                  |
| `retroactive-lenses`         | `retroactive-lenses.ts`         | Missing/stale `content_lens` rows           | `--dry-run` to preview                                           |
| `backfill-bill-descriptions` | `backfill-bill-descriptions.ts` | Bills with no source/AI description         | `--apply` (+ `--yes` on prod)                                    |
| `repair-bill-descriptions`   | `repair-bill-descriptions.ts`   | Misleading or missing bill summaries        | Inventory first; manifest apply (+ `--yes` on prod)              |
| `backfill-bill-headlines`    | `backfill-bill-headlines.ts`    | Bills with no current headline              | `--source`, `--limit`, `--apply` (+ `--yes` on prod)             |
| `content-images`             | `content-images.ts`             | Missing or stale Storage-backed header art  | Inspect command limits and provider configuration before running |
| `bill-interest`              | `bill-interest.ts`              | Missing/stale editorial ranking assessments | `--dry-run` to preview                                           |
| `prune-bills`                | `prune-bills.ts`                | Bills outside the editorial retention set   | **Read-only by default**; needs `--apply` (+ `--yes` on prod)    |

The scheduled Congress refresh passes `--recent 80 --retain 50
--retention-days 90`; Open States uses the same retention settings after a
`--recent 100` refresh. PostgreSQL keeps bills active in that 90-day window,
every signed law for a year after its last action (most California laws are signed in
September and take effect on January 1),
every saved bill, every bill whose Trillion debate has a post or is cited by
another argument, and the global top 50 by saves, LLM-scored controversy, or
demonstrated outside attention. It deletes only from the refreshed jurisdiction
and returns aggregate counts rather than bill rows. The standalone command is
for manual inventory and repair, not routine scheduling.

`bill-interest` reads the stored structured brief and dual-lens research. It
stores three 0–100 scores plus a short reason, model version, and bill content
hash. Popularity never comes from the model; retention counts real saves. A
changed content hash invalidates the old assessment until the scheduled scorer
replaces it. Retention protects missing and stale assessments, so scoring must
succeed before an older bill can become eligible for deletion.

`repair-bill-descriptions` is the focused repair path for the short summary
shown on bill cards. It is bounded and read-only by default:

- Inventory accepts either repeatable `--id` values or a positive `--limit` up
  to 1,000. `--source` can restrict selection to `congress.gov` or
  `openstates.org`.
- A normal inventory selects missing, overlong, or lifecycle-invalid summaries
  for non-enacted measures. Correct summaries and enacted bills are skipped;
  explicit IDs force those checks to be revisited. Rows without a stored
  official summary or full text are skipped rather than fetched upstream.
- Use `--generate --output <manifest>` to create candidates from the stored
  title, official summary/full text, status, and action record. The manifest
  records the old description, content hash, source and action fingerprints,
  and the generated candidate for review. Generation changes no database row.
- Apply with `--apply --manifest <manifest> --yes`. Each row is re-read and
  rejected if its source evidence, lifecycle actions, status, or description
  changed after generation. A successful apply updates only `bill.description`;
  content hashes, source fields, briefs, lenses, and images remain untouched.

Example:

```bash
pnpm --filter @acme/scraper repair-bill-descriptions --source congress.gov --limit 100
pnpm --filter @acme/scraper repair-bill-descriptions --source congress.gov --limit 100 --generate --output /tmp/bill-description-repairs.json
pnpm --filter @acme/scraper repair-bill-descriptions --apply --manifest /tmp/bill-description-repairs.json --yes
```

`reprocess-content` is the most general and the model the others follow:

- **Read-only unless `--apply`.** It first prints an inventory per content type
  (rows, usable source text, missing article or brief, selected) and
  exits without writing. Production writes additionally require `--yes`, and
  `--apply` refuses to start without a text-AI provider and an image provider so
  a run can't silently leave rows half-generated.
- **`--mode missing`** backfills only rows that fail a gate (`needsReprocessing`:
  no usable source text, no valid article, or no structured bill brief);
  **`--mode replace`** (the default) regenerates every derived asset.
- **`--assets images`** limits work to source/search thumbnails;
  **`--assets briefs`** limits work to structured bill or court briefs; and
  `--assets all` (default) regenerates long-form text and dual lenses too.
- Selection can be scoped with `--type`, `--limit`, `--id`, and `--after-id`
  (resume-after-UUID, single-type only), at `--concurrency` 1–5.
- **Missing source text is re-fetched, not skipped.** When a row's `full_text`
  is empty/unusable, `refreshSourceText()` (`utils/source-refresh.ts`) re-pulls
  it from the origin — congress.gov text API for bills, the Federal Register
  `body_html_url` for government content, otherwise a readability-style HTML
  strip → Markdown — and only proceeds if the recovered text passes
  `isUsableSourceText()`. Recovered text gets a fresh content hash so downstream
  assets regenerate against it.
- **Success is re-queried from the database**, not inferred from provider
  responses: after the run it reloads the processed rows and counts only those
  that persisted a valid article or structured bill brief. Partial/failed
  IDs are printed for a targeted retry, and rate-limit failures re-raise
  `AIRateLimitError` so an orchestrator can back off.

## Optional text and search outage fallback

`SCRAPER_FALLBACK_BASE_URL` adds a Responses-compatible endpoint after the
ordinary text and structured providers. `SCRAPER_FALLBACK_MODEL` defaults to
`gpt-6-luna`; an optional `SCRAPER_FALLBACK_API_KEY` authenticates to the proxy.
The proxy manages its own credentials. Native web search retries the whole
request with the fallback provider's own tool so source citations remain
available. An uncited fallback response is rejected; some OAuth endpoints do not
expose native search even when text and JSON generation work. Court briefs retain the selected provider's model provenance through
their existing candidate loop. An aborted text request does not start fallback.

This setting is independent of the preferred `LOCAL_LLM_BASE_URL`. Enabling an
outage fallback preserves the existing dual-lens cache key. See
[host setup](../deploy/big-mac/README.md#optional-oauth-backed-fallback) for the
container address and deployment procedure.

### Independent search with Tavily

`SCRAPER_SEARCH_PROVIDER=tavily` uses Tavily directly and requires
`TAVILY_API_KEY`. The adapter makes one bounded `basic` request per search with
automatic parameter selection disabled. It returns up to five HTTP(S) source
URLs and their snippets, with no generated answer or separate LLM summary.
The research agent still opens promising pages through its existing fetch tool;
search snippets do not become verified source text.

A failed or exhausted Tavily request does not switch to billed hosted search in
this mode. The default `hosted` mode preserves existing behavior and uses a
configured Tavily key as an outage fallback. The OAuth setting continues to
control text generation independently. See
[free-tier host setup](../deploy/big-mac/README.md#free-tier-search-with-tavily).

## Federal court dockets

Most lawsuits that make the news are still in progress in a federal district or appeals court. The `federal-courts` source follows them from the courts themselves: each court's case-management system (CM/ECF) publishes a free RSS feed of recent docket activity. CourtListener is not involved.

A feed item is a notice that something was filed. It carries the docket number, the case name, the court's name for the event ("Order on Motion to Dismiss") and a link to the document. The document itself needs a paid PACER login and is never fetched. The source therefore knows that a judge ruled on a motion, and never what the ruling says.

Each run does four things, in this order:

1. **Read every registered feed.** [The court registry](../apps/scraper/src/scrapers/federal-courts-registry.ts) lists 79 district courts and 7 appeals courts, each with its feed format; the parser takes the URL and docket-number shape from that format. The other 15 districts and 6 circuits publish no feed. The run makes one request per court. One court's failure is logged and skipped. The run fails only when more than a quarter of the feeds fail.
2. **Store the notices** in `court_feed_entry`, one row per feed item. One docket entry can carry several event names, and the feed lists it once for each, so a row is identified by the entry's `guid` and the event name. A notice already stored is left alone, which makes a rerun safe.
3. **Match the news leads.** A story about a lawsuit waits in `court_news_lead` until its case shows up among the stored notices; a matched case is watched. [News leads](#news-leads) explains why. A failure here is logged and does not fail the run.
4. **Rebuild each watched case.** `court_watch` names the cases Billion follows. Each active watch becomes a `court_case` whose `fullText` is a newest-first timeline of its stored notices. The timeline is a pure function of those notices, and a case whose text and stored steps have not changed is not rewritten, and a row written before steps were stored is filled in on the next run.

**Why hourly.** A feed reaches back about 20 hours. The supervisor's `federal-courts-hourly` job reads well inside that window, so one failed run loses nothing. A full day without a run leaves a hole in every watched case's timeline that cannot be filled later.

**What is kept.** [The entry-type registry](../apps/scraper/src/scrapers/federal-courts-entry-types.ts) sorts each court event name into a major step, a minor step or noise, and gives it a one-sentence label written to the [reader rules](reader-rules.md). An event name no pattern knows is a minor step, shown under the court's own name. Noise, such as a lawyer's notice of appearance, is never stored, and a notice the feed has moved past cannot be read again, so the registry errs toward storing: the broad noise patterns never apply to a name that mentions an order, a judgment, a ruling or another decision, and only a short housekeeping list (deadlines, out-of-state lawyers, transcripts) is noise when it names an order. A label never states an outcome the event name does not: CM/ECF names a request by what it asks for, so "Alter Judgment" is a request and is labelled as one. Three labels say the whole case ended: "The court ended the case.", "The side that sued dropped the case." and "The court gave its final decision." The feed carries only the event's name, and the same name can end one part of a case, so a watched case's timeline reads each name with what the case number and its notices show. On a multidistrict litigation (MDL) docket, numbered "-md-", "-mn-" or "-ml-", every member case's dismissal is entered too, so a dismissal there reads as one grouped case ending and is a minor step. In a criminal case with several defendants, a judgment decides one person's part, and a reopening reopens one person's part. The feed title numbers each defendant's docket under the shared number, as in "3:24-cr-02434-3", and the notice stores that number. A notice from a defendant numbered above 1 marks the case as charging several people even when the caption does not say "et al" and no other defendant's notice is stored. Courts also write the caption's "et al" as "et el" or "et. al.". In a civil case whose caption says "et al" or "Schedule A", a voluntary dismissal that does not say it covers the whole case reads as dropping some claims or parties. Undoing an ending reads as reopening the case only when it undoes the whole ending: an order that vacates a judgment and dismisses the case ends it, an order that vacates a hearing reopens nothing, and an order that vacates a dismissal "as to" one party brings part of the case back. One docket entry can carry several event names, such as "Opinion and Order" and "Order Dismissing Case". The timeline shows the step that ranks highest after context, and among major steps an ending or a reopening of the whole case comes first. Context only lowers a step: it never turns noise into a step or a minor step into a major one, so storage and retention go by the name alone. An administrative closing pauses a case and reads as "The court closed the case for now." Some courts date a notice centuries ahead, such as ilcd's "30 Dec 3926", and the parser skips a notice dated more than a day after the read. The 86 feeds carried 59,614 items in one read on Dec 21, 2026, about 70,000 a day: 8% major, 64% minor and 28% noise. To hold the table to a few hundred thousand rows, a major step is kept for 30 days and a minor step for 3. A watched case, active or closed, keeps every stored notice, because those rows are its timeline.

**Why no briefs yet.** A brief, a lens or header art written from a filing notice would be invented from a case name. `court_case.source_kind` records what a case's text is, and [`COURT_SOURCE_KINDS`](../packages/validators/src/court-source.ts) says whether each kind can be explained. A `docket_feed` case is stored and shown, and `upsertContent`, `reprocess-content`, `retroactive-lenses` and `content-images` all skip it. The scraper also writes each case's steps to `court_case.timeline` (date, plain words, the court's own event name, major or minor, document link, and whether the step ends or reopens the case, read in the case's context like the status line, so an MDL member dismissal or one defendant's judgment never marks the case ended) and a one-line `description` ("Latest: …") from the newest major step, so the readers and lists never parse `fullText`. The apps and the web reader show these cases as a timeline card (see [Frontend](frontend.md)). Document text, and with it a real brief, would need PACER access and is separate work.

**Choosing cases.** Watches come from three places. A person adds one with `court-watch`; see the [CLI guide](../apps/scraper/README.md#watch-a-federal-case). The `court-watch-scout-daily` job adds cases whose names look important, with `added_by = 'scout'` and a one-sentence reason. [News leads](#news-leads) add the cases that are in the news, with `added_by = 'news'`. A new watch shows the notices already stored for that case and everything the feed carries afterwards. Closing a watch stops the refresh and keeps the case.

**How the scout chooses.** It reads only `court_feed_entry`, so it knows what a case is called and which kinds of filing the court recorded, and nothing else.

1. **Candidates.** Every case with a stored notice in the last 7 days that has no watch, active or closed.
2. **A cheap filter first.** [The prefilter](../apps/scraper/src/court-scout/prefilter.ts) keeps a case that took a major step or whose name shows a party readers care about: the United States, a state, a federal department or agency, or the President. It also keeps any case with the federal government on one side and a public party or an organization on the other. That reading of the two sides is the same one that ranks the case, described below, so a case can never rank as a group's suit against a cabinet officer and still be dropped for lacking a signal. It drops routine kinds: criminal dockets and criminal appeals (the United States against a person at a court of appeals, whose docket has no criminal marker), pension-fund collection suits, habeas petitions, Social Security benefit appeals, and the immigration filings people bring one at a time by the hundred each week (habeas and mandamus petitions against the immigration agencies, and petitions for review against the Attorney General). A case that names a federal official stays in despite the first two, and a public party stays in despite the immigration ones. A public party or an organization suing the federal government stays in despite the prisoner and benefits rules, so a civil-liberties group's suit against the Bureau of Prisons or the Social Security Administration reaches the model. An immigration agency is always a federal party but is not itself a reason to keep a case, so a person's suit against ICE or USCIS reaches the model only after the court has ruled or taken another major step, while a group's or a government's suit against it is a fight with the federal government. At most 300 cases go on, ranked by who is suing whom. Each side of the caption is read as the federal government (an agency, the United States, or a cabinet officer such as Kennedy, Bessent or Mullin named as the whole defendant; a plaintiff named Rubio, Turner or Mullin is a person, and so is a defendant named Turner when the United States is the plaintiff), a public party (a state, city, county, advocacy group, university, union, newsroom or tribe), an organization (a group, a name with "Inc.", a name joined by "&", an acronym such as DSCC, or a group named for its state, such as CLEANAIRE NC), a company (a name with LLC, Corp., Co., Ltd., L.P. and the like, or a hospital, drugmaker or insurer), or a person. "Inc." alone does not make a company because groups incorporate too, as in "Gun Owners of America, Inc." and "True the Vote, Inc."; a business named only with "Inc.", such as Visa Inc., therefore ranks with the groups. A group's word such as Foundation, Coalition or Network makes a group whatever else the name says, and a company word decides over "Inc.", so "Enorama Pharma Inc." is a company. A federal body counts without "United States" in front when its name is the whole party, as in "Department of Justice", "Office of Management and Budget", "TSA" or "MSPB"; "California Department of Justice" stays a state's. A company that owns a newsroom, such as WP Company LLC for the Washington Post, is the press. A transit authority or a school board is a public party. A public party against the federal government ranks first, then an organization against it, then a company against it, then public parties against anyone else, then a person against an agency. A major court step and then the newest notice break ties. The order matters because a person suing an agency is the most common federal case: ranked by agency alone, those suits filled every slot in a week of December 2026 feeds and kept out every state's suit against a cabinet officer.
3. **A model scores the rest.** It sees 25 cases at a time, each as its name, its court and its filing types, and gives each a 0 to 100 public-interest score and a one-sentence reason. It is told to say only what the name shows, such as who is suing whom, and not to guess the subject. Answers about cases it was not given are dropped, and scores are clamped to 0 to 100. A batch every model fails is skipped and tried again the next day. The run reports how many batches failed and exits with an error when more than half did, so a model outage does not pass for a quiet day. Such a run adds no watches, because the few cases scored are not the day's best; the supervisor's retry then has the whole allowance and scores every case again. The model order is the same as for briefs, local model first.
4. **A few are watched.** Cases scoring at least `COURT_WATCH_SCOUT_MIN_SCORE` (default 60) are watched, best first, up to `COURT_WATCH_SCOUT_MAX_NEW` (default 5) new watches per UTC day. A second run the same day finds the allowance used and does nothing, so the job is safe to repeat. The allowance counts `court_watch.scout_added_at`, which a person re-adding a scout watch does not clear, so taking over a pick does not free a slot. The watchlist stays small on purpose.

**Why a closed watch stays closed.** Closing is a person's decision that readers should stop following a case. The scout never sees a closed case as a candidate, and its insert does nothing when a watch already exists, so a case someone closed cannot come back however high it would score. Only `court-watch add` reopens one. The scout also closes the watches no person added: a scout or news watch with no stored notice for 60 days is closed, counting from the day it was added when it never had one. A watch added by hand is never closed automatically. A case the scout closed is closed in the same sense, and stays so.

**What the scout cannot see.** It never reads a filing, so a quiet case with big stakes and an unremarkable name scores low; Harvard's suit against the Department of Homeland Security scored 40. News leads cover that gap for cases that are reported on. Criminal prosecutions are all filtered out, so a prosecution readers follow needs a manual watch. Run `court-watch-scout` without `--apply` to see the ranked list and each reason before trusting a change to the prompt or the filter.

### News leads

The cases readers ask about are the ones in the news this week, and neither the feeds nor the scout can find them alone. A court feed says that a case had a filing, and never that anyone cares. A headline says a case matters, and never gives its docket number. News leads join the two: the headline is the signal, and the feed supplies the case.

**Why matching has to wait.** A case appears in a feed only on a day it has a filing, and a feed reaches back about 20 hours. One read of all 86 feeds on Dec 22, 2026 held 55,698 notices and almost none of the lawsuits in that day's headlines. So a story cannot be looked up when it is read. It is stored as a lead, and every hourly feed read checks the waiting leads against the cases with a notice in the last 3 days. A lead is matched within the hour of its case's next filing, and a busy case files most weeks. Courts publish no list of cases of public interest that could replace this.

**Collecting leads.** The `court-news-leads` job runs twice a day.

1. **Search.** [A fixed list of Google News RSS searches](../apps/scraper/src/court-news/news-feed.ts), each limited to the last two days, returns a few hundred headlines. The same article from two searches is kept once, and the same headline under several mastheads becomes one story with several article links.
2. **Read.** [The local model reads the headlines](../apps/scraper/src/court-news/extract.ts) 20 at a time. It keeps a headline only when it is about one civil lawsuit or appeal that is, or may be, in a U.S. federal court; state courts, criminal trials, sports eligibility disputes and foreign courts are dropped and never stored. A lawsuit whose court the headline does not give is kept: only federal cases are in the feeds, so a state case never matches. For a kept headline it names who is suing and who is sued, says whether each is part of the federal government, and writes one plain sentence about the dispute.
3. **Check.** A party whose name is not made of words in the headline is dropped as invented. The model may add how a court would write a party ("CMS" becomes "Centers for Medicare & Medicaid Services"); those spellings are only ever used to find captions, and are never shown. A story that no case name could match is not stored: one that names a single side, unless the other side is the federal government, or one whose only names are words like "states".

A story already stored is not read again. A lead lasts 21 days from the article's date.

**Only the local model.** Collecting and matching use the local model (`LOCAL_LLM_BASE_URL`) and never a hosted one, because they run many times a day and nothing in them is worth paying for. Without a local model, or while it is down, a run logs a warning and skips the model's part: the collector stores no leads and the next search reads the same stories again, and the hourly match leaves the leads waiting. The feed read itself never depends on the model.

On Dec 22, 2026 the seven searches returned 379 headlines, which came down to 328 stories. The local model read them in about eight minutes and called 153 a federal civil case; 72 of those named enough to be kept. Stories that are not kept are read again by the next run, since nothing records them.

**Matching.** [The matcher](../apps/scraper/src/court-news/match.ts) compares party names with the two sides of a case name, after removing the words every caption shares, such as "State of", "et al", "Department" and "United States". A short name must be a whole side: "California" is `State of California et al`, and is not `California Coalition for Women Prisoners`. A name of three words or more may sit inside a longer side. A case is a candidate in two situations:

- A party from each side of the story is on opposite sides of the case name. "FTC sues Roblox" fits `Federal Trade Commission et al v. Roblox Corporation et al`.
- The story is a dispute with the federal government, and the party that is not the government is on its own side of the case name. A federal defendant can be written as any department or official, so "California sues CMS" must be allowed to fit `State of California v. Oz`. A federal party's name alone never makes a candidate: an official such as the Defense Secretary is sued in hundreds of cases.

A party on the wrong side is no match: a story about California suing DraftKings does not fit `Zhen v. DraftKings, Inc.`. Criminal dockets are never candidates.

The same state can have a dozen open suits against the government, so a name match is not enough. [A model is shown](../apps/scraper/src/court-news/confirm.ts) the story and up to 8 candidates, the surest first, and picks one or none. It must first say who the second name in its pick is. It is told that an official it does not recognize does not fit, that the story's case may not be in the list yet, that a story about a new lawsuit fits a newly opened case and not one with a judgment, and that a wrong pick is worse than no pick. The names of the cases it turns down are remembered on the lead, written the way the matcher compares them ("garcia v. noem").

**Why a decline remembers a name.** "If two cases fit equally well, none fits" works only while the look-alikes are in the same list. A story about Garcia suing ICE can match a dozen `Garcia v. Noem` habeas cases. If the model turned those down and a new `Garcia v. Noem` later filed alone, it would look like the only fit. So a case whose name the model already turned down is never picked, whichever court it is in and however late it files. If the model picks one anyway, the pick is dropped and the run prints a warning naming the story and the case.

The name remembered is the part the matcher compared. When the story names both sides and the case names both, that is the whole case name. When the story names one party against the government, the matcher compares only that party, because the government's side can be written as any agency or official. Filers spell it many ways: the day's feeds had `immigration customs enforcement`, `immigration customs enforcement ice`, the misspelt `immigration custom enforcement`, `noem`, `lyons` and `todd lyons` in suits against ICE. So such a decline is remembered as the party against the government, `garcia v. <federal>`, and it covers every one of those spellings, the ones that do not read as federal included. Cases already turned down also stay in the list the model sees, so a new case that names the government's side as the story does, such as `Garcia v. Department of Homeland Security` for a story about Homeland Security, is judged beside them. The model is asked only when the list holds a name it has not turned down, so an hourly run with nothing new makes no model call. The cost is a missed case. A state's new suit is not matched when the model already turned down a suit with the same name for the same story. For a story that names one party against the government, that is any earlier suit by the party that the matcher found on the party alone.

Against the 24,019 cases stored from one read of every feed that day, 5 of the 72 leads were matched, to three cases: the FTC's suit against Roblox (three stories), Harvard's suit against the Department of Homeland Security, and Missouri's suit against TikTok. The model turned down every candidate for the nine other leads that had one. Among them was the story about California suing CMS. That case was probably `State of California v. Oz`, opened the day before, whose only notice so far was a kind the feed table does not keep. The model was shown California's other suits and rightly took none, and the lead waits for the new case's next filing.

Matching errs toward missing a case, and the model's answers vary from run to run. Earlier runs the same day, with looser rules, picked `City of New York v. Asher` for a Lake Ontario story and a Defense Secretary case for a story that never named who sued. Both are now tests.

**A lead's life.** `court_news_lead.status` is `unmatched`, then `matched` or `expired`, and neither ending is left again. A check constraint keeps the matched case columns in step with the status.

**From match to watch.** A matched case gets a watch with `added_by = 'news'`, and the lead's sentence as its reason. The lead keeps the article links, so the watch can cite them; the links are Google News redirects to the outlet's page. News watches skip the scout's score and have their own limit, `COURT_NEWS_LEADS_MAX_NEW` (default 10) new watches per UTC day. Once the day's watches are used, no lead is asked about until the next day, even one whose case is already watched, because a pick of an unwatched case could not be kept. A case that already has a watch, closed ones included, keeps it unchanged, and the lead is still marked matched. The lead is marked and the watch added in one transaction, so a run that dies between them leaves neither, and a second run that read the lead before it was matched adds nothing. Every step reads stored state, so a rerun or a run after a crash adds nothing twice.

**Time limits.** Matching runs inside the hourly feed job, before the watched cases' timelines are rebuilt, so a matched case gets its timeline the same hour. The supervisor stops a job that prints nothing for 30 minutes. Each lead the model is asked about prints a line, one answer may take at most 2 minutes, and a run stops asking after 10 minutes. The leads left over wait for the next run.

**What news leads cannot do.** A headline that does not say who is suing ("Judge blocks Trump asylum restrictions") has nothing to match, and many headlines about rulings are like that. A case with no filing in the 21 days after its story is missed, as is a case in one of the courts with no feed. The confirming model sees a case name and filing types, not the complaint, so it can confuse two suits between the same parties, and it misses a case filed against an official it does not know. Run `court-news-leads` without `--apply` to see the leads and the matches before trusting a change to a prompt.

## Bill news scout

The scrapers walk what congress.gov and Open States say changed, and most of it is routine. The bills readers ask about are the ones in the news this week, and a bill can be in the news before it reaches the top of either feed. The `bill-news-scout` job reads the news, finds the real bill behind each story, and adds the most covered bills Billion does not hold, up to ten a run. It replaced a weekly manual search.

**Free and local only.** The job uses Google News RSS, the local model (`LOCAL_LLM_BASE_URL`), the Congress.gov API and the Open States API, and never a hosted model, because nothing in a weekly search is worth paying for. Without a local model it logs a warning and stops before it searches.

**How a story becomes a bill.** [The code](../apps/scraper/src/bill-news/run.ts) runs these steps, and the supervisor runs it every Tuesday at 09:00 as `bill-news-scout`.

1. **Search.** [Ten fixed Google News searches](../apps/scraper/src/bill-news/run.ts), such as "senator introduces bill" and "Texas bill filed legislature", each limited to the last seven days. A bill stays in the news for days after it is introduced, so the window is wider than the two days [news leads](#news-leads) use. The same article from two searches is kept once, and near-identical headlines become one story, as for news leads.
2. **Read.** [The local model reads the headlines](../apps/scraper/src/bill-news/extract.ts) 20 at a time. For each it says whether the story is about one specific bill or resolution, which legislature it belongs to (Congress, California, Massachusetts, North Carolina, Texas, or another state), the bill's name if the headline gives it, and one plain sentence about what it would do. It may give the bill's number only when the headline writes it, and the job checks that the headline really contains it, so a number the model remembered is thrown away. A story about another state is skipped, because Billion holds only those four states and Congress.
3. **Find the bill.** A written number is looked up directly: congress.gov in the current congress, or Open States in the state's newest regular session. The congress comes from the date, since each starts on January 3 of an odd year. Without a number the job builds candidates, from federal bills congress.gov changed in the last 14 days or from an Open States search of the state's session, keeps those whose titles share at least two distinctive words with the story, and shows up to 8 to [the model](../apps/scraper/src/bill-news/confirm.ts). It must pick one or none, and is told that a wrong pick is worse than none. This is the same shape as news-lead case matching.
4. **Pick.** Stories are grouped by bill and ranked by coverage: each story, plus every outlet that ran the same story. A bill is skipped when it is already in `bill` (the table's unique key is the bill number with its source), when a federal bill with the same title is stored for the same congress (House and Senate companions share a title, so the DEATH BETS Act is both S. 4035 and H.R. 11160, and readers would otherwise see one law twice), when its title is ceremonial (naming a post office or building, commemorating, recognizing, honoring or congratulating, or an awareness day, week or month), or when congress.gov has published no text for it yet. A resolution that takes a position, such as "expressing the sense of the Senate that", stays. The job takes the top `BILL_NEWS_SCOUT_MAX_NEW` (default 10).
5. **Add.** With `--apply`, federal picks go through the congress scraper's targeted path and state picks through the Open States targeted path, one call for each congress or state session. These are the paths behind `--bill`, so a pick gets the same text, brief and header art as any other bill. One group failing is logged and the others still run. The job exits non-zero only when every group failed.

**Why it is safe to rerun.** The run keeps no state of its own. A bill added this week is in `bill` next week and is skipped, so a failed or repeated run adds nothing twice and the next run reaches the bills that missed the limit.

**Bill numbers.** A pick's `bill_number` comes from the scrapers' own formatters, so it matches what ingestion will store: `H.R. 1234`, `S. 56`, `H.Res. 1694` for federal bills and `TX HB 271 (90R)`, `CA AB 1 (2027-2028)` for state bills. Each pick is a `ScoutedBill`, which is either federal (with a congress) or state (with a session and identifier), plus the stories that mention it. Jurisdictions are one table in [`bill.ts`](../apps/scraper/src/bill-news/bill.ts); supporting another state means a row there and the supervisor's job for it.

**Open States budget.** The free Open States key allows about ten requests a minute and a few hundred a day, and the production jobs share it. One run spends at most 60 requests, 6 seconds apart. Stories that write a bill number are resolved first, then the most widely reported, so a spent budget costs the weakest stories; the rest print as unresolved. The first failed Open States request, after its retries, ends state lookups for the run, because a 429 means the day's quota is gone and every later call would only wait out another backoff.

**What the scout cannot do.** It reads headlines, not bills. A story that never names the bill, or whose bill is one of several on the same subject, is left unresolved, and the model may still pick a wrong bill when two titles are close. Run `bill-news-scout` without `--apply` to see every pick, and every story skipped with its reason, before trusting a change to a prompt or to the search list.

## California statewide polling

The `ca-election-polling` adapter reads PPIC's published likely-voter PDF
crosstabs into one `civic_api_cache` record per report. It preserves the original
PDF text privately, a SHA-256 hash, field dates, publication date when reported,
methodology, question-specific samples, and every published response share.
Rounded shares remain unchanged, including totals of 99 or 101. Poll samples are
never vote counts. The API matches a whole statewide observation to the current
election and exact contest wording before showing it.

Discovery inspects the PPIC survey index for October through December 2026
California government surveys and follows supported likely-voter PDF links.
PPIC sometimes blocks the HTML index or publication pages while serving PDFs.
When the index is blocked, the adapter logs that it is refreshing only its
explicit researched catalog. The initial catalog contains the October 2026
report, with its October 27 publication date verified against the publisher's
press release. This fallback refreshes revisions of that report but cannot
promise discovery of new reports while HTML access is blocked. New discovered
publications without a supported PDF or parseable observations fail visibly.

The parser selects the statewide likely-voter column by PDF coordinates and
excludes repeated demographic tables. The October report must retain all 15
expected observations before a revision can replace its stored record. Repeated
runs upsert the same report atomically. Separate reports keep separate cache
identities, so a newer governor-only poll does not erase an older proposition
poll. The daily supervisor job fetches at most four reports with concurrency one
and a generation budget of zero. Registration and scheduling require deployment
before they affect production.
