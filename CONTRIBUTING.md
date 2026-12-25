# Contributing

Start with the [architecture tour](docs/architecture.md) if you are still figuring out where your change belongs. This guide gets the project running and explains how to check a change before sharing it. Commands run from the repository root unless a step says otherwise.

## Prerequisites

- Node `22.23.4` and pnpm `10.15.1`, as pinned in `.nvmrc` and `package.json`.
- PostgreSQL. Onboarding can use Postgres.app, Homebrew Postgres, or the repository's Docker Compose service.
- For iOS development, macOS with Xcode, command-line tools, and an iOS Simulator. For Android, Android Studio with an SDK, emulator, and compatible JDK. See [Android setup and Google Play release](docs/android-release.md) for installation and release steps.

## Set up a checkout

```bash
git clone https://github.com/billion-app/billion.git
cd billion
pnpm install
pnpm onboard
```

`pnpm install` makes the onboarding script's dependencies available. The wizard can install again, or you can skip that step. It creates `.env` without overwriting an existing file, generates a local `BETTER_AUTH_SECRET`, selects a local database, and offers to apply the schema and seed sample content. It also offers provider configuration, native prebuilds, and a typecheck.

Preview its actions with `pnpm onboard --dry-run --yes`. For a web/API-only checkout, use `pnpm onboard --skip-expo`. See `pnpm onboard --help` for the other flags.

### Choose a local database

Onboarding first preserves an existing local `POSTGRES_URL`, then looks for system Postgres on port `5432`, and finally offers Docker Postgres on `127.0.0.1:54322`. It refuses to apply the schema automatically to a remote-looking URL.

```bash
pnpm postgres:start   # Docker fallback
pnpm postgres:status
pnpm postgres:logs
pnpm postgres:stop    # keeps the named data volume
```

