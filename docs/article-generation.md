# Article Generation

How a scraped bill becomes something a person will actually read.

## The problem with the old article

The original pipeline produced one markdown blob per content item — four `##`
sections (What This Means For You / Overview / Impact & Implications / The
Debate), roughly 700–1000 words, rendered as-is in the app.

The prose itself was fine. The prompt was careful about nonpartisan framing,
about not treating sponsor claims as results, about naming removed oversight
rather than calling it "streamlining". The problem was structural:

- **It's a wall.** The reader gets one decision — read all of it, or none of
  it. Nothing is scannable, so the scroll bar does the persuading.
- **Everything looks equally important.** A $200B authorization, a definition,
  and a hedge about uncertainty all render as body paragraphs.
- **Provenance is prose-shaped.** The article could quote the source, but a
  quote is just italic text; nothing checked it was real, and nothing linked it
  back to a section.
- **It can't be reused.** The blob can't fill a card, a stat tile, a
  notification, or — eventually — a video storyboard. Every downstream surface
  has to re-parse English.

This violates the Bradbury Principle in the most ordinary way: a reader who
bounces off paragraph two leaves with nothing, not even curiosity.

## The brief

A **brief** is the same analysis stored as typed pieces instead of prose. The
canonical shape lives in [`@acme/validators`](../packages/validators/src/bill-brief.ts):

| Field          | What it is                                      | Why it's its own field                                                       |
| -------------- | ----------------------------------------------- | ---------------------------------------------------------------------------- |
| `hook`         | One sentence naming the biggest concrete change | The floor: a reader who reads nothing else still learns one true thing       |
| `facts`        | ≤4 figures — money, deadlines, scope            | Scannable without reading                                                    |
| `changes`      | ≤5 provisions as `before` → `after`             | Forces current law to be stated separately from the proposal                 |
| `affected`     | ≤4 groups with a `direction`                    | "Who does this land on" is the question people actually have                 |
| `unknowns`     | 1–3 things the text does not settle             | Required, so the brief can't read as more settled than the source            |
| `terms`        | ≤5 glossary entries                             | Jargon gets defined instead of avoided                                       |
| `whyNotBefore` | Optional cited historical context               | Answers the obvious follow-up without guessing at motives                    |
| `deepDive`     | One optional long-form markdown article         | Lets an interested reader keep reading without turning the brief into a wall |
| `reading`      | ≤4 researched outside articles                  | Follows the Bradbury Principle with real next steps                          |

The reader can stop after the hook, after the tiles, after the changes, or go
all the way into the source text — and every stopping point is coherent.

### What the types enforce

Editorial guarantees are encoded in the schema rather than trusted to a prompt:

- **`kind` is mechanical, never evaluative.** `creates` / `repeals` / `expands`
  / `restricts` / `requires` / `waives` / `funds` / `transfers`. A brief can say
  what a provision _does_; it has no vocabulary for saying whether that is good.
  Adding an evaluative member here would break the guarantee.
- **`before` / `after` splits current law from the change.** That blur is where
  accessible summaries usually go wrong — describing a proposal as if it were
  already the state of the world.
- **`direction` tops out at `mixed` / `unclear`.** The model can decline to
  score a group instead of inventing a counterweight to balance the list.
- **`unknowns` is non-empty.** There is no valid brief that claims to have
  settled everything.
- **Legal status is derived, not generated.** `deriveBillLifecycle()` combines
  the latest source action with the full action record. It distinguishes a
  chamber passage, a resolution adopted by a chamber, and enactment, so a
  proposal's effects stay conditional until the source records that it became
  law. A funding eligibility condition is described with its covered recipients
  and scope; it is not expanded into a blanket ban on the underlying activity.

### Editorial voice

Briefs use direct, declarative headlines and familiar descriptions of what would change. The writer assumes no prior interest in politics: bill numbers, agency acronyms, and legislative mechanisms do not substitute for an explanation. A short source does not need a long article; optional deep dives normally aim for 150–350 words, with less when the subject needs less.

