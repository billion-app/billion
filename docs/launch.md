# Launch and Environment Configuration

This is the operating guide for configuration across the monorepo. The typed
registry in `packages/env/src/registry.ts` owns variable metadata and Zod
schemas; adjacent scraper `*.config.ts` files own each scraper's requirements.
Together they drive setup prompts, the doctor, generated templates, and
fail-fast validation. `.env.example` is generated and contains no real secrets.

## Environment commands

The CLI uses Yargs for commands/options and Clack for interactive prompts. It
masks secret input, never prints configured values, and only asks for variables
belonging to the selected app surface.

```bash
# Guided setup, including why each value exists and where to obtain it
pnpm env:setup

# Walk every app surface; contributor onboarding uses this comprehensive mode
pnpm env:setup --target all

# Configure only one scraper's file
pnpm env:setup --target scraper --scraper congress --file .env.scraper.local

# Validate a local file without printing values
pnpm env:doctor --target scraper --scraper congress --file .env.scraper.local

# Validate variables injected into a CI job or deployed process
pnpm env:doctor --target scraper --scraper congress --source process

# Generate a secret-free deployment checklist/template
pnpm env:template --target scraper --scraper congress --output .env.scraper.example

# Regenerate the repository-wide example after changing the registry
pnpm env:example
```

`required` values make the doctor fail. `recommended` values produce warnings
but do not fail it. `optional` values are still validated when present.

## Loading policy

There is one contract, but not one universal loader:

- Next.js keeps its native environment loading because its build/runtime
  behavior and client-variable rules are framework-owned.
- Expo keeps its native `EXPO_PUBLIC_*` replacement because those values are
  compiled into the app bundle.
- Local Node tools (scrapers, Drizzle, and seeds) call the
  shared `@acme/env/load` loader. It reads root `.env.local`, then root `.env`,
  without overwriting variables already supplied by the shell.
- Production processes do not load files. The hosting platform, container
  scheduler, or secret-manager agent injects variables into `process.env`.

Do not add new `dotenv`, `dotenv-cli`, `with-env`, or ad hoc `@next/env` calls.
Add the variable to the registry and use the loader appropriate to the runtime.

## Requirement labels

- **Startup required** — the process will fail validation, fail during module
  loading, or cannot perform its primary job without the variable.
- **Launch required** — the process may start, but a user-facing launch feature
  will be broken or will serve mock data.
- **Feature required** — only the named feature or job needs it.
- **Optional** — the code has a fallback, skips enrichment, or uses a default.
- **Platform provided** — Vercel, Expo, Node, or CI owns it; do not normally add
  it to `.env` yourself.

## Where variables belong

| Runtime                 | Configure variables in                                   | Important boundary                                                                              |
| ----------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Next.js website and API | Vercel project settings; root `.env` locally             | Server secrets only. This app currently exposes no `NEXT_PUBLIC_*` variables.                   |
| Expo mobile app         | EAS environment variables; root `.env` locally           | Every `EXPO_PUBLIC_*` value is compiled into the client and is public. Never put secrets there. |
| Scraper container/jobs  | Container or scheduler secret store; root `.env` locally | All keys are server-side. The development command loads the root `.env`.                        |
| Database tooling        | Shell/CI secret store; root `.env` locally               | `POSTGRES_URL` grants direct database access and must remain secret.                            |

Do not commit a populated `.env`. Use separate keys for development and
production where providers support it, restrict keys to only the APIs they
need, and rotate any value that appears in logs or source control.

## Production launch minimum

These variables cover the website/API, a production mobile build, real civic
data, email workflows, and the registered scraper suite:

