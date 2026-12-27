# API

`packages/api` defines the shared tRPC router. Next.js serves it at `/api/trpc`; Expo and browser clients call it over HTTP, while server-rendered web pages can call it in-process. Router types flow to the clients through `AppRouter`, and SuperJSON preserves values such as dates across the HTTP boundary.

## Request path

Follow these files when debugging a request:

1. The client creates typed query options, for example in [Expo's API client](../apps/expo/src/utils/api.tsx).
2. The [Next.js route handler](../apps/nextjs/src/app/api/trpc/[trpc]/route.ts) passes the request to tRPC.
3. [createTRPCContext](../packages/api/src/trpc.ts) reads the Better Auth session from request headers and supplies `session`, `authApi`, and `db`.
4. [appRouter](../packages/api/src/root.ts) selects a procedure from `router/`.
5. The procedure validates input, checks access, then reads stored data or calls a provider through `lib/`.

`publicProcedure` can see a session but does not require one. `protectedProcedure` rejects requests without a session user. It establishes authentication; the procedure still needs to scope reads and writes to that user. User-owned operations should derive the user ID from `ctx.session.user.id`.

The development timing middleware adds a random 100 to 500 ms delay to procedures. Account for that when diagnosing local latency.

## Where to make a change

The root router is the authoritative list. This table describes responsibility rather than copying every procedure signature.

| Router          | Responsibility                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `content`       | Browse, search, detail, featured bills, sponsors, and content saves                                                       |
| `civic`         | Elections, voter information, representatives, and ballot enrichment                                                      |
| `legistar`      | Stored local decisions, bodies, and ingestion health; also legacy source-format queries                                   |
| `openStates`    | Request-time state legislation, legislator, and vote lookups                                                              |
| `user`          | Preferences, blocked content, settings, profile, and saved articles                                                       |
| `skillsCheck`   | Lessons and the skills check that unlocks debate posting; AI-graded written answers                                       |
| `puzzle`        | The daily "find the missing step" puzzle. Open without an account; signed-in people get server-counted tries and a streak |
| `feedback`      | Public feedback submission with optional session context                                                                  |
| `notifications` | Device push registration, follow sync, test send, and alert history. Identity is the Expo push token.                     |
| `auth`          | Session access, and `methods`: the sign-in methods this server accepts, so the app shows only those                       |
| `post`          | Legacy sample-post CRUD inherited from the template                                                                       |
| `video`         | Compatibility endpoint returning an empty feed page                                                                       |

The protected `user.getPreferences` procedure returns the caller's `user_preference` row, or default topic and content-type arrays when no row exists. `user.setPreferences` replaces both arrays in one upsert. Expo onboarding calls it only when an authenticated session exists. Account-free onboarding preferences stay on the device and do not pass through tRPC.

For Browse and article detail, start in [content.ts](../packages/api/src/router/content.ts). `getByType` reads paginated stored content, `search` searches the corpus, and `getById` assembles the detail response with available derived content. The [architecture tour](architecture.md#follow-a-bill-to-the-screen) traces these back to ingestion.

Presidential records keep `type: "government_content"` for routing and expose
their stored source type as `governmentContentType`. Browse, search, saved
records, and detail preserve this field. Mobile and web badges use it to
distinguish executive orders, notices, memoranda, and other document types.
Missing or unknown subtypes use the neutral Executive label. Notification
eligibility still uses the stored source type, independently of badge copy.

Detail keeps bill `brief` and court `courtBrief` as separate response fields.
Bill timelines validate stored action records and omit entries without a readable
date and description. Some Congress actions contain only an internal code; these
must not prevent the article or its translation from loading. Original action
records remain unchanged in storage.
Court output is validated against its own schema and current source hash;
missing, stale, invalid, or unsupported brief versions return `null`. Court
lenses also need the current source hash. Original text and source URLs remain
available independently, and Markdown-only court records retain their fallback.
See [court briefs](article-generation.md#court-briefs) for generation and provenance.

## Civic lookups and caching

The [civic integration](../packages/api/src/lib/civic.ts) reads ballots through
[Democracy Works v2](../packages/api/src/clients/democracy-works.ts).
`getElections` accepts an optional address and returns an empty list without one;
`getVoterInfo` accepts an address, optional namespaced election ID, and optional
`includeEnrichment`. Ballot caches are scoped by provider and contract version.
Missing provider access or failed reads return errors without a Google fallback.
See [ballot read limits](ballot-read-hardening.md) for cache identity, metadata,
selection and verification.

Base ballot reads also attach unexpired, election-date-scoped official guide
records, California voting guidance and published Santa Cruz vote centers collected by the [ballot source
scrapers](../apps/scraper/README.md#ballot-source-collection). This is a cache-only
join and invokes no live enrichment or generation. The provider must still
supply the election and address-specific contest selection. Missing source
records leave those fields absent. Official guidance carries its own source and
retrieval time; provider metadata continues to describe the provider alone.

The separate elected-officials lookup uses Google Civic's `divisionsByAddress` to
match Open States lawmakers. Its key is optional at startup and required for that
feature. When that call fails and `REVADDRESS_API_KEY` is set, the lookup asks
RevAddress for the same districts and joins them against the same Open States
data; see [civic data sources](civic-data-sources.md). Ballot reads do not have
development mocks.

Address entry uses the device’s foreground location permission and OS geocoder, or manual typing. The voter confirms the resulting street address before lookup; failed geocoding keeps manual entry available. The Places router was removed. See [native address entry](data-sources-api.md#address-entry-client-side).

Local decisions have a separate durable ingestion path. New consumers should use the normalized decision API described in [Local government and Legistar](local-government-legistar.md). The old source-format queries remain during the UI transition.

## Enrichment and AI

[Measure enrichment](measure-enrichment.md) and [candidate enrichment](candidate-enrichment.md) merge evidence by trust tier and retain field-level citations. Candidate biographies come from sources. Measure generation needs supporting source material; a title alone is insufficient.

API-side model selection lives in [ai-provider.ts](../packages/api/src/lib/ai-provider.ts). It exports a nullable `llm`, allowing callers to handle unavailable generation. The scraper has its own provider selection and fallback behavior in [utils/ai/provider.ts](../apps/scraper/src/utils/ai/provider.ts); changing one does not change the other.

## Skills check

Posting a challenge, a backing or an argument in a Trillion debate requires a passed skills check ([#455 §7.1](https://github.com/billion-app/billion/issues/455)). The check covers five skills. It tests how a person argues, never what they believe. The procedures are in [skills-check.ts](../packages/api/src/router/skills-check.ts), and the rules are in [lib/skills-check](../packages/api/src/lib/skills-check/).

- **Content.** `bank.ts` holds the lessons and the question bank, and `puzzles/` the daily puzzles, in English, Spanish and Chinese. Change `BANK_VERSION` whenever a question or its answer changes. Each attempt stores the bank version and the rubric version it was graded against.
- **Sittings.** A full sitting asks 12 questions: 9 multiple choice and 3 written. Questions the person has already seen are chosen last. A skill passes when at least two thirds of its questions in that sitting are right. Passed skills are kept. A retry asks 3 new questions on the first skill not yet passed. `start` returns an unfinished sitting instead of starting a new one.
- **Answers.** Right answers stay on the server until `finish`. `finish` then explains one missed question so the person knows what to practise.
- **Grading.** Written answers are graded by `llm` through the `WrittenAnswerGrader` interface in `grader.ts`. Only "holds together" counts toward passing. Each grading call is counted in `DebateAiUsage` against a daily limit per person. When `llm` is null, a written answer is refused with `grading_unavailable`. It is never passed.
- **Puzzle.** The daily puzzle changes at midnight California time, and day one is No. 1 (`PUZZLE_EPOCH` in `puzzle-streak.ts`). The pool in `puzzles/` needs at least 30 puzzles, so none repeats within a month, and every puzzle has exactly four options: with two tries, three would let a blind guess win two times in three. Each option carries a `feedback` line, shown only once the day ends. Puzzles never appear in a graded sitting, because anyone can try every option without an account. A signed-in person's day is stored in `puzzle_play`: the server counts the tries (it ignores the client's `try`), a repeat of a ruled-out step spends nothing, and only today's puzzle is recorded, so a past day can't extend a streak. `puzzle.mine` returns where today stands and the current and best streak, or null when signed out. A signed-out device keeps its own days and derives the same streak with `puzzleStreak`.

## Debate positions

The thumbs on a debate post record a private agree or disagree in `debate_position` (migration 0053). They exist for readers who never post: Billion can still notice when two things a reader stands behind can't both be true and ask which they mean. Three rules keep them from becoming likes.

- **Only the reader sees them.** The snapshot in [store.ts](../packages/api/src/lib/debate/store.ts) loads the viewer's own positions and nobody else's. Views expose them as `viewer.position` only.
- **Nothing counts or orders by them.** No response carries a total, and no list sorts by them.
- **A clash is a contradiction, linked or not.** What a reader holds in a debate is every open post they agreed with plus every open post they wrote, except asks for proof (`held()` in [views.ts](../packages/api/src/lib/debate/views.ts)). When they agree with a post (`debate.position`) or post one (`debate.clashAfterPost`, which the composer calls after it closes), one model call asks whether that item can't be true alongside any of their 30 newest other items ([positions.ts](../packages/api/src/lib/debate/positions.ts)). The check costs one call per new item, not one per pair, and counts against an hourly cap in `debate_ai_usage`. With no model, a failed call or a spent cap, no prompt appears. The clash goes only to that reader.

## Fallacy flags

Billion checks a draft's reasoning before it posts, the way a linter checks code ([#455 §6](https://github.com/billion-app/billion/issues/455)). The check returns up to three problems (`MAX_FLAGS`). Each names a fallacy, such as "Hasty generalization", the exact words of the draft it is about, and one neutral line that the writer and readers both see. The composer squiggles those words. A flagged draft posts only when every problem is cleared by an edit or has the writer's own answer. A wrong flag costs one sentence, never the post.

- **The server enforces it.** `debate.respond` and `debate.postArgument` look up Billion's verdict for the exact draft in `debate_draft_check` (migration 0055), keyed by a hash of everything the check read ([draft-check.ts](../packages/api/src/lib/debate/draft-check.ts)). A new argument's steps are part of its draft. When the composer never checked those words, the post checks them itself, waiting at most 20 seconds; an answer that arrives later is still stored. A draft is refused with `FLAGGED` unless `flagAnswers` holds an answer for every current problem, matched by fallacy and words. Answers to problems the draft no longer has are dropped.
- **Fresh checks are capped, and the cap never skips the check.** Each writer's posts may start 120 fresh checks an hour (`post_check` in `debate_ai_usage`). Past that a post of new words is refused with `CHECK_CAP` rather than sent unchecked, since an unchecked fallback would let anyone spend the cap to post past a flag. The composer's `suggest` has its own cap of 60, and a stored verdict costs neither.
- **The problems a writer answers are the problems readers see.** The composer's `debate.suggest` stores each verdict, so posting reuses it rather than asking the model again. Model output varies, so a post must never be judged by a second check the writer was not shown. `suggest` therefore also returns a `seal`, an HMAC keyed by `BETTER_AUTH_SECRET` over the writer, the draft hash and the problems. The composer sends the problems and seal back as `verdict`. When the stored verdict is missing, for example because storing it failed, the post uses `verdict` if its seal matches this writer and these exact words; otherwise it checks the draft as before. A made-up seal, a sealed verdict with problems removed, or a seal from another writer or other words therefore cannot clear a flag. A refused composer calls `suggest` once more to show the problems, and the stored verdict answers it at no cost. A post sent with answers stores each problem with its answer in `debate_post.flags` (migration 0056), and readers see them folded under the post. A problem the writer fixed by editing is never stored. Deleting an account erases the flags with the rest of the writer's words.
- **Billion's line states a fact.** Readers see it too, so the prompt asks for a neutral statement that names the other writer, never a question or "you". The eval's Devon case checks for both.
- **Writers under one argument take turns.** A reply waits seconds for Billion's check, and its post may be conceded or deleted meanwhile. Replies, concessions and removals therefore take the argument's lock and read its state again before writing (`lockThread` in [store.ts](../packages/api/src/lib/debate/store.ts)), so no reply lands where nobody can answer it.
- **A held post reads as removed.** Once enough people report a post, nobody sees its words on any screen, profiles included, it leaves its author's Your turn, and replies to it are refused, until a moderator keeps it (`readable` in [reads.ts](../packages/api/src/lib/debate/reads.ts), `gone` in [writes.ts](../packages/api/src/lib/debate/writes.ts)).
- **Taking down an answer reopens the request.** When an author deletes the reply that answered a request, or a moderator removes it, the request waits on the author again and the answer no longer earns karma (`reopenRequest` in [store.ts](../packages/api/src/lib/debate/store.ts)). It stays answered while another of their replies still stands, and closes instead when the argument has since been conceded.
- **A model failure never blocks.** With no model configured, a failed call or a timeout, the post goes through unflagged, and nothing is recorded, so the next check runs again. Proofs are not checked.
- **Drafts are data.** The draft, its quoted words and the post they come from reach the model as one JSON user message, never inside the instructions (`asData` in [ai.ts](../packages/api/src/lib/debate/ai.ts)).

The prompts live in `ai.ts`. Change `CHECK_VERSION` in `draft-check.ts` when a prompt or model change alters what a verdict means, so stored verdicts are not reused. To see how a prompt behaves on the local model, run the labelled cases in [debate-check-eval.ts](../packages/api/src/cli/debate-check-eval.ts) with `DEBATE_LOCAL_LLM_BASE_URL` set (see the [launch guide](launch.md#local-model-for-debate-advice-and-grading)).

`debate.topics` lists debates to join, for the Debates tab and the Feed ([topics.ts](../packages/api/src/lib/debate/topics.ts)). It merges the bill and measure debates that have a visible post with the lead question of each published measure graph, newest post first, at most 40. A posted debate replaces the published question it came from. It is public, and it never creates a debate row.

## Billion's posts in bill debates

Every bill debate opens with Billion's post for each side the bill's `content_lens` row argues: Yes reads the proponents (`left`), No the opponents (`right`). They are `debate_post` rows with `billion_lens` set and no author (migration 0058), so readers reply to them, Agree or Disagree, challenge them and say they changed their mind like on any post. `ensureBillDebate` in [store.ts](../packages/api/src/lib/debate/store.ts) writes them when the debate is opened, and the migration wrote them for debates opened before it. Both are idempotent through the `debate_post_billion_unique` index.

- **Their words are never stored.** `body` stays empty. The snapshot reads the lens on every load, so a regenerated lens changes the post and its replies stay under it. When the lens no longer argues a side, that post reads as removed, and it stays in place only if someone answered it. The app shows the words in the reader's language from the same lens it reads for the bill. A quote in a reply may come from the English summary or any stored translation of it (`billionPostWordings`).
- **They don't make a debate look argued.** Argument counts, `billArguments`, `billDebates`, `topics`, `starters`, `searchDebates` and a debate's totals leave Billion's posts out, and the minds-changed total leaves out mind changes on them. A reply to Billion's post is a person arguing, so it counts and lists the debate. Karma never sees them, because they have no author.
- **They can't be reported.** `debate.report` refuses them with `NOT_REPORTABLE`, and the app's ··· menu leaves Report out. Readers challenge or flag a wrong point, and a wrong summary is fixed by regenerating the lens. Replies to them are people's words and are reported as usual.

A reader's chosen picture is `debate_profile.mascot`; null means the one their name draws. `debate.map` returns every post in a debate for the map screen.

## Add or change a procedure

Choose the existing router that owns the behavior. Define runtime input validation, choose public or authenticated access, and keep provider-specific transport and parsing in `lib/`. Register a new router in `root.ts` only when the behavior needs its own group.

Lock-screen alerts live on `notifications`. The phone is the identity: Expo registers a push token, `sync` upserts that token with prefs and saved bill IDs, and `notify-followers` later sends through Expo Push. There is no account. Copy, quiet hours, and the Expo client live under `packages/api/src/lib/notifications/`.

Executive-order subscriptions are separate from saved bills. `sync` accepts `prefs.executiveOrders`; a true value starts a subscription at the current time, repeated syncs preserve that start, and omission by older clients preserves an existing subscription. The hourly worker queues new `Executive Order` source rows created after that start and published on or after its UTC calendar date. Earlier publications and existing archive rows are excluded. A unique device/order index prevents duplicate alerts, including after Federal Register reconciliation. Quiet hours apply; tapping opens the source article. Opt-out cancels queued executive alerts, and delivery checks the current subscription again. Apply migration `0022_lush_the_order` before deploying the API and worker.

New-bill alerts use a separate optional `prefs.newBills` subscription. Omission preserves the current choice for older clients. Repeated opt-in preserves its start; opt-out clears it and deletes unsent new-bill alerts. The worker selects Congress.gov bills first imported after that start, with an introduction date between seven UTC calendar days before ingestion and the ingestion timestamp. This accepts delayed imports such as a bill introduced three days before arrival, excludes archive imports, and survives worker downtime. Each device receives at most one queued `new_bill` alert per bill. Quiet hours apply, delivery rechecks the subscription, and re-enabling excludes previously imported bills. Sent rows remain in history. Apply migration `0030_petite_ironclad` before deploying the API and worker.

Turning off follow alerts or removing a saved bill cancels its unsent follow notifications. Delivery also checks the current preference and follow record. A test sends only its own outbox row; it does not release the quiet-hours backlog. A successful test response means Expo accepted the push, not that APNs delivered it. Expo rejection returns an API error.

Workers lock outbox rows while sending so overlapping test requests and hourly runs cannot submit the same row concurrently. Follow discovery locks the follow record and queues its notification in the same transaction as advancing its action timestamp. Each send transaction contains at most 100 messages (one Expo request). A network timeout or a process crash after Expo accepts a push can still leave an ambiguous outcome; Expo does not provide an exactly-once delivery guarantee.

Before discovering new moves, the hourly job checks tickets at least 15 minutes old using Expo's receipt endpoint. It records provider failures, disables tokens reported as `DeviceNotRegistered`, and leaves missing receipts pending until 24 hours have elapsed. After that it records delivery as unknown. Failed/unknown rows are excluded from alert history; successful receipts confirm APNs/FCM acceptance, not display on the phone. Receipt failures and invalid-device counts are included in the job log.

Apply migration `0021_lucky_talon` before deploying this API or notification worker. It adds `notification_outbox.receipt_checked_at`; previous migrations remain unchanged.

Read an adjacent procedure and test for the project's conventions. Check the response from its real caller, including missing data and unauthorized access where relevant. Installed mobile apps may keep calling an old procedure after a server deploy, which is why retired paths such as `video.getInfinite` can remain as compatibility stubs.

Bill discovery (Browse, Featured, Search, and `getAll`) excludes bills enacted
more than seven days ago. The cutoff uses the earliest explicit enactment action,
not a later procedural update or ingestion time. A latest enactment status can
use `lastActionAt` when the action history has no enactment date; enacted records
without either date are excluded. Stored records, saved bills, and direct detail
links remain available.

### California guide polling and reported results

`civic.getCaliforniaGuideStandings` returns the current guide's measures and
candidate statements plus a separate governor contest. Each contest uses a
validated statewide likely-voter poll, verified reported results, or an explicit
absence. A positive official vote total replaces polling for the entire contest.
A zero official total leaves polling available. The internal result loader keeps
the governor's complete official roster even when no candidate submitted a guide
statement. The older `getCaliforniaGuideResults` procedure retains its contract.

Polling reports are ingested into `civic_api_cache` under
`ca-election-polling-v1`, keyed by election date and type, publisher and report ID.
Refreshing a report replaces that report atomically. It does not erase older
reports covering other contests. The API chooses the latest field end date, then
publication date and stable report ID, for each exactly matched contest. It
rejects future dates, other election cycles, non-statewide populations and
mismatched measure titles or governor names. Initial polling coverage is PPIC's
statewide governor and proposition questions. Candidate statement rows have no
downballot polling source.

Published shares keep undecided and other responses and their original rounding.
Question sample sizes remain distinct from the full likely-voter sample and its
margin of error. Full extracted source text stays private in the cache. Public
responses include source links, method metadata and the selected question.
