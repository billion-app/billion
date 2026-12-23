# deploy/big-mac

Configuration for the long-running services on `big-mac` — the Mac that runs the
scrapers and the local image model.

These files are **live infrastructure**, not build output or leftovers. Each one
is the versioned source of something currently installed on that host, so a
change here is a change to a running service.

| file                                     | installed as              | what it runs                                                                                                    |
| ---------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `com.billion.supervisor.plist`           | `~/Library/LaunchAgents/` | The scraper supervisor (`apps/supervisor`), which owns every scheduled and manual job                           |
| `billion-supervisor`                     | `~/.local/bin/`           | The wrapper launchd execs — resolves the pinned image, mounts state, runs the container                         |
| `com.billion.autodeploy.plist`           | `~/Library/LaunchAgents/` | Runs `billion-autodeploy` every 120 seconds                                                                     |
| `billion-autodeploy`                     | `~/.local/bin/`           | The existing automatic deployment service checks merged CI images and waits for scraper work to finish          |
| `com.billion.failure-investigator.plist` | `~/Library/LaunchAgents/` | Runs `billion-investigate-failures.mjs`, which has Claude Code fix a failing job and emails only when it cannot |
| `com.billion.flux-api.plist`             | `~/Library/LaunchAgents/` | The local FLUX HTTP server that generates header art when the hosted provider is unavailable                    |
| `Modelfile.billion-scraper`              | `ollama create`           | Pins the local LLM to a 32K context; the full advertised window costs startup latency and memory for no benefit |

## Do not edit these on the host

`scripts/deploy-scraper.mjs` reinstalls `com.billion.supervisor.plist` and
`billion-supervisor` from this directory on **every** deploy. An edit made
directly on `big-mac` is overwritten by the next one and is invisible to code
review — which is how a build of an unmerged branch once ended up running the
production backfills.

```sh
pnpm deploy:scraper            # deploy current origin/main
pnpm deploy:scraper --dry-run  # check without touching the host
```

The FLUX, autodeploy and failure-investigator plists and the Modelfile are installed by hand; they
change rarely and have no deploy step of their own.

## Failure investigator

The owner wants to hear about a failing job only when it needs them. The
supervisor queues each newly failing job in
`~/.local/state/billion/incidents/pending/`. launchd runs the investigator when
a file appears there, and every 15 minutes to move open incidents along. Each
incident is a small state machine, saved after every step:

```
new ─▶ awaiting-checks ─▶ awaiting-deploy ─▶ awaiting-rerun ─▶ closed (no email)
 │            └─────────────────┴──────────────────┴────────▶ escalated (email) ─▶ closed (recovered email)
 └─ transient ─▶ awaiting-rerun
```

For a new incident, Claude Code (Opus) works in a fresh worktree of `main`
under `~/.local/share/billion/fixer-worktrees/`, with the job's recent log
lines and the supervisor state beside it. It may edit, run `pnpm` tests and
commit, and must not push, deploy, or touch the production database. It
reports `fixed`, `transient` or `cannot-fix` in a `verdict.json` file. A
`fixed` verdict with a commit is pushed by this script, which holds the GitHub
token the agent never sees. The script opens the PR and merges it when CI
passes, at most three merges a day. It then waits for autodeploy to ship the
merge and reruns the job. The incident closes quietly only when that rerun
succeeds. A transient verdict skips straight to the rerun.

Anything else escalates with one email: no fix, red CI, a fix that did not
deploy or still fails, the daily merge budget spent, or a rerun that never
came. The email puts the agent's findings above the original alert. When the
escalated job next succeeds, a recovery email follows. The worktree stays
until the incident closes, so an unshipped fix can be inspected there.

The script runs from the autodeploy checkout, so it updates with each deploy.
Install the plist, a Claude token from `claude setup-token`, and a GitHub token
that can push branches, open PRs and merge in `billion-app/billion`, all by
hand:

```sh
umask 077
pbpaste > ~/.config/billion/claude-oauth-token   # the setup-token value
pbpaste > ~/.config/billion/github-token         # contents and pull requests: read and write
install -m 644 deploy/big-mac/com.billion.failure-investigator.plist ~/Library/LaunchAgents/
launchctl bootstrap "gui/$(id -u)" ~/Library/LaunchAgents/com.billion.failure-investigator.plist
launchctl kickstart -k "gui/$(id -u)/com.billion.supervisor"   # picks up the flag
```

The supervisor wrapper turns on queueing only when the plist exists. Without
a Claude token, every incident escalates with a note that no agent ran.
Without a GitHub token, a fix escalates with its branch left in the worktree.
Logs go to `~/Library/Logs/billion/failure-investigator{,.error}.log`.

## Automatic deployment waits for scraper work