| Variable                  | Requirement      | Runtime                                      | Why                                                                                                                     |
| ------------------------- | ---------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_URL`            | Startup required | Next.js, DB tooling; all DB-writing scrapers | Stores application, auth, civic-cache, and scraped-content data.                                                        |
| `BETTER_AUTH_SECRET`      | Startup required | Next.js                                      | Signs/encrypts Better Auth data.                                                                                        |
| `RESEND_API_KEY`          | Feature required | Next.js                                      | Waitlist contact management and feedback email use it.                                                                  |
| `EXPO_PUBLIC_API_URL`     | Launch required  | Expo build                                   | Tells the installed app where the production Next.js/tRPC API lives.                                                    |
| `DEMOCRACY_WORKS_API_KEY` | Launch required  | Next.js API                                  | Enables address-scoped election and ballot reads through Democracy Works v2.                                            |
| `GOOGLE_CIVIC_API_KEY`    | Feature required | Next.js API                                  | Resolves divisions for the separate elected-officials lookup.                                                           |
| `REVADDRESS_API_KEY`      | Optional         | Next.js API                                  | Fallback district lookup when the Google Civic call fails. Sends the confirmed address to RevAddress.                   |
| `GOOGLE_PLACES_API_KEY`   | Launch required  | Next.js API                                  | Enables production address autocomplete and place details.                                                              |
| `OPENROUTER_API_KEY`      | Feature required | Content-enriching scrapers                   | Used by content scrapers; a local endpoint or deprecated direct DeepSeek key also satisfies their environment contract. |
| `CONGRESS_API_KEY`        | Feature required | `congress` scraper                           | Authenticates Congress.gov bill ingestion.                                                                              |
| `EXPO_ACCESS_TOKEN`       | Optional         | Next.js test send; `notify-followers` job    | Raises Expo Push rate limits. Alerts still send without it.                                                             |

The local FLUX variables configure explicit image jobs. The scheduled header-art
job is local-only; `BFL_API_KEY` remains available to the separate shared helper
but is not its fallback. The disabled video feed does not generate or store feed
images. Optional enrichment keys below improve coverage but do not prevent the
core app from starting.

## Next.js website and API

### Core server configuration

| Variable             | Requirement      | Used for                                 | Missing behavior                                                    | Where to get it                                                                                                                                                                                              |
| -------------------- | ---------------- | ---------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POSTGRES_URL`       | Startup required | Drizzle, Better Auth, tRPC data access   | Next.js environment validation fails or the first DB access throws. | Supabase project dashboard → **Connect** → connection string. See [Supabase connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres).                                             |
| `BETTER_AUTH_SECRET` | Startup required | Better Auth signing/encryption           | Next.js environment validation fails.                               | Generate a high-entropy secret, for example `openssl rand -base64 32`; see [Better Auth installation](https://www.better-auth.com/docs/installation).                                                        |
| `RESEND_API_KEY`     | Feature required | Waitlist Contacts API and feedback email | The app starts, but those actions fail with a configuration error.  | [Resend API Keys](https://resend.com/docs/dashboard/api-keys/introduction). Use **Full access** because the waitlist reads and mutates contacts, segments, and topics in addition to sending feedback email. |

For Supabase, copy the connection string rather than assembling it manually.
The usual production choice for Vercel is the transaction pooler (`:6543`),
which is intended for transient/serverless connections. A persistent scraper
container can use a direct connection when IPv6 is available or session mode
(`:5432`) when it is not. The current Drizzle migration config converts a
`:6543` pooler URL to `:5432` for schema operations.

If a provider gives you a URL with a password placeholder, replace the
placeholder with `encodeURIComponent(password)`, not the raw password and not an
encoded copy of the whole URL. For example, password `p@ss/word#1` becomes
`p%40ss%2Fword%231` inside the URL. Characters such as `@`, `/`, `#`, `?`, `%`,
and `:` can otherwise be interpreted as URL structure. A complete connection
string copied from the provider is normally already safe to paste.

### Email behavior

| Variable                                      | Requirement | Used for                                                                            | Default / missing behavior                                                                                                                                                                                                                            | Where to get it                                                                                                                         |
| --------------------------------------------- | ----------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `FEEDBACK_TO_EMAIL`                           | Recommended | Feedback recipient list                                                             | Defaults to `bugs@billion-news.app`, hard-coded in `packages/api/src/router/feedback.ts`. Comma-separated addresses are accepted.                                                                                                                     | An inbox monitored by the team.                                                                                                         |
| `FEEDBACK_FROM_EMAIL`                         | Recommended | Feedback sender identity                                                            | Defaults to `Billion Feedback <onboarding@resend.dev>`, which is unsuitable for a general production sender.                                                                                                                                          | Verify a domain in [Resend Domains](https://resend.com/docs/dashboard/domains/introduction), then use an address on it.                 |
| `RESEND_GENERAL_UPDATES_SEGMENT_ID`           | Optional    | Adds mailing-list subscribers to the General updates segment                        | Contacts are still created globally, but are not assigned to the segment.                                                                                                                                                                             | Create/copy the segment in the Resend Audience dashboard; see [Segments](https://resend.com/docs/dashboard/segments/introduction).      |
| `RESEND_GENERAL_UPDATES_TOPIC_ID`             | Optional    | Opts subscribers into the user-facing General updates topic                         | Contacts are created without that topic subscription.                                                                                                                                                                                                 | Create/copy the topic in Resend; see [Topics](https://resend.com/docs/knowledge-base/why-use-topics).                                   |
| `RESEND_MAILING_LIST_CONFIRMATION_FROM_EMAIL` | Optional    | Sends a one-time confirmation after a new subscription, and six-digit sign-in codes | New subscribers are still stored if it is missing; no confirmation email is sent. Existing/repeated subscribers never receive it again. Production also needs it, with `RESEND_API_KEY`, to offer email codes; see [Recovery email](#recovery-email). | Verify a domain in [Resend Domains](https://resend.com/docs/dashboard/domains/introduction), then use `Billion <hello@yourdomain.com>`. |

### Lock-screen alerts

| Variable            | Requirement | Used for                                        | Default / missing behavior                                            | Where to get it                                                                  |
| ------------------- | ----------- | ----------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `EXPO_ACCESS_TOKEN` | Optional    | Authenticates server sends to the Expo Push API | Alerts still send; Expo applies a lower rate limit without the token. | [Expo access tokens](https://expo.dev/accounts/[account]/settings/access-tokens) |

The phone is the identity: Expo registers a push token, `notifications.sync` stores prefs and saved bill IDs, and `notify-followers` sends the lock-screen alert. Simulator builds have no Expo token, so Settings → Test falls back to a local OS notification.

### Civic and address data

| Variable                  | Requirement      | Used for                                                                                                                                      | Default / missing behavior                                                                                              | Where to get it                                                                                                                                                                |
| ------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DEMOCRACY_WORKS_API_KEY` | Launch required  | Address-scoped elections and ballots                                                                                                          | Host startup succeeds without the key; ballot operations fail closed. Env doctor warns until configured.                | Obtain a Democracy Works API account/key with REST v2 `/elections` and `includeBallotData=true` entitlement; see [provider access](https://developers.democracy.works/api/v2). |
| `GOOGLE_CIVIC_API_KEY`    | Feature required | Divisions for elected officials                                                                                                               | Elected-officials lookup reports unavailable without the key.                                                           | Configure a server-side Google Civic key for `divisionsByAddress`.                                                                                                             |
| `REVADDRESS_API_KEY`      | Optional         | Fallback districts for elected officials when Google Civic fails                                                                              | The lookup depends on Google Civic alone, as before.                                                                    | Set it in production only after the privacy policy names RevAddress as a recipient of the confirmed address.                                                                   |
| `GOOGLE_PLACES_API_KEY`   | Launch required  | Address autocomplete and place details                                                                                                        | Falls back to `GOOGLE_CIVIC_API_KEY`, then local mock suggestions.                                                      | Enable **Places API (New)** and create a restricted server key; see [Places setup](https://developers.google.com/maps/documentation/places/web-service/cloud-setup).           |
| `OPEN_STATES_API_KEY`     | Feature required | California, Massachusetts, North Carolina, and Texas state bills; state legislators and voting records; required by the `open-states` scraper | Open States-backed enrichments are skipped or return no enrichment, and the `open-states` scraper fails env validation. | [Open States account/API keys](https://open.pluralpolicy.com/accounts/profile/).                                                                                               |
| `VOTE_SMART_API_KEY`      | Feature required | Candidate and state-measure enrichment                                                                                                        | Vote Smart-backed adapters skip enrichment.                                                                             | Request access from [Vote Smart](https://votesmart.org/share/api).                                                                                                             |

Use a dedicated `GOOGLE_PLACES_API_KEY` in production even though the code has
fallbacks. It allows tighter API restrictions and keeps Places usage separate
from Civic quotas.

### AI used by API-side enrichment

| Variable             | Requirement          | Used for                       | Default / missing behavior                                                                                           | Where to get it                                                  |
| -------------------- | -------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `GROQ_API_KEY`       | Optional for Next.js | API-side civic text generation | Used first; otherwise the provider falls back to OpenRouter, OpenAI, deprecated direct DeepSeek, then skips AI.      | [Groq console](https://console.groq.com/keys).                   |
| `OPENROUTER_API_KEY` | Optional fallback    | API-side civic text generation | Used after Groq and before OpenAI.                                                                                   | [OpenRouter keys](https://openrouter.ai/settings/keys).          |
| `OPENROUTER_MODEL`   | Optional             | OpenRouter model selection     | Defaults to `deepseek/deepseek-v4-flash`; change the slug to migrate models without changing code.                   | [OpenRouter models](https://openrouter.ai/models).               |
| `OPENAI_API_KEY`     | Optional fallback    | API-side civic text generation | Used when Groq and OpenRouter are absent; it is not used by the scraper.                                             | [OpenAI API keys](https://platform.openai.com/api-keys).         |
| `DEEPSEEK_API_KEY`   | Deprecated fallback  | API-side civic text generation | Used only when Groq, OpenRouter, and OpenAI are absent; retained temporarily for credential migration compatibility. | [DeepSeek API platform](https://platform.deepseek.com/api_keys). |

### Local model for debate advice and grading

The Trillion debate's advisory calls run on the owner's local model so that a post costs nothing in model fees. These calls are the fallacy check on each draft, the "does this quote say what the post claims" check and the private contradiction check on what a reader agrees with or posts. Skills-check grading also prefers the local model. The model is the Ollama server on big-mac, the same one the scraper uses. It listens on port 11434, and the scraper reaches it on the host. The production model is `billion-scraper:latest`.

The production API runs on Vercel, so it cannot reach big-mac directly. The owner exposes Ollama's `/v1` endpoint through a protected tunnel, such as a Cloudflare Tunnel behind Cloudflare Access. The API then sends the tunnel's credentials as extra headers. Until the tunnel is configured, leave `DEBATE_LOCAL_LLM_BASE_URL` unset. The advice calls are then skipped silently, and posting still works with no fallacy flags. The model is shared with the scraper, so a busy queue can push a check past its timeout; the post then goes through unchecked. Grading falls back to the hosted provider above.

| Variable                    | Requirement          | Used for                               | Default / missing behavior                                                                                                                  |
| --------------------------- | -------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `DEBATE_LOCAL_LLM_BASE_URL` | Optional for Next.js | Debate advice and skills-check grading | Unset: no fallacy flags, source check or contradiction prompts; grading uses the hosted provider. Example: `https://ollama.example.com/v1`. |
| `DEBATE_LOCAL_LLM_MODEL`    | Optional             | Model name on the local endpoint       | Defaults to `billion-scraper:latest`.                                                                                                       |
| `DEBATE_LOCAL_LLM_API_KEY`  | Optional secret      | Bearer token for the local endpoint    | Defaults to a placeholder that Ollama ignores.                                                                                              |
| `DEBATE_LOCAL_LLM_HEADERS`  | Optional secret      | Headers the tunnel requires            | A JSON object of strings, for example `{"CF-Access-Client-Id":"…","CF-Access-Client-Secret":"…"}`. Invalid JSON is ignored with a warning.  |

To try the local model from a development machine, forward the port and point the API at it:

```sh
ssh -f -N -L 11435:localhost:11434 big-mac
DEBATE_LOCAL_LLM_BASE_URL=http://localhost:11435/v1 pnpm dev
DEBATE_LOCAL_LLM_BASE_URL=http://localhost:11435/v1 pnpm --filter @acme/api debate-check-eval
```

The second command runs the debate prompts on labelled drafts and prints each verdict.

Check that no model is busy first with `ssh big-mac 'curl -s localhost:11434/api/ps'`. A non-interactive shell there does not have `ollama` on its `PATH`.

### Authentication providers and platform values

| Variable                        | Requirement                     | Used for                                            | Notes                                                                                                                                                                                                                                                                     |
| ------------------------------- | ------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AUTH_APPLE_BUNDLE_ID`          | Feature required                | Sign in with Apple                                  | The iOS bundle id, `app.billion-news.billion` in production. The app signs in natively and sends Apple's ID token; the server accepts it only when this is the token's audience. Leaving it absent hides the Apple button. See [Sign in with Apple](#sign-in-with-apple). |
| `AUTH_DEV_PASSWORD_LOGIN`       | Optional local                  | Email and password sign-in for testing              | `true` turns it on for a local server so you can sign in without Apple or a passkey. It is ignored when `NODE_ENV` is `production`, which includes Vercel previews.                                                                                                       |
| `VERCEL_ENV`                    | Platform provided               | Selects production, preview, or local auth base URL | Vercel supplies it.                                                                                                                                                                                                                                                       |
| `VERCEL_URL`                    | Platform provided               | Preview deployment URL and server-side tRPC origin  | Vercel supplies it.                                                                                                                                                                                                                                                       |
| `VERCEL_PROJECT_PRODUCTION_URL` | Platform provided               | Stable production auth callback URL                 | Vercel supplies it. Confirm the project has a production domain before enabling OAuth.                                                                                                                                                                                    |
| `PORT`                          | Optional local/runtime override | Local Next.js/tRPC origin fallback                  | Defaults to `3000`.                                                                                                                                                                                                                                                       |

| `AUTH_PASSKEY_RP_ID` | Feature required | Passkey sign-up and sign-in | The domain passkeys are bound to for life: `billion-news.app` in production. Leaving it absent hides passkeys. See [Passkeys](#passkeys). |
| `AUTH_PASSKEY_ORIGINS` | Optional | Origins a passkey ceremony may report | Comma-separated. Defaults to `https://<rpID>,https://www.<rpID>`, which covers the iOS app and both web hosts. Set `http://localhost:<port>` with `AUTH_PASSKEY_RP_ID=localhost` to test from a local browser. |
| `APPLE_TEAM_ID` | Feature required | `/.well-known/apple-app-site-association` | The 10-character Apple Developer Team ID. Without it that file is a 404, and iOS won't let the app use passkeys. |

The app asks `auth.methods` which of these the server offers and shows only those buttons.

#### Passkeys

A person can make an account with only a name and a passkey, and sign in with Face ID or Touch ID. A [recovery email](#recovery-email) is the way back in when the passkey is lost. [passkey.ts](../packages/auth/src/passkey.ts) configures Better Auth's passkey plugin. Sign-up uses the plugin's passkey-first registration: the server stores only a five-minute challenge until the passkey verifies, then creates the user, passkey and session in one transaction, so an abandoned sign-up leaves no account. Better Auth's rate limiter counts per client IP in the `rate_limit` table; passkey sign-up allows 20 verified registrations an hour per IP. `/passkey/remove` replaces the plugin's delete and refuses to remove a person's last way in. Deleting an account deletes its passkeys by foreign-key cascade.

iOS lets the app use passkeys for `billion-news.app` only when that host serves `/.well-known/apple-app-site-association` naming the app, with no redirect. Production setup:

1. Set `APPLE_TEAM_ID` and `AUTH_PASSKEY_RP_ID=billion-news.app` in Vercel production, then redeploy.
2. Make `billion-news.app` serve this project instead of redirecting to `www` at Vercel's edge. [next.config.js](../apps/nextjs/next.config.js) then redirects every apex path except `/.well-known/` to `www`.
3. Check `curl -i https://billion-news.app/.well-known/apple-app-site-association` returns 200 JSON, and that Apple's CDN has it: `curl https://app-site-association.cdn-apple.com/a/v1/billion-news.app`.
4. Turn on Associated Domains for the App ID `app.billion-news.billion` (EAS Build syncs it from `ios.associatedDomains`), and ship a new store build: the native module and entitlement change the fingerprint, so an OTA can't deliver passkeys.

#### Universal links

The same file lists `/d/*` and `/puzzle` under `applinks`, so an installed app opens a shared debate or puzzle straight from the https link. `ios.associatedDomains` names both `billion-news.app` and `www.billion-news.app`, because the app makes its share links from `EXPO_PUBLIC_API_URL`, which is the `www` host. The steps above cover both: the Team ID serves the file on `www`, and the apex needs step 2. The entitlement is native, so it reaches phones only in a new store build.

Android is not offered passkeys yet: Android reports an `android:apk-key-hash:` origin and needs `/.well-known/assetlinks.json`.

#### Recovery email

A passkey-only account has no email, so losing the passkey would lose the account. After a passkey sign-up the app offers an optional "Add an email" step, labelled "Recommended for recovery", and Settings › Account › Recovery email adds or changes one later. Someone who lost their passkey taps "Lost your passkey? Use your email" on the sign-in sheet, enters the six-digit code sent there, and is asked to add a new passkey. The web candidate-research editor signs in the same way.

[email-code.ts](../packages/auth/src/email-code.ts) configures Better Auth's emailOTP plugin: codes last 10 minutes, allow 3 tries and are stored hashed. Sign-up by code is off, so a code opens only an account that already has that verified email. A verified email counts as a way in, so a person who has one may remove their last passkey. To keep from revealing whether an email has an account, a code request always answers the same way, and every refused sign-in code gets the same `INVALID_OTP`. Sends are capped at 5 an hour per email address (a hashed key in `rate_limit`) and 10 per 10 minutes per IP per path (Better Auth's limiter). Adding an email needs a recent sign-in, like adding a passkey.

Production sends codes through Resend with `RESEND_API_KEY` and `RESEND_MAILING_LIST_CONFIRMATION_FROM_EMAIL`; without both, the app hides every email-code button. A local dev server (`NODE_ENV=development`) prints each code to its console and never sends mail. Tests pass their own sender.

#### Sign in with Apple

The app uses the native Apple sheet, so the server needs no Apple key or Services ID: Better Auth checks the ID token's signature against Apple's public keys and its audience against `AUTH_APPLE_BUNDLE_ID`. Apple Developer setup is the App ID `app.billion-news.billion` with the Sign in with Apple capability turned on; `ios.usesAppleSignIn` in the app config adds the entitlement at build time. Apple sends a person's name only on their first sign-in, so the app forwards it with the token.

App Store guideline 5.1.1(v) requires account deletion in the app. Settings → Delete account calls Better Auth's `/delete-user`. In the same transaction that deletes the user row, [delete-account.ts](../packages/auth/src/delete-account.ts) deletes their saved items, unused email codes and the debate posts nobody answered; a post someone else answered keeps its place with its words erased and no author, so the replies stay readable.

`AUTH_REDIRECT_PROXY_URL` is mentioned in older local-tunnel documentation and
is present in `turbo.json`, but application code does not currently read it.
Do not treat it as a launch requirement without reintroducing a consumer.

## Expo mobile app

| Variable              | Requirement     | Used for                                   | Missing behavior                                                                                                      | Where to configure it                                                                                                                                                                 |
| --------------------- | --------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL` | Launch required | Base URL for `/api/trpc` and auth requests | Local development attempts host auto-detection; an installed production build has no reliable fallback and can throw. | Add the public HTTPS origin, such as `https://app.example.com`, to the EAS production environment. See [EAS environment variables](https://docs.expo.dev/eas/environment-variables/). |

Do not append `/api/trpc`; the client appends it. Do not use a trailing slash.
Because this is an `EXPO_PUBLIC_*` variable, its value is visible in the app
bundle. It must contain only the public API origin, never an API key or secret.

Mobile analytics reads `EXPO_PUBLIC_POSTHOG_TOKEN` directly in
[PostHog initialization](../apps/expo/src/config/posthog.ts). Configure this
public project token in `apps/expo/.env` locally and in each EAS environment.
Expo inlines it into the JavaScript bundle; it is not a secret. Keeping it out
of `app.config.js` means future token rotations do not change the native
fingerprint and can ship in a compatible OTA update. The initial migration
changes the fingerprint because it removes the old `extra.posthogProjectToken`
field, so it still needs a new store build.

`POSTHOG_HOST` continues to configure the ingestion host through app config.
The old `POSTHOG_PROJECT_TOKEN` EAS variable is retained only for releases built
from older source; current source uses `EXPO_PUBLIC_POSTHOG_TOKEN`.

## Scraper and scheduled data jobs

The registered CLI scrapers are `whitehouse`, `federalregister`, `legistar`,
`congress`, `scotus`, `open-states`, `scc-cvig`, and `ca-sos-statements`. The registry in
`apps/scraper/src/scrapers.ts` is authoritative. SCOTUS reads official opinion
and order-opinion PDFs without a CourtListener token. Files under
`scrapers/disabled/` are inactive. See the [scraper CLI
guide](../apps/scraper/README.md#active-sources) for destinations and examples.

### Shared scraper variables

| Variable                       | Requirement                      | Used for                                                        | Missing behavior                                                                                                                                                                                         | Where to get it                                                                                                                                         |
| ------------------------------ | -------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OPENROUTER_API_KEY`           | Preferred for content enrichment | Articles, summaries, image keywords, and dual-lens web research | Environment validation also accepts a local endpoint or the deprecated direct DeepSeek key for registered content scrapers.                                                                              | [OpenRouter keys](https://openrouter.ai/settings/keys).                                                                                                 |
| `OPENROUTER_MODEL`             | Optional                         | Selects the OpenRouter text model                               | Defaults to `deepseek/deepseek-v4-flash`.                                                                                                                                                                | [OpenRouter models](https://openrouter.ai/models).                                                                                                      |
| `LOCAL_LLM_BASE_URL`           | Preferred local provider         | Text generation and generated-image review                      | Used before hosted text providers and before DeepSeek image review; Docker Desktop/OrbStack commonly uses `http://host.docker.internal:11434/v1` for host Ollama.                                        | Run an OpenAI-compatible multimodal server such as Ollama.                                                                                              |
| `LOCAL_LLM_MODEL`              | Optional                         | Local text and image-review model                               | Defaults to `billion-scraper:latest`; the deployment Modelfile derives it from `qwen4:35b-a3b` (Ollama 0.40.21 or newer) with a bounded 32K context. The model must accept image URL content for review. | Install or create the model in the local server.                                                                                                        |
| `LOCAL_LLM_API_KEY`            | Optional secret                  | Bearer token for protected local endpoints                      | Defaults to the ignored `ollama` placeholder.                                                                                                                                                            | Set only if the endpoint requires authentication.                                                                                                       |
| `DEEPSEEK_API_KEY`             | Hosted fallback                  | Direct text, web-search, and generated-image review             | Text uses it after modern providers; image review uses it only when the local review is unavailable.                                                                                                     | [DeepSeek API platform](https://platform.deepseek.com/api_keys).                                                                                        |
| `POSTGRES_URL`                 | Required for all active scrapers | Raw content, civic cache, AI fields, and feed rows              | Zod validation fails before a scraper starts.                                                                                                                                                            | Copy a provider connection string. When substituting credentials yourself, percent-encode only the username/password components, not the whole URL.     |
| `BFL_API_KEY`                  | Optional hosted provider         | Shared FLUX image helper; not the scheduled header-art job      | The shared helper uses BFL only after local FLUX fails. Scheduled header art calls the local-only helper and never uses this key.                                                                        | Create a key under API → Keys in the [BFL dashboard](https://dashboard.bfl.ai); see the [BFL quick start](https://docs.bfl.ai/quick_start/get_started). |
| `BFL_MODEL`                    | Optional                         | Selects the BFL image model                                     | Defaults to `flux-2-klein-9b`. Only change this to a model endpoint supported by the current request payload.                                                                                            | [BFL model documentation](https://docs.bfl.ai/).                                                                                                        |
| `LOCAL_FLUX_BASE_URL`          | Local image provider             | Local FLUX HTTP API                                             | Required by scheduled header art. Receives `POST /generate`; on macOS containers use `http://host.docker.internal:8080`.                                                                                 | The Big Mac launchd template is under `deploy/big-mac`.                                                                                                 |
| `LOCAL_FLUX_MODEL`             | Optional                         | Local FLUX model name                                           | Defaults to `klein`.                                                                                                                                                                                     | Use a model accepted by the local server.                                                                                                               |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Optional                         | Gemini vision fallback for PDF candidate statements             | `scc-cvig` uses text-layer PDF extraction only and skips the vision fallback.                                                                                                                            | Create a key in [Google AI Studio](https://aistudio.google.com/app/apikey).                                                                             |
| `SCRAPER_FORCE_AI_REGEN`       | Optional operational flag        | Forces AI field regeneration for unchanged rows                 | Default is off. Set exactly `1` for a deliberate backfill; it can incur substantial API cost.                                                                                                            | Set manually for one controlled job.                                                                                                                    |

### Per-scraper requirements

Each scraper owns a lightweight adjacent `*.config.ts` declaration containing
its source and environment requirements. Both `env:setup` and runtime Zod
validation consume those declarations. An `all` run validates their union.

Content scrapers require at least one of `OPENROUTER_API_KEY`,
`LOCAL_LLM_BASE_URL`, or deprecated `DEEPSEEK_API_KEY`. General text generation
prefers the local endpoint when configured; structured output and web research
have their own selection rules in `apps/scraper/src/utils/ai/provider.ts`.

| CLI name            | Required configuration                                     | Additional behavior                                                 |
| ------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------- |
| `whitehouse`        | `POSTGRES_URL` and a text provider                         | Presidential actions RSS and article pages                          |
| `federalregister`   | `POSTGRES_URL` and a text provider                         | Keyless Federal Register source                                     |
| `congress`          | `POSTGRES_URL`, `CONGRESS_API_KEY`, and a text provider    | Federal legislation                                                 |
| `open-states`       | `POSTGRES_URL`, `OPEN_STATES_API_KEY`, and a text provider | `OPEN_STATES_STATES` selects jurisdictions                          |
| `legistar`          | `POSTGRES_URL`                                             | Ingestion windows and document limits come from its contract        |
| `scc-cvig`          | `POSTGRES_URL`                                             | Optional `GOOGLE_GENERATIVE_AI_API_KEY` for PDF extraction fallback |
| `ca-sos-statements` | `POSTGRES_URL`                                             | Public candidate pages with PDF fallback                            |

For optional image providers and source-specific limits, use the adjacent
`*.config.ts` contract or `pnpm env:setup --target scraper --scraper NAME`.

### Per-run source limits

Use `--max-items 10` for a one-off override, or configure the scraper-specific
variable below. A once-daily schedule makes a per-run limit an effective daily
limit; retries and additional invocations each receive a fresh allowance.

| Variable                        | Default | Unit                                |
| ------------------------------- | ------- | ----------------------------------- |
| `FEDERALREGISTER_MAX_ITEMS`     | 20      | Federal Register documents          |
| `CONGRESS_MAX_ITEMS`            | 100     | Congress.gov bills                  |
| `SCOTUS_MAX_ITEMS`              | 20      | Recent Supreme Court decisions      |
| `FEDERAL_COURTS_MAX_ITEMS`      | 86      | Federal court feeds                 |
| `SCC_CVIG_MAX_ITEMS`            | 10      | Santa Clara voter-guide PDFs        |
| `CA_SOS_MAX_ITEMS`              | 9       | California SOS office pages         |
| `OPEN_STATES_MAX_ITEMS`         | 100     | Open States bills, per state        |
| `SCRAPER_MAX_NEW_ITEMS_PER_RUN` | 10      | New records receiving AI/image work |

The last setting is an enrichment budget, not a source-fetch limit. New content
that cannot be enriched within the budget is deferred without publishing a raw
row. Existing records can receive source updates while enrichment is deferred.

`COURTLISTENER_API_KEY` is an authentication token despite its historical
`*_API_KEY` name. It is retained as a legacy environment declaration; the active
SCOTUS adapter does not use it. Store any retained token as a secret.

### Scraper cost-reporting overrides

These do not alter provider billing; they only change the estimates printed by
the scraper. Invalid, empty, or zero values fall back to the defaults shown.

| Variable              | Default | Tracks                                                          |
| --------------------- | ------- | --------------------------------------------------------------- |
| `LLM_INPUT_PRICE`     | `0.14`  | DeepSeek V4 Flash input estimate ($/1M tokens, cache-miss rate) |
| `LLM_OUTPUT_PRICE`    | `0.28`  | DeepSeek V4 Flash output estimate ($/1M tokens)                 |
| `VISION_INPUT_PRICE`  | `0.30`  | Gemini 2.5 Flash vision input estimate ($/1M tokens)            |
| `VISION_OUTPUT_PRICE` | `2.50`  | Gemini 2.5 Flash vision output estimate ($/1M tokens)           |
| `FLUX_IMAGE_PRICE`    | `0.015` | Cost estimate per generated BFL image                           |

## Build, CI, and framework-owned variables

`NODE_ENV`, `CI`, `npm_lifecycle_event`, `VERCEL`, `VERCEL_ENV`, `VERCEL_URL`,
and `VERCEL_PROJECT_PRODUCTION_URL` are supplied by the runtime or build
platform. They influence validation, logging, test retries, and URL selection.
Do not copy fixed production values into `.env.example`.

## Known unused or obsolete names

- `CA_SOS_API_KEY` is not read by application or scraper code. California
  election results and voter-guide sources currently use keyless public feeds.
- `AUTH_REDIRECT_PROXY_URL` has no current application-code consumer.
- `OPENAI_API_KEY` is an API-side fallback only; the scraper uses OpenRouter
  with deprecated direct DeepSeek as its credential-migration fallback.

## Local setup

From the repository root:

```bash
pnpm onboard
```

Contributor onboarding prefers an existing local Postgres (including
Postgres.app and Homebrew services) and falls back to the repository's Docker
Compose service on `127.0.0.1:54322`. It creates `.env`, generates the local auth
secret, applies the Drizzle schema, offers the same environment wizard, and can
prepare Expo native projects. See
[CONTRIBUTING.md](../CONTRIBUTING.md) for flags and the full decision order.

The normal scraper development command loads root `.env.local` first, then root
`.env`. Existing shell values win:

```bash
pnpm --filter @acme/scraper run start federalregister --max-items 1 --concurrency 1
```

`pnpm --filter @acme/scraper build` uses Vite to produce Node ESM artifacts.
The stable production entries are `dist/main.js` for the scraper CLI,
`dist/retroactive-lenses.js` for the dual-lens backfill, and
`dist/backfill-bill-descriptions.js` for missing bill summaries,
`dist/reprocess-content.js` for incomplete derived assets. Vite may also emit
shared chunks, so deploy the complete `dist/` directory. The production scraper
command remains `node dist/main.js`. It does **not** load an env file or contain
build-time environment values; inject variables through the
container/scheduler environment.

## Deployment and a central secret manager

The registry deliberately stores metadata and schemas, never secret values. A
central secret manager should be the source of truth for production values,
while Vercel, EAS, Render, Fly.io, or a self-hosted scheduler remains the final
delivery layer. This keeps one inventory without copying every secret into
every app.

Use one path or namespace per environment and surface, for example
`production/nextjs`, `production/expo`, and `production/scraper`. Grant each
deployment access only to its own path. In particular, Expo should receive only
`EXPO_PUBLIC_API_URL`; it must never receive database or provider secrets.

The deployment-neutral workflow is:

1. Generate a target template with `pnpm env:template`.
2. Create only those keys in the chosen central manager.
3. Let the platform integration or deploy job inject that target's keys.
4. Run `pnpm env:doctor --target ... --source process` before starting the app
   or scraper.

This works whether the scraper lands on Render, Fly.io, Docker Compose, or a
self-hosted scheduler. A future provider adapter can automate syncing from a
chosen manager; the registry and CLI do not need to change, and the repository
never becomes a production-secret store.

## Launch verification

### 1. Validate builds and configuration

```bash
pnpm typecheck
pnpm build
pnpm --filter @acme/scraper build
test -f apps/scraper/dist/main.js
test -f apps/scraper/dist/retroactive-lenses.js
```

The final three checks exercise the scraper's Vite build directly and verify only
its stable entry-point contract. Shared chunk names are intentionally not part
of launch verification.

### 2. Apply and inspect the database schema

For a brand-new database:

```bash
pnpm db:migrate
```

For an existing database whose schema was previously managed with `db:push`,
adopt migration tracking once before applying later migrations:

```bash
pnpm db:baseline
pnpm db:migrate
```

`db:baseline` is only for databases that already contain the schema represented
by `0000_baseline` and `0001_premium_famine`; it records those two migrations
without executing their DDL. It does not verify the live schema. Rehearse the
rollout with a non-production database or a restored production backup, verify
the target selected by `POSTGRES_URL`, and follow the complete safety checklist
in [Data layer — Migrations](./data-layer.md#migrations).

Do not use `db:push` as a deployment command. It bypasses the committed
migration history and should be limited to disposable local prototyping.

### 3. Run scraper smoke tests separately

Running the scrapers one at a time makes a missing source-specific key or
upstream outage obvious:

```bash
pnpm --filter @acme/scraper run start federalregister --max-items 1 --concurrency 1
pnpm --filter @acme/scraper run start congress --max-items 1 --concurrency 1
pnpm --filter @acme/scraper run start open-states --max-items 1 --concurrency 1
pnpm --filter @acme/scraper run start scc-cvig --max-items 1 --concurrency 1
pnpm --filter @acme/scraper run start ca-sos-statements --max-items 1 --concurrency 1
```

For an intentional test of every registered source, including White House and Legistar, configure their contracts first. Then run the bounded concurrent suite:

```bash
pnpm --filter @acme/scraper run start all --max-items 1 --concurrency 1
```

### 4. Inspect persisted content

```bash
psql "$POSTGRES_URL" -c "select title, length(full_text), left(full_text, 300) from government_content order by updated_at desc limit 5;"
psql "$POSTGRES_URL" -c "select bill_number, length(full_text), left(full_text, 300) from bill order by updated_at desc limit 5;"
psql "$POSTGRES_URL" -c "select case_number, length(full_text), left(full_text, 300) from court_case order by updated_at desc limit 5;"
```

Look for raw HTML, repeated navigation text, broken PDF columns, extremely
short `full_text`, and encoding damage before forcing any AI regeneration.

### 5. Exercise user-facing launch paths

- Submit the website waitlist form and confirm the Resend contact, optional
  segment, and optional topic membership.
- Submit feedback from the mobile app and confirm delivery from the verified
  sender to `FEEDBACK_TO_EMAIL`.
- In a production mobile build, test address autocomplete, ballot lookup,
  representatives, and polling-place responses against a real address.
- Test auth callback URLs on both a Vercel preview and the production domain if
  a social provider is enabled.

## Keeping the registry, docs, and `.env.example` current

When adding or removing an environment-variable read:

1. Add or update the definition in `packages/env/src/registry.ts`, including
   its surface, requirement, secret flag, explanation, schema, and setup URL.
2. For a scraper-specific value, declare its requirement in that scraper's
   adjacent `*.config.ts`; do not add a per-scraper matrix to the env package.
3. Reuse the exported schema at a runtime boundary when applicable.
4. Run `pnpm env:example`; do not hand-edit `.env.example`.
5. Update the relevant runtime and feature table in this guide.
6. Update `turbo.json` if a Turbo task must receive or hash the variable.
7. Document whether absence prevents startup, disables one feature, produces
   mock data, or merely changes an operational default.

Useful audit command:

```bash
rg -n --hidden --glob '!node_modules/**' --glob '!.git/**' \
  --glob '!**/.next/**' --glob '!**/dist/**' \
  'process\.env|import\.meta\.env|Deno\.env|getenv' .
```

## Related documentation

- [Scraper pipeline](./scraper.md)
- [Civic data sources](./civic-data-sources.md)
- [Data layer](./data-layer.md)
- [iOS release builds](./ios-release.md)
- [Localtunnel setup](./localtunnel.md)