### Length

A reader skims a card in one look, so each field has a word limit in `BRIEF_WORDS` ([`bill-brief.ts`](../packages/validators/src/bill-brief.ts)): 25 for the summary, each before and after line and each change's short summary; 50 for the opening paragraph; 15 for an affected group's takeaway. Every sentence aims for 20 words and one idea. The field descriptions, the prompt and the check read the same table. The hand-written seed briefs fit every limit.

The limits used to be character caps, such as 240 characters for a before or after line, which allow about 40 words. Gemma 12B wrote well under them. Qwen4, the local model since December 7, 2026, treats a cap as a target: in production, 48% of its after lines reached 80% of the cap. Word limits are lower and stated as ceilings, not targets.

`findWordiness` names every field past its limit, every sentence past 25 words and every sentence that only states legal status, such as "It is a proposal only." The app shows status on every page, so that sentence is filler. Each finding joins the bounded retry with the other copy checks. A second draft that still runs long is kept and logged, because a long brief is still better than none.

Plain text is valid. The writer no longer regenerates a brief because each paragraph lacks a bold phrase. Excess emphasis in short fields can trigger the existing bounded retry; quotations stay untouched. The prompt also forbids a manufactured twist and warns against treating deleted or superseded amendment language as an additional operative provision.

These are writing-guidance changes within the existing brief shape. They apply when ordinary generation next runs. They do not invalidate existing caches, rewrite published records, or initiate a backfill. A local editorial draft is review evidence, not a production content update.

### No assumed subject knowledge

The opening is written for someone who knows nothing about the bill or its subject. Naming a program is not explaining it. The headline supplies a familiar idea; the visible summary explains what people actually do in the program. An unavoidable term must be defined at first use: a bill credit is a deduction from an electricity bill, and generating capacity is how much power projects can produce at one time. A credit does not establish savings after all charges, and capacity is not electricity actually generated. Preserve source scope and uncertainty. Keep definitions short and place legal machinery in fuller explanations rather than requiring a glossary tap for basic understanding.

The shared design follows the same rule: one lead figure, with the remaining figures on demand, and optional navigation after the basic idea is visible. Definition notes containing words such as “means” or “measures” remain beside their values rather than being hidden as supplementary prose. This is an editorial and interaction rule; it does not silently rewrite existing cached content or certify generated claims.

### Standalone article headlines

Newly generated briefs include a dedicated `headline` that names the actual program, service or action before any deck is read. A short provision label is not the article headline. Read each headline in isolation: “Half the program” fails because it never identifies the program, and rounding “at least 51% of capacity” to “half” loses both a minimum and the measured share. Program descriptions must retain source scope: eligible renewable energy is not automatically solar-only.

The canonical field is optional for older cached records; generation requires it. It participates in the loaded-language, jargon and emphasis checks and the translation allowlist. It uses no bold markup. The opening uses this headline and falls back to the existing article title for old records, rather than an isolated provision title. This compatible v8 extension does not write or refresh stored content. A local editorial draft can demonstrate corrected copy without a paid generation or public content update.

### Short introductions to individual changes

Newly generated changes include a `reader` object with `summary`, `question` and `answer`. The summary explains one recognizable consequence in one sentence of at most 25 words, before asking for any interest in legislative procedure. The question names a useful next step; the answer must resolve it from the source. Asking about three conditions requires explaining all three, including limitations. Essential scope and proposed/enacted tense remain in the short summary. These are writing targets, not permission to clip qualifications or invent a personal benefit.

The story presentation shows this introduction, the change's verified source quotation, and one question. Opening the question reveals the answer. The comparison is a deliberate deeper reading step. The existing legal fields are retained rather than overwritten with a shortened paraphrase. Quote verification still checks only the verbatim passage; it does not certify the generated summary or answer.