The existing `com.billion.autodeploy` LaunchAgent runs `billion-autodeploy` every
120 seconds. The wrapper fetches `origin/main` in its dedicated checkout at
`~/.local/share/billion/autodeploy` and pulls that exact CI image. An unavailable
image leaves the running worker unchanged. Matching image and pin values skip
deployment.

Before replacing a running supervisor, the wrapper checks its direct children
and existing manual scraper entrypoints. Unknown sibling Node processes defer
deployment too. The known Cortese controller is separate infrastructure when it
has no active scraper child. A busy result preserves the pin and retries on the
next interval.

For an idle worker, the wrapper captures the old container ID and sends STOP to
its PID1 through Docker. It confirms the stopped state and checks for work
again. A job that started before STOP resumes without interruption, and the
deployment waits. The scheduler stays stopped only across an idle replacement.
Exit and signal cleanup sends CONT to the captured old ID, never a replacement
container with the same name. Failure to resume a still-present container is an
error. Removal of the old container after successful replacement is expected.

Before STOP, the wrapper atomically records the captured container ID in
`~/.local/state/billion/autodeploy-paused-container`. It retains that record until
CONT is confirmed or Docker confirms that the old container is gone. Each new
invocation recovers an owned pause before checking whether the image is already
current. This also covers a killed wrapper or failed cleanup. A corrupt record
or a container without the scraper-supervisor label stops deployment without
signaling an unrelated container. An operator pause without this record remains
untouched.

The installed local helper `~/.local/bin/billion-deploy-scraper.mjs` supplies the
existing `--local` deployment path. The wrapper passes its dedicated checkout
through `BILLION_DEPLOY_REPO`. This change does not replace that helper or the
LaunchAgent. From a reviewed, merged checkout on `big-mac`, install the wrapper
atomically:

```sh
install -m 755 deploy/big-mac/billion-autodeploy "$HOME/.local/bin/billion-autodeploy.next"
mv "$HOME/.local/bin/billion-autodeploy.next" "$HOME/.local/bin/billion-autodeploy"
```

The pause prevents the scheduled queue from starting another job during its
final check. A separate operator can still start a Docker-exec command after
that check. Start manual recovery after confirming the requested image, and
avoid another worker release while that recovery runs. A supervisor already
paused by an operator remains untouched.

Run the local CLI regression:

```sh
node --test scripts/scraper-autodeploy-idle.test.mjs
```

It executes the real wrapper with
isolated command, process, and signal fixtures, without a production connection.

## Why the supervisor files live here rather than in `apps/supervisor/`

They were briefly under `apps/supervisor/deploy/`, which put two conventions in
the repo for the same kind of thing — host configuration. Anything describing
what runs on `big-mac` belongs in one place, next to the FLUX plist that was
already here.

## OAuth-backed text and brief provider

The scraper can use a Responses-compatible proxy on this host for text and
structured briefs. The proxy owns login and token refresh; scraper containers do
not receive OAuth credentials. Keep the proxy running across logouts and host
restarts using its own service configuration.

Add these settings to `~/.config/billion/scraper.env`:

```dotenv
SCRAPER_FALLBACK_BASE_URL=http://host.docker.internal:10531/v1
SCRAPER_FALLBACK_MODEL=gpt-6-luna
SCRAPER_FALLBACK_PRIORITY=primary
```

`primary` puts this endpoint before the local LLM and hosted text providers,
including callers that normally request local structured generation first.
Other configured providers remain outage alternatives; search and vision keep
their own provider selection. Omit the priority setting or use `fallback` for
the previous outage-only behavior. Primary mode requires the endpoint URL.
Existing lens caches remain valid, so this changes new generation without
starting an archive-wide regeneration. Text jobs log their provider order;
structured generation records the selected provider in its existing provenance.

The container's `127.0.0.1` refers to itself. Verify the host endpoint from the
running container before enabling it; OrbStack exposes the host through
`host.docker.internal`. The model must appear in the proxy's `/v1/models`.
`SCRAPER_FALLBACK_API_KEY` is optional for proxies requiring a bearer token.

Deploy a merged image containing the fallback support using the command above.
The supervisor forwards these environment variables to jobs on restart.
Leaving the URL unset disables this fallback. It covers text and structured briefs. Search fallback requires native search
support from the endpoint and rejects responses without URL citations. The
current OAuth proxy with Luna passed live text and JSON checks but did not expose
native web search; the ordinary hosted search providers are still required. Image generation and crop review have a separate provider setting below. Adding the fallback does not invalidate existing lens caches.

## Subscription-backed header artwork

The host OAuth proxy also exposes `/v1/images/generations`. Select it for new
header artwork and use the text model's native Responses endpoint to review the
wide and square app crops:

```dotenv
SCRAPER_IMAGE_PROVIDER=codex
SCRAPER_IMAGE_MODEL=gpt-image-2
```