The wizard uses `db:push` for initial local setup. Shared databases use committed migrations. Read [the migration workflow](docs/data-layer.md#migrations) before changing the schema or adopting an existing database.

### Configure the app you are working on

```bash
pnpm env:setup --target nextjs --file .env
pnpm env:doctor --target nextjs --file .env
```

The wizard explains each variable and masks secrets. The doctor reports missing or invalid values without printing them. An empty local database can start the app but has no scraped articles; choose sample data during onboarding for UI work. Civic and Places have development mocks when provider keys are absent, but that does not make every integration work without credentials. Next.js also validates the public PostHog settings.

Root `.env.local` can override root `.env`. Expo also has app-specific files, explained below. If a changed value seems ignored, check [environment loading precedence](docs/launch.md#loading-policy).

`.env.example` is generated from the environment declarations. After changing those declarations, run `pnpm env:example`. Keep real credentials in ignored value files.

## Run the website and API

```bash
pnpm dev:next
```

Open `http://localhost:3000`. This starts Next.js and its workspace dependencies. Keep it running while testing mobile API requests.

## Run the mobile app

Expo commits a production API default in `apps/expo/.env`. For local development, create `apps/expo/.env.local` with the address of your development server:

```dotenv
EXPO_PUBLIC_API_URL=http://192.168.1.42:3000
```

Replace that example with your computer's LAN address. A physical phone's `localhost` is the phone itself. Use [a tunnel](docs/localtunnel.md) if the phone cannot reach your computer over the local network. Restart Expo after changing the URL.

Build and install a development binary once, and again after adding native dependencies:

```bash
pnpm ios
# Or, for Android:
pnpm android
```

Then run the bundler and API together:

```bash
pnpm dev
```

In Turbo's terminal UI, select `@acme/expo` and press `i` or `a` to open the installed app. You do not need to edit package scripts to choose a platform. Onboarding can prepare native projects, but a prebuild alone does not install a development binary. A clean prebuild regenerates the ignored `apps/expo/ios` or `apps/expo/android` directory.

`pnpm dev` excludes the scraper and supervisor. `pnpm dev:all` includes background jobs that can write data and invoke paid providers; use the [scraper guide](apps/scraper/README.md) to run a bounded job instead of using it for routine UI work.

## Make your first change

| Change                   | Start here                   | Read next                               |
| ------------------------ | ---------------------------- | --------------------------------------- |
| Browse or article detail | `apps/expo/src/app/`         | [Frontend apps](docs/frontend.md)       |
| Mobile appearance        | `apps/expo/src/styles.ts`    | [Expo styling](docs/expo-styling.md)    |
| API behavior             | `packages/api/src/router/`   | [API guide](docs/api.md)                |
| Stored data              | `packages/db/src/schema.ts`  | [Data layer](docs/data-layer.md)        |
| Source ingestion         | `apps/scraper/src/scrapers/` | [Scraper pipeline](docs/scraper.md)     |
| Job timing or retries    | `apps/supervisor/src/`       | [Supervisor](apps/supervisor/README.md) |

Use `pnpm ui-add` for shared web components. Use `pnpm turbo gen init` to scaffold a workspace package. Shared dependency versions belong in the catalog in `pnpm-workspace.yaml`; app-specific dependencies belong in that app's manifest.

## Check your change

Run focused checks while editing, for example:

```bash
pnpm --filter @acme/api test
pnpm --filter @acme/expo typecheck
```

Before submitting code, run the workspace checks that cover it:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm format
```

The deployment guard regression runs the production Zsh wrapper. `pnpm test` requires `/bin/zsh`; macOS supplies it, and Linux development environments need the `zsh` package. CI installs it before the suite.

CI also runs workspace dependency lint, a separate Expo tab-visibility test, browser tests of the Trillion reader (`pnpm --filter @acme/expo test:reader`, which needs Google Chrome installed), and iOS/Android bundle exports. Its exact commands live in [.github/workflows/ci.yml](.github/workflows/ci.yml). Run `pnpm onboard:test` when changing onboarding; the root test script does not include it.

For documentation-only changes, check links, command names, and formatting on the edited files. The root `pnpm format` delegates to package scripts and does not cover root documentation. For example:

```bash
pnpm exec prettier --check README.md CONTRIBUTING.md docs/architecture.md
```

Keep screenshots, review logs, and temporary PR writeups outside version control. Use the ignored `docs/pr-assets/` directory or a directory outside the checkout, and share review evidence through PR attachments. Do not add PR-specific evidence folders or comment drafts to the merge diff; put reusable regression checks in the relevant test suite.

Describe what changed and how you verified it in the PR. When behavior changes, update its guide and retain links to the relevant code. Prefer explaining the data flow over copying entire interfaces or dependency version lists into prose.

### Database tests and debate fuzzing

`pnpm test` skips every test that needs Postgres. With the local database running, this runs the API's, each on its own fresh copy that is dropped afterwards:

```bash
pnpm --filter @acme/api test:db               # all of them, a few minutes
pnpm --filter @acme/api test:db debate-safety # only files whose path matches
```

CI runs the same command. Candidate research tests are left out because they need collected files that are not in the repository.

One of them, [debate-fuzz-db.test.ts](packages/api/test/debate-fuzz-db.test.ts), plays random debates: a few people post, reply, concede, delete, report, block and leave in orders nobody thought to test, first one at a time and then at the same moment. After every step [debate-world.ts](packages/api/test/debate-world.ts) checks what must always be true. For example, everything in Your turn can be answered, and nobody can read words that were deleted, held or written by someone they blocked. When you add an action or a rule to the debate, add it there too.

A failure prints the shortest list of steps that still breaks a rule, with a `seed` and a `path`. Give both back to replay only those steps:

```bash
DEBATE_FUZZ_SEED=7 DEBATE_FUZZ_PATH=12:4:3:4 pnpm --filter @acme/api test:db debate-fuzz
```

A failure among people acting at the same moment depends on timing, so it may need a few tries. Pull requests always use the same seed. The nightly [Fuzz workflow](.github/workflows/fuzz.yml) uses a new one and plays many more debates; `DEBATE_FUZZ_RUNS` sets how many.

[typing.property.test.ts](packages/api/src/lib/debate/typing.property.test.ts) needs no database. It types the same words the way different keyboards do and checks that every filter still sees them.

### Notification delivery integration test

The delivery regression test uses real Postgres and mocks only the Expo Push HTTP response. Use a separate, empty local database whose name ends in `_test`; never point it at a shared database. Apply the committed migrations before running it:

```bash
createdb billion_notifications_test
POSTGRES_URL=postgresql://localhost/billion_notifications_test pnpm db:migrate
NOTIFICATIONS_TEST_DATABASE_URL=postgresql://localhost/billion_notifications_test pnpm --filter @acme/api exec tsx --test src/lib/notifications/deliver.integration.test.ts
```

The test covers action deduplication in a non-UTC database session, cancelling queued alerts after opt-out or unsave, concurrent enqueue/send workers, test-send isolation, transport failures, Expo rejection, delayed receipt processing, and server history. Local-decision cases cover follow baselines, schedule changes, cancellations, structured outcomes, and older backfills that must stay silent. It skips unless `NOTIFICATIONS_TEST_DATABASE_URL` is explicitly set. Run it directly as above so Turbo cannot reuse cached results from an earlier database state.

## Production work

[iOS releases](docs/ios-release.md), [scraper deployment](apps/supervisor/README.md), and [launch configuration](docs/launch.md) have separate operational steps.

For deliberately running local code against production services, copy `.env.prod.example` to ignored `.env.prod`, fill it in, then run `pnpm run prod -- --check` before `pnpm run prod`. This loads `.env` with `.env.prod` overrides and can write production data. Use the local setup above for ordinary development.

If setup fails, start with [Troubleshooting](docs/troubleshooting.md).

### Ballot research demand integration test

Use an empty, migrated local database whose name ends in `_test`:

```bash
BALLOT_DEMAND_TEST_DATABASE_URL=postgresql://localhost/billion_ballot_demand_test pnpm --filter @acme/api exec tsx --test src/lib/ballot-research-demand.test.ts
```

The database regression rolls back its fixture transaction. It verifies shared
race demand, address exclusion, monotonic observations, expiry and explicit
operator requests. It skips unless `BALLOT_DEMAND_TEST_DATABASE_URL` is set and
refuses remote targets.

### Translation queue integration test

Use an empty, migrated local database whose name ends in `_test`:

```bash
POSTGRES_URL=postgresql://localhost/billion_translations_test pnpm db:migrate
TRANSLATIONS_TEST_DATABASE_URL=postgresql://localhost/billion_translations_test pnpm --filter @acme/api exec tsx --test src/lib/content-translation-store.integration.test.ts
```

This test uses real Postgres with a stub translator to verify concurrent claims,
cache hits, backoff, source revisions, and recovery after an expired lease. It
skips unless `TRANSLATIONS_TEST_DATABASE_URL` is explicitly set.

### Content projection and archive preparation integration tests

Use an empty, migrated local database whose name ends in `_test`. Run the content
suites sequentially because they exercise public lists against the same fixture
database. These checks verify card fields, search matches, Featured ranking,
reader source hashes, and archive translation invalidation without paid generation.

```bash
CONTENT_PROJECTION_TEST_DATABASE_URL=postgresql://localhost/billion_content_test pnpm --filter @acme/api exec tsx --test --test-concurrency=1 test/content-projection-db.test.ts test/featured-bills-db.test.ts test/bill-text-detail-db.test.ts
READER_TRANSLATIONS_TEST_DATABASE_URL=postgresql://localhost/billion_content_test pnpm --filter @acme/api exec tsx --test test/pretranslate-readers-db.test.ts
```

### Bill text storage integration test

Use an empty, migrated local database whose name starts with
`billion_bill_sections` and ends in `_test`:

```bash
createdb billion_bill_sections_test
POSTGRES_URL=postgresql://localhost/billion_bill_sections_test pnpm db:migrate
BILL_TEXT_TEST_DATABASE_URL=postgresql://localhost/billion_bill_sections_test pnpm --filter @acme/scraper exec tsx --test src/bill-text/store.integration.test.ts
```

This test writes real bill XML fixtures through `writeBillText` and reads them
back. It checks the round trip, that rewriting unchanged text changes nothing,
that a re-published version replaces its sections, and that a failed caller
transaction stores nothing. It skips unless `BILL_TEXT_TEST_DATABASE_URL` is
set.

### Local decision integration test

Use a separate, migrated local database whose name ends in `_test`. The test
refuses remote hosts and removes its fixture records after execution:

```bash
createdb billion_local_decisions_test
POSTGRES_URL=postgresql://localhost/billion_local_decisions_test pnpm db:migrate
LOCAL_DECISIONS_TEST_DATABASE_URL=postgresql://localhost/billion_local_decisions_test pnpm --filter @acme/api exec tsx --test test/local-decisions-db.test.ts
```

This test verifies canonical decision pagination across multiple meetings,
saved-ID hydration, city availability, and citation validation against real
Postgres. It also checks that stale briefs disappear without read-time writes
or generation. It skips unless `LOCAL_DECISIONS_TEST_DATABASE_URL` is set.
Run it directly so cached Turbo results cannot hide a changed database state.
The notification integration test above covers local follow delivery separately.