The three new prose fields participate in loaded-language, jargon and emphasis checks and in the existing translation field allowlist. Quotations, locators and URLs remain unchanged. The shared schema accepts the object optionally so cached briefs remain readable; the generated-output schema requires it for new changes. This is a compatible extension to v8, with no cache invalidation, paid generation, database repair or automatic backfill. Existing stored wording changes only after an explicit refresh. A source-bound local editorial draft can exercise the new reader without publishing a content update.

### Where the debate lives

Briefs describe mechanism. They deliberately contain no "supporters say /
critics say" section — that stays in the existing cited **dual-lens**
(`ContentLens`), which does real web research and attaches per-point citations
to sources on both sides. Keeping them separate means the factual layer can't
drift into argument, and the argument layer keeps its own provenance.

On a bill, the app shows that lens as Billion's two posts at the start of the
bill's debate, one for each side, in the reader's Debate tab and in the debate
itself. The posts are stored so readers can answer them, but their words are
read from the lens on every load, so a regenerated lens changes them
([api.md](api.md#billions-posts-in-bill-debates)). A bill with no lens row has
no Billion posts and keeps the older article's "The Debate" section in the
reader. The lens is never generated on demand.

## The pipeline

A brief is written from the complete official bill. No step cuts a bill to a
fixed number of characters: an earlier version read the first 24,000, and
H.R. 7008's brief said the bill set no penalties because they sat past the cut.

`understandBill()` in
[`apps/scraper/src/bill-text/`](../apps/scraper/src/bill-text/index.ts) reads
the bill first, and `generateBillBrief()` in
[`apps/scraper/src/utils/ai/bill-brief.ts`](../apps/scraper/src/utils/ai/bill-brief.ts)
writes from that reading. It has a research pass, a structured writing pass, and
deterministic checks.

### 0. Read the bill: full or digest mode

The bill arrives as sections (see
[the scraper pipeline](./scraper.md#bill-text-which-version-and-how-it-is-stored)). How the writer reads them
depends on one number, `FULL_TEXT_BUDGET` (60,000 characters of section text).

- **Full mode.** A bill at or under the budget is read verbatim. Every section
  goes into the prompt under a label line with its key, such as
  `FULL TEXT [sec-2] Sec. 2`. Nothing is analysed and no extra model call is
  made. Most bills are in this mode.
- **Digest mode.** A longer bill cannot fit in one prompt, so every section is
  read separately first. Each piece of at most 24,000 characters gets a
  structured note: what it does, how much it matters, which mechanical topics
  it touches (penalty, funding, deadline, sunset and so on), and quotes that
  code has verified against that section. A piece is cut only at a structural
  seam, and the pieces of a section add up to the whole section. When the notes
  do not fit the writer's budget they are condensed along the bill's own
  structure, division by division. A table of contents is stored but never sent
  to a model.

In digest mode the writer reads five blocks, each with its own size limit, so
the prompt stays under 90,000 characters whatever the size of the bill:
coverage (how many sections were analysed, and any that were not), a flag index
(the exact number of sections that carry each topic), an outline, the notes
covering every section, and an evidence pack of the highest-ranked sections.
A section in the pack is included whole or as its note with verified quotes. It
is never cut.

Notes and digests are cached by content in `bill_analysis_cache`. A new text
version pays only for the sections whose text changed. A run stops analysing
when its call budget is spent (see
[the scraper guide](../apps/scraper/README.md#reading-long-bills)); the bill is
then deferred and the next run resumes from the cache. A model call that errors
(an outage, a timeout) also defers the bill, as does a digest that fails twice:
a transient failure must not become a hole in a published brief. Only a piece
the model answers twice without a usable note is recorded as not analysed. The
writer is told it knows nothing about that part, a section counts as analysed
only when every piece of it was, and the part's locator is stored with the
brief.

Research, the dual lens and a card summary written without a CRS summary read
the same understanding through `groundingFor()`: the complete sectioned text in
full mode, and in digest mode at most 24,000 characters of outline and notes.

### 1. Research history and deeper reading (agentic LLM loop)

The model first investigates why the policy has not already been adopted:
earlier bills, documented disagreements, legal or budget limits, implementation
tradeoffs, and changed circumstances. It separately searches for useful
follow-up reading, opens at least three promising pages, and records only
successfully opened URLs. Snippets are never treated as evidence. A digest is
our own notes, so it is never stored in the research library as the official
document.

### 2. Structure (LLM)

One schema-validated call (AI SDK `Output.object`) over the source block from
step 0, the CRS summary when congress.gov has one, and the verified research.
The CRS summary is context only and is never quoted. It may produce an
expandable `whyNotBefore` explanation, but only with citations to opened pages,
and may also write one focused `deepDive` article for readers who opt into more
depth. The model returns the deep dive as a list of paragraphs, and the
pipeline joins them with blank lines into the stored markdown `body`. Asked for
one markdown string, the local Qwen model wrote no line breaks at all, so its
articles rendered as a single block.

Each quote the model writes carries `section`, the key of the section it copied
from. The model does not write locators.

### 3. Locate quotes and verify research links (deterministic)

`locateQuote()` looks up every `quote.text` in the bill's sections. It searches
the section the model cited first and then every other section, so a wrong
citation is corrected and not trusted. Matching normalizes away formatting —
casing, smart quotes, em dashes, hyphenation across line breaks, and the erratic
whitespace of scraped legislative text — while staying strict about words, so a
dropped or reordered word still fails.

What is stored is not what the model typed. It is the official span from the
section, the section's key (`sectionKey`), and a locator computed from the
span's position, such as `Sec. 2(b)` or `Div. A, Sec. 219(b)(2)`. Text inside a
quoted amendment takes the locator of the bill provision that contains it. A
flat source such as a state bill has the locator `Full text`.

A quote that is nowhere in the bill is **stripped, and the surrounding claim is
kept**. A brief may end up saying less than the model wrote, but it never puts
words in a bill's mouth. The kept count is stored as `verifiedQuotes`.

The writer usually leaves quotes out. Of the briefs written between December 8
and December 20, 2026, about 60% kept none, and the model had mostly written
none rather than had them stripped. So once a brief is final, any change still
without a quote gets one more model call, `attachChangeQuotes()`. That call is
given only those changes and the same bill text, and asked for the span behind
each one. Its answers go through `locateQuote()` like the writer's. A span
offered for a second change stays on the first change only. A failed call keeps
the brief as it was. `backfill-brief-quotes` runs the same step on briefs
already stored and changes nothing else in them.

A quote also depends on clean stored text. Texas HTML arrived with hex entities
such as `&#xA0;` left encoded, and Massachusetts and North Carolina PDFs with a
line number between the words of every line, so quotes from those bills could
not be found. `open-states.ts` now decodes every entity and drops numbers set in
the margin left of the text. `refresh-state-bill-text` re-reads bills stored
before the fix.

Outside
reading links are checked against the URLs opened by the research loop; invented
links are dropped. The historical-context section is removed entirely unless at
least two distinct opened sources remain after verification.

### 4. Lint framing and jargon (deterministic)

Official words have everyday replacements in
[`plain-words.ts`](../apps/scraper/src/utils/ai/plain-words.ts). Both the bill
and court writers are told to use the plain form, and a bill brief that still
says "claimants" or "litigation" without defining it is regenerated once.
Adding a word does not change briefs already stored: they keep their wording
until they are refreshed, which is a paid run against the selected database.

Loaded political vocabulary — `common sense`, `radical`, `landmark`,
`burdensome`, `handout`, `job-killing`, `red tape`, `power grab` — is matched
against the model's **own prose only**. A hit triggers one regeneration with the
offending phrases named; a second hit is logged and shipped, since a single
colored word is a smaller failure than no brief at all.

Quotes are exempt on purpose. A sponsor is free to call their own bill "common
sense", and reproducing that verbatim is reporting. We just don't say it in our
voice.

### 5. Check absence claims (deterministic)

A brief may say the bill does not set something only when that is true of the
whole bill. The prompt states the rule for each mode. In full mode the model
must check every section first. In digest mode it may say so only when the flag
index shows zero for that topic and no part is listed as not analysed.

A keyword check backs the rule for four topics: penalties (including
enforcement and violations, since H.R. 7008 enforces its ban with a fee and
never says "penalty"), funding, deadlines and the effective date. Any of the
brief's own prose that says the bill is silent on one of them is compared with
the complete section text. If the text mentions that topic, the brief is
regenerated once with the phrase named, in the same retry as the framing lint.
If the claim survives the retry, an offending fact tile is removed, and an
offending open question is removed when another one remains. A claim in
running prose (the hook, a change, an affected group) is kept and a warning is
logged. The check flags a contradiction by
keyword. It does not prove one, and it does not cover other topics.

## Storage

`content_brief`, one row per content item, keyed on `(contentType, contentId)`
and cached against the source's `contentHash` — the same contract as
`content_lens`. Bill generation receives the bill number, latest status, and
action record, so the lifecycle label and legal tense are grounded in source
events rather than a model guess. Unchanged content never re-pays for a valid
brief; an existing generated card summary is still checked against the current
lifecycle so a failed or rate-limited refresh cannot preserve a misleading
present-tense description forever. Briefs live outside the content tables so
they can be regenerated, versioned, or dropped without touching scraped rows.

`BILL_BRIEF_VERSION` is 9. A version 9 record carries `source`: the text
version's code and label, the hash of the complete text, the section count, the
mode (`full` or `digest`), the analysis version, and the locators of any parts
that were not analysed. `isCurrentBillBrief` reuses a stored row only when the
row itself is version 9, was built under the current `BILL_ANALYSIS_VERSION`,
and lists no parts that were not analysed. Older rows, and rows written around
an unread part, are regenerated when the scraper next processes their bills.

The API separately accepts shipped version 1 and 5 through 8 records and fills
in what the client needs (a summary, affected-group takeaways, an empty reading
list). That happens when a brief is read and is never written back. A served
older brief keeps its own version number and has no `source`, so it cannot be
mistaken for a current stored one. Invalid or unknown shapes are still dropped,
so the client can treat every present brief as renderable.

## Rendering

[`apps/expo/src/components/ui/BillBrief.tsx`](../apps/expo/src/components/ui/BillBrief.tsx)
renders each block as the UI element it actually is: tiles for facts, before →
after rows for changes, a source-linking quote disclosure, a glossary, and a
`Keep reading` layer. Billion's own deep dive opens as a long-form article
sheet; researched outside articles open with their original publishers.

Two brand constraints shape it:

- **Nothing color-codes a verdict.** A group that "loses" access is drawn
  exactly like one that "gains" it — direction is carried by an arrow and a
  word, never by green/red. Coloring outcomes reads as an editorial position,
  and red-vs-green sits one step from red-vs-blue.
- **Every claim keeps a path back to the source.** Change cards expose the
  verbatim provision behind them; the screen still ends by pointing at the
  official record rather than presenting itself as the last word.

Bills without a brief never render as one block of markdown. The reader splits
the legacy article by heading into a visible lead plus collapsed sections
([`LegacyBillSections`](../apps/expo/src/components/ui/LegacyBillSections.tsx)).
Only text with no headings falls back to plain markdown. This is a stopgap: run
the backfill below to give those bills the real structured brief.

## Court briefs

Courts use a separate [court schema](../packages/validators/src/court-brief.ts),
not legislative before/after fields. It records the takeaway, specific relief,
procedural posture, questions, attributed reasoning and opinions, effects, and
explicit unknowns. An emergency stay denial is interim relief, not a final
resolution of every merits question. Only source-labelled merits opinions can
carry a `holding`; arguments, allegations, and possible effects have distinct labels.
Opinion counts never become inferred vote counts. Unsupported sections may be empty.

[The court generator](../apps/scraper/src/utils/ai/court-brief.ts) makes a bounded,
source-only structured call with one retry. It shares a 32k-character context
across documents, including the beginning and end of long documents, and warns
the writer when material is omitted. Every factual point cites document IDs;
quotes are checked against the full text of the attributed document and removed
when unverifiable. Separately published PDFs retain their own URLs and hashes.
Court reasoning and authored opinions explain the record; broader researched
debate remains in `ContentLens`.

The ordinary court path caches the validated record in `content_brief` against
the source hash and court schema/generator versions. The source hash includes
text, title, status, URL, court, docket, and publication date. Source changes,
invalid output, or old versions require another generation slot; failures stay
retryable. Court card descriptions reuse the brief takeaway, so there is no
separate summary or redundant Markdown generation. The required brief runs before
optional image and lens enrichment, and before anything is written: the new
brief commits in the same transaction as the changed source. When the run budget
is spent or generation fails, a stored case keeps its current text and brief,
and the unchanged source hash brings it back on a later run. A source change
never replaces an explanation with the raw docket. Changed sources still preserve the
original case UUID and invalidate old generated summaries/articles.

`content.getById` exposes `courtBrief` separately from bill `brief`. A court
brief or lens with a mismatched source hash is omitted. Invalid or unsupported
court brief versions are omitted as well. [CourtBrief](../apps/expo/src/components/ui/CourtBrief.tsx)
renders scannable sections, opinion attribution, unknowns, and accessible links
to full official documents. Original source text remains independent. Existing
Markdown-only records retain the explainer fallback, and courts do not show
legislative stages. Executive actions continue using Markdown explainers.

Coverage starts with the existing SCOTUS adapter. Trial ingestion and timelines
remain future work in #325. There is no automatic historical backfill; bounded
opt-in commands and deterministic verification are in the
[scraper guide](../apps/scraper/README.md#court-brief-rollout-and-verification).

## Running it

```bash
# Backfill bills that have no brief, or whose brief is stale or older than version 9
pnpm --filter @acme/scraper run retroactive-briefs --limit 20
pnpm --filter @acme/scraper run retroactive-briefs --dry-run
# What each bill's analysis would cost, from the cache alone. No model call, no write.
pnpm --filter @acme/scraper run retroactive-briefs --limit 20 --plan
# One federal bill: plan it, or store it and write its brief
pnpm --filter @acme/scraper run bill-text --bill "H.R. 8800" --plan
```

The commands and their budgets are described in
[the scraper guide](../apps/scraper/README.md#reading-long-bills).

New and changed bills get briefs automatically as part of the normal scrape
(`upsertBillBrief` in `utils/db/operations.ts`). `pnpm db:seed` writes an
example brief for every seeded bill so the UI is visible locally without an LLM key.

## Prepared Chinese readers

After a successful content write, ingestion queues the complete Chinese reader
(title, summary, authored article, structured brief and deep dive, perspectives,
and timeline). The translation worker prepares that cached result before a
reader requests it. Original documents, verbatim quotations, and source links
remain intact. The canonical reader loader is shared with the API so background
preparation and interactive requests use the same revision and field selection.

The continuously running translation worker also walks existing bills, court
cases, and executive content in bounded pages. It repeats the walk to catch
later brief or perspective changes. It pauses preparation while the shared
queue has 20 runnable or in-flight requests, instead of placing the entire archive ahead of readers.
A source change invalidates the cached translation; unchanged text reuses it.

`content.getById({ language: "zh" })` includes the prepared translation in its
initial response. If preparation is still pending or fails, the mobile reader
shows a localized waiting/retry state and allows an explicit switch to English.
It does not render or narrate English prose while the Chinese reader loads.
Spanish readers use the same display behavior with on-demand preparation.
See the [translation worker commands](../apps/scraper/README.md#reader-translation-preparation).