These use the existing `SCRAPER_FALLBACK_BASE_URL` and optional proxy bearer key.
The proxy owns subscription login and refresh. The scraper requests one image
at low quality and reads the returned raster's actual dimensions; the proxy may
return a different size from the requested one. Generation logs the selected
image model, dimensions and reported usage. Crop review records its successful
model, including local or DeepSeek outage alternatives.

A transport failure can fall back to local FLUX generation. The scheduled
header-art job never activates hosted BFL generation. A valid rejection remains
a rejection; another reviewer cannot override it. Moderation does not activate
another generator. Changing the image provider or model makes old terminal
rejections eligible for one new reviewed attempt, while accepted artwork stays
cached. Native Responses is required for embedded review images: this host's
proxy chat endpoint failed the same data-URL input in live verification.

Deploy the reviewed, merged image through the normal scraper deployment command
before restarting with these settings. Verify one reviewed image first using
`court-image-smoke`; use the job log, the stored image and the review record as
the evidence. Do not skip suitability review to recover the queue.

## Free-tier search with Tavily

For search independent of the OAuth model's native tools, add a Tavily API key
from [the Tavily dashboard](https://app.tavily.com) to `scraper.env` and select
Tavily explicitly:

```dotenv
TAVILY_API_KEY='your-private-api-key'
SCRAPER_SEARCH_PROVIDER=tavily
```

Use the free Researcher account with pay-as-you-go disabled. Tavily currently
includes [1,000 monthly credits](https://www.tavily.com/pricing). Each scraper
search requests `basic` depth with automatic parameter selection disabled,
which uses one credit, and at most five results. This does not guarantee that
1,000 credits cover every scheduled job; a research loop may search repeatedly.

Tavily searches share a process-wide budget of ten uncached attempts by default
(`SCRAPER_TAVILY_MAX_SEARCHES_PER_RUN`). Concurrent identical queries reuse one
request and successful results stay cached for that job. Failed searches also
count against the attempt budget. Before the first search, the job reads Tavily's
account usage and stops at the smaller of the provider's remaining credits and
the configured monthly ceiling (`SCRAPER_TAVILY_MONTHLY_CREDIT_LIMIT`, default
800). This reserves 200 credits on the Researcher plan. Zero disables searches.
The usage check fails closed; a budget stop never activates another search
provider. Account usage is a starting snapshot, so separate processes or other
applications sharing the account can spend concurrently. These limits conserve
quota; they do not guarantee full research coverage or spread usage evenly over
the month. A bill brief can still use official text when optional research is
unavailable, while perspectives without supporting citations remain absent.

In `tavily` mode, exhausted credits or an invalid key fail the search without
switching to a paid provider. Text generation retains its separate provider
order, including the OAuth fallback. Search returns source URLs and snippets;
the research agent must still open sources before citing their contents.

The default `hosted` mode retains the existing hosted search. If a Tavily key is
configured in that mode, Tavily is tried after hosted search fails and before
the Responses endpoint's native-search fallback. Deploy a merged image and
restart through the usual deployment script to activate host settings.

## Private SearXNG trial

The [pinned Compose service](searxng/compose.yaml) exposes JSON search only on
loopback port 8888. Its [engine settings](searxng/settings.yml) use upstream web
engines, so rate limits, CAPTCHAs and irrelevant results remain possible. This
service does not replace the scraper supervisor or resume paused jobs.

The November candidate job explicitly selects Mwmbl. The checked-in settings make
that engine available with `disabled: true`, which leaves it out of default
searches while allowing explicit selection. Update `settings.yml` on an existing
host before deploying the candidate worker, then restart the existing service
with `docker compose restart searxng`. This settings update does not require
replacing the host's image or certificate configuration.

Copy the `searxng` directory to `~/.config/billion/searxng` on Big Mac and create
an ignored private `.env` containing `SEARXNG_SECRET` (a random 32-byte hex secret).
Do not commit that value. Start and inspect the service from that directory:

```sh
docker compose up -d
docker compose logs --tail 50
docker compose down
```

Run the [bounded comparison](../../apps/scraper/README.md#search-research-verification)
before selecting it for production. For a local trial of the Big Mac endpoint,
forward its loopback port over SSH:

```sh
ssh -N -L 18888:127.0.0.1:8888 big-mac
```

Use `SCRAPER_SEARXNG_BASE_URL=http://127.0.0.1:18888` from the local checkout.
A successful JSON response is not enough: inspect readable pages, relevance to
the specific bill, and coverage of the requested evidence. Keep Tavily as an
explicit alternative if the trial is weak; there is no automatic paid fallback.

After a successful trial, the scraper container can use these settings in its
private `scraper.env`:

```dotenv
SCRAPER_SEARCH_PROVIDER=searxng
SCRAPER_SEARXNG_BASE_URL=http://host.docker.internal:8888
```

Apply the research-library migration and deploy a merged scraper image before
resuming jobs. Provider selection, schema application, deployment and resumption
are separate operations. See [shared research](../../docs/scraper-research.md)
for cache behavior and provenance.
