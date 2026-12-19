# Data Sources API

A reference for every data source Billion can access, the TypeScript function to call for each, and what it returns. Intended for teammates working on article generation, app redesign, or any feature that needs civic data without reading through scraper/adapter code.

All live-API functions come from `@acme/api`. Scrapers run as CLI jobs in `apps/scraper` and populate the database — they are not callable at request time.

---

## Quick index

| Category                                                | What you get                                           | Import                |
| ------------------------------------------------------- | ------------------------------------------------------ | --------------------- |
| [Ballot & elections](#ballot--elections)                | Contests, candidates, polling places, ballot measures  | `@acme/api`           |
| [Ballot-measure enrichment](#ballot-measure-enrichment) | Summaries, fiscal impact, pro/con arguments, citations | `@acme/api`           |
| [State legislation](#state-legislation)                 | CA bills, legislators, votes                           | `@acme/api`           |
| [Local government](#local-government)                   | City/county meetings, ordinances, votes                | `@acme/api`           |
| [CA election results](#ca-election-results)             | Statewide vote counts (live JSON feed)                 | `@acme/api`           |
| [Address autocomplete](#address-autocomplete)           | Street-address suggestions + place details             | `@acme/api`           |
| [Corpus content (DB)](#corpus-content-db)               | Bills, court cases, government content articles        | tRPC `content` router |
| [Scrapers (background jobs)](#scrapers-background-jobs) | Congress bills, SCOTUS, Federal Register, LAO, CA SOS  | `apps/scraper` CLI    |

---

## Ballot & elections

**Source:** Google Civic Information API  
**Entry point:** `packages/api/src/lib/civic.ts`  
**Auth:** `GOOGLE_CIVIC_API_KEY`  
**Rate limit:** 25,000 req/day free

> ⚠️ **The Representatives API was turned down by Google on April 30, 2025.** Only the **Elections** endpoints (`elections`, `voterinfo`, results) remain live — those power `getElections` / `getVoterInfo` and the whole enrichment pipeline, and are the only Civic functions the app consumes. The old `getRepresentatives` / `getRepresentativesEnriched` functions (which called the dead `/representatives` endpoint and were unused by any screen) have been **removed**. A replacement "your elected officials" lookup — Open States for legislators, Legistar for local, OCD-IDs via the still-live Divisions API for address→district — is tracked as a roadmap feature in [issue #123](https://github.com/billion-app/billion/issues/123). See `docs/civic-data-sources.md`.

```ts
import {
  getDistrictElectionResults,
  getElectionResults,
  getElections,
  getVoterInfo,
} from "@acme/api";

// Or, for direct tRPC consumption:
// civic.getVoterInfo({ address, electionId })
```

| Function                                    | Args                               | Returns                                                                       |
| ------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------- |
| `getElections()`                            | —                                  | `Election[]` — all elections Google knows about                               |
| `getVoterInfo(address, electionId)`         | street address string, election ID | `VoterInfoResponse` — contests, polling places, drop boxes, enriched measures |
| `getElectionResults(stateFips, countyFips)` | FIPS codes                         | CA SOS results for the matching jurisdiction                                  |
| `getDistrictElectionResults(districtRef)`   | `DistrictRef`                      | narrowed by district                                                          |

**`getVoterInfo` runs the full enrichment pipeline** — ballot measures come back with summaries, fiscal impact, pro/con arguments, and per-field citations from the cross-validation engine. The raw Google Civic response alone omits nearly all content fields; this is what fills them.

Key return types (all exported from `@acme/api`):

- `Contest` — a race or measure on the ballot (includes enriched `CanonicalMeasure` fields when present)
- `Candidate` — name, party, photo, channels, incumbency, Vote Smart bio
- `PollingLocation` — address, hours, type
- `MeasureCitationRef` / `MeasureArgumentRef` — light serializable shapes used in the tRPC response

---

## Ballot-measure enrichment

**Source:** cross-validation engine pulling from 7 sources  
**Entry point:** `packages/api/src/lib/measure-crossvalidate.ts`  
**Auth:** `VOTE_SMART_API_KEY` (optional — Vote Smart adapter skips if absent)  
**When to call directly:** when you need enriched measure data outside the `getVoterInfo` flow — e.g. article generation, batch enrichment scripts

```ts
import type {
  CanonicalMeasure,
  MeasureCitation,
  MeasureSourceData,
  SourceTier,
} from "@acme/api";
import type { CanonicalMeasure } from "@acme/api/lib/measure-sources/types";
import { crossValidateMeasure, SOURCE_TIER_RANK } from "@acme/api";
// or via the named subpath:
import { crossValidateMeasure } from "@acme/api/lib/measure-crossvalidate";

const result: CanonicalMeasure = await crossValidateMeasure(
  {
    title: "Proposition 1",
    subtitle: "...", // optional — Google Civic's own text, used as last-resort
    text: "...",
    url: "...",
  },
  {
    stateAbbrev: "CA",
    county: "Santa Clara",
    electionYear: 2024,
  },
);
```

`CanonicalMeasure` fields:

| Field                  | Type                    | Notes                                                                            |
| ---------------------- | ----------------------- | -------------------------------------------------------------------------------- |
| `title`                | `string`                | Measure title (passed through)                                                   |
| `summary`              | `string \| undefined`   | Best available summary; cite `citations` for the source                          |
| `summaryShort`         | `string \| undefined`   | One-sentence card preview                                                        |
| `summaryLong`          | `string \| undefined`   | Fuller detail-screen paragraph                                                   |
| `summaryIsAiGenerated` | `boolean`               | True when AI grounded on fetched text — UI should label it                       |
| `fiscalImpact`         | `string \| undefined`   | Official fiscal analysis (LAO for CA props, else Ballotpedia)                    |
| `fullText`             | `string \| undefined`   | Full measure text when available                                                 |
| `fullTextUrl`          | `string \| undefined`   | Link to the official text                                                        |
| `proArguments`         | `MeasureArgument[]`     | Attributed pro arguments                                                         |
| `conArguments`         | `MeasureArgument[]`     | Attributed con arguments                                                         |
| `citations`            | `MeasureCitation[]`     | One entry per populated field — `{field, sourceName, sourceUrl, tier, official}` |
| `discrepancies`        | `string[] \| undefined` | Fields where top-2 sources disagreed; for human review                           |

**Sources wired into the engine** (in trust-tier order):

| Source                      | Tier           | Scope                                             |
| --------------------------- | -------------- | ------------------------------------------------- |
| CA SOS Official Voter Guide | `state_sos`    | CA statewide props — AG summary, official pro/con |
| CA LAO Fiscal Analyses      | `state_sos`    | CA statewide props — nonpartisan fiscal impact    |
| LWV / CaVotes               | `lwv`          | CA statewide props — nonpartisan pros & cons      |
| Ballotpedia                 | `ballotpedia`  | Statewide + local lettered measures (all states)  |
| Wikipedia                   | `wikipedia`    | CA statewide props — encyclopedic overview        |
| Vote Smart                  | `vote_smart`   | State-level measures — summary + pro/con URLs     |
| Google Civic                | `google_civic` | The original input — lowest trust, always present |

When no human source has a summary, the engine falls back to grounded AI (SPUR Bay Area voter guide as source text), flagged `summaryIsAiGenerated: true`.

---

## State legislation

**Source:** Open States API v3  
**Entry point:** `packages/api/src/clients/open-states.ts`  
**Auth:** `OPEN_STATES_API_KEY`  
**Scope:** California state bills and legislators (expandable to other states)

This client backs **live** queries from the `openStates` tRPC router — search,
bill detail, legislators, votes — which is a different job from ingestion.
Durable state-bill ingestion into the `Bill` table runs through the
`open-states` scraper, which talks to the same API but with retry/backoff and a
persisted cursor. See [the scraper docs](./scraper.md#state-bills-open-states).

```ts
import type {
  GetBillsOptions,
  OpenStatesBill,
  OpenStatesPerson,
} from "@acme/api";
import {
  getBillDetails,
  getBills,
  getBillsBySponsor,
  getCurrentSessions,
  getLegislatorById,
  getLegislators,
  getVotes,
  openStatesClient,
} from "@acme/api";
// or
import { getBills } from "@acme/api/clients/open-states";

const bills = await getBills({
  state: "ca",
  session: "20232024",
  query: "housing",
});
const detail = await getBillDetails("ocd-bill/...");
const legislators = await getLegislators({ state: "ca" });
```

| Function                      | What it returns                                               |
| ----------------------------- | ------------------------------------------------------------- |
| `getBills(opts)`              | `OpenStatesBillSearchResult[]` — paginated bill search        |
| `getBillDetails(billId)`      | `OpenStatesBill` — full bill with actions, sponsors, versions |
| `getLegislators(opts)`        | `OpenStatesPerson[]` — legislators matching the query         |
| `getVotes(billId)`            | `OpenStatesVote[]` — roll-call votes for a bill               |
| `getCurrentSessions(state)`   | Active legislative sessions                                   |
| `getBillsBySponsor(personId)` | Bills sponsored by a legislator                               |
| `openStatesClient`            | Raw client for custom queries                                 |

---

## Local government

**Source:** Legistar Web API

**Entry point:** `packages/api/src/integrations/legistar.ts`

**Auth:** None for the currently configured public clients; verify per jurisdiction

**Jurisdictions wired:** San Jose (`sanjose`), Santa Clara County (`santaclara`), Sunnyvale (`sunnyvaleca`)

```ts
import type { LegistarMatter, LegistarMeeting, LegistarVote } from "@acme/api";
import { JURISDICTIONS, legistar, LegistarClient } from "@acme/api";
// or
import { legistar } from "@acme/api/integrations/legistar";

const meetings = await legistar.getMeetings("sanjose", {
  start: new Date("2026-08-01"),
  end: new Date("2026-08-31"),
});
const matters = await legistar.getLegislation("santaclara", {
  text: "budget",
});
const votes = await legistar.getVotes("sanjose", eventItemId);
```

| Method                                                  | Returns                                                                  |
| ------------------------------------------------------- | ------------------------------------------------------------------------ |
| `legistar.getMeetings(jurisdiction, dateRange?)`        | `LegistarMeeting[]` — meetings in an optional date range                 |
| `legistar.getLegislation(jurisdiction, query?)`         | `LegistarMatter[]` — matters matching optional filters                   |
| `legistar.getAgendaItems(jurisdiction, eventId)`        | `LegistarAgendaItem[]` — complete EventItems for one meeting             |
| `legistar.getVotes(jurisdiction, eventItemId)`          | `LegistarVote[]` — structured votes when the jurisdiction publishes them |
| `legistar.getBodies(jurisdiction)`                      | `LegistarBody[]` — committees and boards                                 |
| `legistar.getMatterAttachments(jurisdiction, matterId)` | `LegistarAttachment[]` — PDFs, staff reports, and links                  |

This is the stateless source transport used by the registered San José scraper. New application reads use the durable `legistar.listDecisions`, `getDecision`, `listBodies`, and `getIngestionHealth` tRPC procedures rather than calling the source client. Read [Local government decisions and Legistar](./local-government-legistar.md) before adding a jurisdiction; client IDs, field population, publication lifecycle, and outcome completeness vary.

---

## CA election results

**Source:** CA Secretary of State `media.sos.ca.gov` (keyless JSON feed)  
**Entry point:** `packages/api/src/clients/ca-sos-results.ts`  
**Auth:** None

```ts
import type { ElectionContestResult, ResultCandidate } from "@acme/api";
import { SOS_RESULTS_HOME } from "@acme/api";
// or
import { SOS_RESULTS_HOME } from "@acme/api/clients/ca-sos-results";
```

`SOS_RESULTS_HOME` is the base URL constant for constructing result-feed URLs. The actual fetching is done server-side through the `civic` tRPC router's `getElectionResults` / `getDistrictElectionResults` procedures, which call `getElectionResults()` and `getDistrictElectionResults()` from `@acme/api`.

---

## Address entry (client-side)

**Source:** Native device location via `expo-location`, plus typed entry

**Entry points:** `apps/expo/src/hooks/useDeviceAddress.ts` (permission, fix, and reverse geocoding),
`apps/expo/src/components/AddressAutocomplete.tsx` (shared field)

**Auth:** none — OS permission prompt instead of an API key

Nothing is sent while someone types. Once an address is saved and says where its
street is (a city, state or ZIP), `AddressDetails` shows the district lawmakers
from `civic.getElectedOfficials`, the district lookup the privacy policy names.
A street on its own is not sent. Keep any new lookup inside what that policy
allows: it rules out sending address text for autocomplete. The optional
RevAddress district fallback is off unless `REVADDRESS_API_KEY` is set, and the
policy has to name RevAddress before that key is set in production.

The Google Places autocomplete and place-details endpoints were removed. The
client asks for a one-shot foreground location fix and hands the coordinate to
the operating system's geocoder (iOS `CLGeocoder`, Android `Geocoder`) to get a
street address, so the coordinate reaches the platform's geocoding service but
not Billion's servers. Typed entry stays an equal path, because GPS locates the
person, not necessarily their registration. When the geocoder returns nothing
usable, the field asks for manual entry. Democracy Works requires a street
address; raw coordinates are never submitted as one. A successful fix fills
the field for review and explicit submission, since it may not be the voter’s
registered address. Typing or cancelling invalidates any pending location result.

`useDeviceAddress` owns the reverse-geocode and manual-entry fallback so every
surface behaves the same. `AddressAutocomplete` carries the "Use my location"
button next to the manual field and is used by the Feed greeting, the Elections
tab, How to Vote, and the representatives/ballot sections. The national ballot
form in `apps/expo/src/components/ballot/BallotLookupView.tsx` adds the same
shortcut to its existing field. Settings → Location
(`apps/expo/src/app/settings/location.tsx`) shows the saved address with
Change location and Remove actions, backed by `useUserAddress`.

---

## Corpus content (DB)

Scraped articles stored in PostgreSQL. Accessed via the `content` tRPC router — not direct function imports, because these are DB queries that belong in the server layer.

**tRPC procedures:**

```ts
// In a tRPC caller context:
const all = await trpc.content.getAll.query();
const item = await trpc.content.getById.query({ id: "...", type: "bill" });
const typed = await trpc.content.getByType.query({ type: "court_case" });
```

`ContentCard` shape (returned by all three procedures):

| Field           | Type                                             |
| --------------- | ------------------------------------------------ |
| `id`            | `string`                                         |
| `title`         | `string`                                         |
| `description`   | `string \| null`                                 |
| `type`          | `"bill" \| "court_case" \| "government_content"` |
| `isAIGenerated` | `boolean`                                        |
| `thumbnailUrl`  | `string \| null`                                 |

`getThumbnailForContent(id, type)` is also exported from `@acme/api` for cases where only the thumbnail is needed.

**DB tables populated by scrapers:**

| Table               | Populated by                 | Content                                            |
| ------------------- | ---------------------------- | -------------------------------------------------- |
| `Bill`              | `congress.ts` scraper        | Federal bills, actions, sponsor, status, full text |
| `GovernmentContent` | `federalregister.ts` scraper | EOs, proclamations, presidential memos             |
| `CourtCase`         | `scotus.ts` scraper          | Official Supreme Court opinions and order opinions |

---

## Scrapers (background jobs)

Background ingestion runs in `apps/scraper`, separately from request handling. Use the [scraper CLI guide](../apps/scraper/README.md#active-sources) for active names, destinations, and bounded commands, and [the supervisor](../apps/supervisor/README.md) for schedules.

Candidate-statement scrapers populate `CivicApiCache` so enrichment can reuse extracted source material. An adapter under `scrapers/disabled/` does not run merely because a request-time cache reader exists. Check both registration and the consuming API adapter when diagnosing missing data.

## Adding a new data source

1. Write a source adapter (`packages/api/src/lib/measure-sources/<name>.ts`) returning `MeasureSourceData | null`.
2. Assign it a `SourceTier` from `measure-sources/types.ts`.
3. Register it in the `Promise.all` in `crossValidateMeasure` (`measure-crossvalidate.ts`).
4. If the source requires pre-warming, write a scraper in `apps/scraper/src/scrapers/<name>.ts` and declare its environment contract in an adjacent `*.config.ts` and register it in `apps/scraper/src/scrapers.ts`.
5. Update `docs/civic-data-sources.md` and `docs/measure-enrichment.md`.

For an active cache-backed integration, follow `apps/scraper/src/scrapers/ca-sos-statements.ts` and `packages/api/src/lib/candidate-sources/ca-sos-cache.ts`.
