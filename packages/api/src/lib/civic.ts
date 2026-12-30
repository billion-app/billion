/**
 * Civic lookup and enrichment services
 *
 * Ballots: Democracy Works v2. Divisions: Google Civic (elected officials only).
 */

import { createHash } from "crypto";

import { and, eq, gt } from "@acme/db";
import { db } from "@acme/db/client";
import { CivicApiCache } from "@acme/db/schema";

import type {
  DistrictRef,
  ElectionContestResult,
  StatewideOffice,
} from "../clients/ca-sos-results";
import type { CrossValidateContext } from "./measure-crossvalidate";
import type { ElectionGuidance } from "./voting-logistics/ca-sos-cache";
import type { CountyLocations } from "./voting-logistics/county-locations-cache";
import {
  getDistrictResults,
  getStatewideResults,
} from "../clients/ca-sos-results";
import {
  BALLOT_CACHE_VERSION,
  ballotSelectionDate,
  createDemocracyWorksClient,
} from "../clients/democracy-works";
import { recordBallotResearchDemand } from "./ballot-research-demand";
import { loadCaliforniaGuideResults } from "./california-guide-results";
import { selectCaliforniaGuideStandings } from "./california-guide-standings";
import {
  CA_POLLING_ADDRESS_HASH,
  CA_POLLING_ENDPOINT,
  californiaPollingReportSchema,
  pollingCacheParams,
} from "./california-polling";
import { getCachedCandidate, setCachedCandidate } from "./candidate-cache";
import { crossValidateCandidate } from "./candidate-crossvalidate";
import { generateRoleDescription } from "./civic-ai";
import { getRoleDescription, saveRoleDescription } from "./civic-descriptions";
import {
  mergeCandidateEnrichment,
  mergeMeasureCitations,
} from "./civic-enrichment-merge";
import { createCivicReadGuard } from "./civic-read-guard";
import { createVoterInfoLoader } from "./civic-voter-info";
import {
  attachIngestedBallotSources,
  confirmedBallotCounty,
} from "./ingested-ballot-sources";
import { crossValidateMeasure } from "./measure-crossvalidate";
import {
  CA_GENERAL_ELECTION_DATE,
  CA_OFFICIAL_GUIDE_ENDPOINT,
  currentCaliforniaGuide,
  officialGuideCacheParams,
} from "./official-guide-cache";
import {
  CA_REGIONAL_MEASURES_ENDPOINT,
  currentRegionalMeasures,
} from "./regional-measures-cache";
import {
  TRILLION_ADDRESS_HASH,
  TRILLION_ENDPOINT,
  trillionCacheParams,
} from "./trillion";
import {
  CA_LOGISTICS_ENDPOINT,
  caLogisticsCacheParams,
} from "./voting-logistics/ca-sos-cache";
import {
  COUNTY_LOCATIONS_ENDPOINT,
  countyLocationsCacheParams,
  SANTA_CRUZ_JURISDICTION,
} from "./voting-logistics/county-locations-cache";

const CIVIC_API_BASE = "https://www.googleapis.com/civicinfo/v2";

function getApiKey(): string | null {
  return process.env.GOOGLE_CIVIC_API_KEY ?? null;
}

// ============================================================================
// DB Cache Helpers
// ============================================================================

const CACHE_TTL = {
  voterinfo: 24 * 60 * 60 * 1000,
  divisions: 30 * 24 * 60 * 60 * 1000,
  // Live results move fast on/after election night — keep it short so the feed
  // stays current, but long enough to shield the SOS source from every client.
  electionResults: 5 * 60 * 1000,
} as const;

function hashAddress(address: string): string {
  return createHash("sha256")
    .update(address.toLowerCase().trim())
    .digest("hex");
}

function stableStringify(obj: Record<string, unknown>): string {
  return JSON.stringify(obj, Object.keys(obj).sort());
}

async function getCached<T>(
  addressOrGlobal: string,
  endpoint: string,
  params: Record<string, unknown> = {},
): Promise<T | null> {
  const hash =
    addressOrGlobal === "__global__"
      ? "__global__"
      : hashAddress(addressOrGlobal);
  const paramsStr = stableStringify(params);
  const [row] = await db
    .select()
    .from(CivicApiCache)
    .where(
      and(
        eq(CivicApiCache.addressHash, hash),
        eq(CivicApiCache.endpoint, endpoint),
        eq(CivicApiCache.params, paramsStr),
        gt(CivicApiCache.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return row ? (row.responseData as T) : null;
}

/** Cached Trillion graph for one statewide measure; publication is gated by the caller. */
export async function getCachedTrillionGraph(
  electionDate: string,
  number: string,
): Promise<unknown> {
  return getCached<unknown>(
    TRILLION_ADDRESS_HASH,
    TRILLION_ENDPOINT,
    trillionCacheParams(electionDate, number),
  );
}

const GUIDE_SPLIT_ENDPOINT = "debate-guide-split-v1";
/** A split only changes when the guide's words do, and those are in the key. */
const GUIDE_SPLIT_TTL_MS = 5 * 365 * 24 * 60 * 60 * 1000;

/** Billion's split of one side's guide argument into claims, keyed by its words. */
export async function getGuideSplit(key: Record<string, string>) {
  return getCached<unknown>("__global__", GUIDE_SPLIT_ENDPOINT, key);
}

export async function setGuideSplit(
  key: Record<string, string>,
  split: unknown,
): Promise<void> {
  await setCache(
    "__global__",
    GUIDE_SPLIT_ENDPOINT,
    key,
    split,
    GUIDE_SPLIT_TTL_MS,
  );
}

/** Public statewide guide; it is not an address-matched ballot roster. */
export async function getCaliforniaGuide() {
  const value = await getCached<unknown>(
    "__global__",
    CA_OFFICIAL_GUIDE_ENDPOINT,
    JSON.parse(officialGuideCacheParams(CA_GENERAL_ELECTION_DATE)) as Record<
      string,
      unknown
    >,
  );
  return currentCaliforniaGuide(value);
}

export async function getCaliforniaRegionalMeasures() {
  const payload = currentRegionalMeasures(
    await getCached<unknown>("__global__", CA_REGIONAL_MEASURES_ENDPOINT, {
      electionDate: CA_GENERAL_ELECTION_DATE,
    }),
  );
  if (!payload) return null;
  return {
    ...payload,
    measures: payload.measures.map(
      ({ fullText: _fullText, ...measure }) => measure,
    ),
  };
}

export async function getCaliforniaGuideStandings() {
  const guide = await getCaliforniaGuide();
  const rows = await db
    .select({ data: CivicApiCache.responseData, params: CivicApiCache.params })
    .from(CivicApiCache)
    .where(
      and(
        eq(CivicApiCache.addressHash, CA_POLLING_ADDRESS_HASH),
        eq(CivicApiCache.endpoint, CA_POLLING_ENDPOINT),
        gt(CivicApiCache.expiresAt, new Date()),
      ),
    );
  const reports = rows.flatMap((row) => {
    const parsed = californiaPollingReportSchema.safeParse(row.data);
    return parsed.success && pollingCacheParams(parsed.data) === row.params
      ? [parsed.data]
      : [];
  });
  const params = {
    version: "2026-11-03-general-full-roster-v1",
    electionDate: guide?.electionDate,
  };
  let official = await getCached<
    Awaited<ReturnType<typeof loadCaliforniaGuideResults>>
  >("__global__", "californiaGuideResults", params);
  if (!official) {
    official = await loadCaliforniaGuideResults(guide, { fullRoster: true });
    await setCache(
      "__global__",
      "californiaGuideResults",
      params,
      official,
      60_000,
    );
  }
  return selectCaliforniaGuideStandings(guide, official, reports);
}

export async function getCaliforniaGuideResults() {
  const guide = await getCaliforniaGuide();
  const params = {
    version: "2026-11-03-general-v2",
    electionDate: guide?.electionDate,
    type: "general",
  };
  const cached = await getCached<
    Awaited<ReturnType<typeof loadCaliforniaGuideResults>>
  >("__global__", "californiaGuideResults", params);
  if (cached) return cached;
  const results = await loadCaliforniaGuideResults(guide);
  await setCache(
    "__global__",
    "californiaGuideResults",
    params,
    results,
    5 * 60_000,
  );
  return results;
}

async function setCache(
  addressOrGlobal: string,
  endpoint: string,
  params: Record<string, unknown>,
  data: unknown,
  ttlMs: number,
): Promise<void> {
  const hash =
    addressOrGlobal === "__global__"
      ? "__global__"
      : hashAddress(addressOrGlobal);
  const paramsStr = stableStringify(params);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs);
  await db
    .insert(CivicApiCache)
    .values({
      addressHash: hash,
      endpoint,
      params: paramsStr,
      responseData: data,
      fetchedAt: now,
      expiresAt,
    })
    .onConflictDoUpdate({
      target: [
        CivicApiCache.addressHash,
        CivicApiCache.endpoint,
        CivicApiCache.params,
      ],
      set: { responseData: data, fetchedAt: now, expiresAt },
    });
}

// ============================================================================
// Types
// ============================================================================

export interface Election {
  id: string;
  name: string;
  electionDay: string;
  ocdDivisionId: string;
}

export interface ElectionsResponse {
  kind: string;
  elections: Election[];
}

export interface Address {
  locationName?: string;
  line1: string;
  line2?: string;
  line3?: string;
  city: string;
  state: string;
  zip: string;
}

export interface PollingLocation {
  address: Address;
  notes?: string;
  pollingHours?: string;
  name?: string;
  voterServices?: string;
  startDate?: string;
  endDate?: string;
  sources?: Source[];
}

export interface Source {
  name: string;
  official: boolean;
  url?: string;
  /** Trust tier of this source (county_registrar > state_sos > … > ai). */
  tier?: string;
}

/** Which source supplied a particular measure field, for UI attribution. */
export interface MeasureCitationRef {
  field: string;
  sourceName: string;
  sourceUrl?: string;
  tier: string;
  official: boolean;
}

/** A single pro/con argument with attribution. */
export interface MeasureArgumentRef {
  text: string;
  author?: string;
  sourceName: string;
  sourceUrl?: string;
}

export interface Contest {
  providerIdentity?: { provider: "democracy_works"; contestId: string };
  /** Server-signed display translation capability; never part of ballot identity. */
  translationReference?: string;
  type: string;
  primaryParty?: string;
  electorateSpecifications?: string;
  special?: string;
  ballotTitle?: string;
  office?: string;
  level?: string[];
  roles?: string[];
  district?: ElectoralDistrict;
  numberElected?: string;
  numberVotingFor?: string;
  ballotPlacement?: string;
  candidates?: Candidate[];
  referendumTitle?: string;
  referendumSubtitle?: string;
  referendumUrl?: string;
  referendumBrief?: string;
  referendumText?: string;
  referendumProStatement?: string;
  referendumConStatement?: string;
  referendumPassageThreshold?: string;
  referendumEffectOfAbstain?: string;
  sources?: Source[];
  roleDescription?: string;
  summary?: string;
  /** One-sentence summary for the ballot card preview. */
  summaryShort?: string;
  /** Fuller plain-language summary for the measure detail screen. */
  summaryLong?: string;
  /** True when `summary` was AI-generated rather than from an official source. */
  summaryIsAiGenerated?: boolean;
  /** Official fiscal impact analysis (e.g. from the LAO or county). */
  fiscalImpact?: string;
  /** Structured, attributed pro arguments (preferred over referendumProStatement). */
  proArguments?: MeasureArgumentRef[];
  /** Structured, attributed con arguments. */
  conArguments?: MeasureArgumentRef[];
  /** Per-field source attribution for everything above. */
  citations?: MeasureCitationRef[];
}

export interface Candidate {
  providerIdentity?: { provider: "democracy_works"; candidateId: string };
  ballotStatus?: "onBallot" | "withdrewStillOnBallot";
  name: string;
  party?: string;
  candidateUrl?: string;
  phone?: string;
  photoUrl?: string;
  email?: string;
  orderOnBallot?: string;
  channels?: Channel[];
  /** Biography merged from candidate sources (Ballotpedia/Wikipedia/Vote Smart). */
  biography?: string;
  /** Verbatim candidate statement (county registrar / state SOS voter guide). */
  statement?: string;
  /** Citizen-friendly summary of `statement`. */
  statementSummary?: string;
  /** True when `statementSummary` was AI-generated, not from an official source. */
  statementSummaryIsAiGenerated?: boolean;
  /** True when the candidate currently holds the office (per Open States / Vote Smart). */
  incumbent?: boolean;
  /** Per-field source attribution for the enriched fields above. */
  citations?: MeasureCitationRef[];
}

export interface Channel {
  type: string;
  id: string;
}

export interface ElectoralDistrict {
  name: string;
  scope?: string;
  id?: string;
}

export interface AdministrationRegion {
  name: string;
  electionAdministrationBody?: AdministrationBody;
  localJurisdiction?: AdministrationRegion;
  sources?: Source[];
}

export interface AdministrationBody {
  name?: string;
  electionInfoUrl?: string;
  electionRegistrationUrl?: string;
  electionRegistrationConfirmationUrl?: string;
  absenteeVotingInfoUrl?: string;
  votingLocationFinderUrl?: string;
  ballotInfoUrl?: string;
  electionRulesUrl?: string;
  voterServices?: string[];
  hoursOfOperation?: string;
  correspondenceAddress?: Address;
  physicalAddress?: Address;
  electionOfficials?: ElectionOfficial[];
}

export interface ElectionOfficial {
  name?: string;
  title?: string;
  officePhoneNumber?: string;
  faxNumber?: string;
  emailAddress?: string;
}

export interface VoterInfoResponse {
  officialLocationSource?: Pick<
    CountyLocations,
    | "jurisdiction"
    | "electionDate"
    | "sourceName"
    | "sourceUrl"
    | "fetchedAt"
    | "coverage"
  >;
  /** Date-scoped official guidance collected independently of the ballot provider. */
  officialVotingGuidance?: ElectionGuidance;
  submittedAddress?: string;
  provider?: {
    name: "democracy_works";
    sourceUrl?: string;
    updatedAt?: string;
    fetchedAt: string;
    coverage: "partial";
    addressScope: "address" | "statewide_only" | "unknown";
    ballotDataStatus: "provided" | "unavailable";
    addressNormalization: "unavailable";
    logistics: "lookup_links_only";
  };
  kind: string;
  election: Election;
  otherElections?: Election[];
  normalizedInput: Address;
  pollingLocations?: PollingLocation[];
  earlyVoteSites?: PollingLocation[];
  dropOffLocations?: PollingLocation[];
  contests?: Contest[];
  state?: AdministrationRegion[];
  mailOnly?: boolean;
}

export interface CivicDivision {
  name: string;
  alsoKnownAs?: string[];
}

export interface DivisionByAddressResponse {
  kind: string;
  normalizedInput: Address;
  divisions: Record<string, CivicDivision>;
}

// ============================================================================
// API Functions
// ============================================================================

async function fetchCivicApi<T>(
  endpoint: string,
  params: Record<string, string> = {},
): Promise<T> {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error("GOOGLE_CIVIC_API_KEY not configured");
  }
  const url = new URL(`${CIVIC_API_BASE}/${endpoint}`);
  url.searchParams.set("key", apiKey);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4_000);
  try {
    const response = await fetch(url.toString(), {
      signal: controller.signal,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(
        `Google Civic API error: ${response.status} ${response.statusText} - ${JSON.stringify(error)}`,
      );
    }

    // Await the body so the deadline covers it as well as the headers.
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

/** Resolve an address to its current Open Civic Data political divisions. */
export async function getDivisionsByAddress(
  address: string,
): Promise<DivisionByAddressResponse> {
  const cached = await getCached<DivisionByAddressResponse>(
    address,
    "divisionsByAddress",
  );
  if (cached) return cached;

  const response = await fetchCivicApi<DivisionByAddressResponse>(
    "divisionsByAddress",
    { address },
  );
  await setCache(
    address,
    "divisionsByAddress",
    {},
    response,
    CACHE_TTL.divisions,
  );
  return response;
}

// ============================================================================
// Role/Level Inference from office name
// ============================================================================

function inferRole(office: string): string | undefined {
  const o = office.toLowerCase();
  if (o.includes("governor") && !o.includes("lieutenant"))
    return "headOfGovernment";
  if (o.includes("lieutenant governor")) return "deputyHeadOfGovernment";
  if (o.includes("president")) return "headOfState";
  if (o.includes("mayor")) return "headOfGovernment";
  if (
    o.includes("senator") ||
    o.includes("state senate") ||
    o.includes("upper")
  )
    return "legislatorUpperBody";
  if (
    o.includes("representative") ||
    o.includes("assembly") ||
    o.includes("house") ||
    o.includes("council") ||
    o.includes("delegate")
  )
    return "legislatorLowerBody";
  if (o.includes("judge") || o.includes("justice")) return "judge";
  if (o.includes("school board")) return "schoolBoard";
  if (
    o.includes("secretary of state") ||
    o.includes("attorney general") ||
    o.includes("treasurer") ||
    o.includes("controller") ||
    o.includes("comptroller") ||
    o.includes("superintendent") ||
    o.includes("commissioner") ||
    o.includes("auditor")
  )
    return "governmentOfficer";
  return undefined;
}

function inferLevel(office: string): string | undefined {
  const o = office.toLowerCase();
  if (
    o.includes("us ") ||
    o.includes("u.s.") ||
    o.includes("united states") ||
    o.includes("president")
  )
    return "country";
  if (
    o.includes("state ") ||
    o.includes("governor") ||
    o.includes("lieutenant governor") ||
    o.includes("secretary of state") ||
    o.includes("attorney general") ||
    o.includes("state treasurer") ||
    o.includes("state controller") ||
    o.includes("state comptroller") ||
    o.includes("state superintendent") ||
    o.includes("assembly")
  )
    return "administrativeArea1";
  if (o.includes("county") || o.includes("supervisor"))
    return "administrativeArea2";
  if (
    o.includes("mayor") ||
    o.includes("city council") ||
    o.includes("city ") ||
    o.includes("town ")
  )
    return "locality";
  return undefined;
}

// ============================================================================
// Contest Enrichment
// ============================================================================

/**
 * Bound outbound enrichment fan-out for a whole voterinfo request. Contests are
 * enriched concurrently and each contest fans out per candidate × multiple
 * sources, so a cold ballot could otherwise burst hundreds of simultaneous
 * fetches. This module-level limiter caps in-flight enrichments GLOBALLY (not
 * per-contest) so N contests can't multiply the cap.
 */
const ENRICH_CONCURRENCY = 5;
let enrichInFlight = 0;
const enrichQueue: (() => void)[] = [];

function withEnrichLimit<T>(thunk: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      enrichInFlight++;
      thunk()
        .then(resolve, reject)
        .finally(() => {
          enrichInFlight--;
          enrichQueue.shift()?.();
        });
    };
    if (enrichInFlight < ENRICH_CONCURRENCY) run();
    else enrichQueue.push(run);
  });
}

interface EnrichmentContext {
  stateAbbrev?: string;
  county?: string;
  electionYear?: number;
}

/**
 * Best-effort county extraction from a voter-info response. The Civic API has
 * no explicit county field, so we scan the places it tends to appear — the
 * election administration region/jurisdiction names and contest district
 * names — for a "<Name> County" string. Used to scope local measure sources.
 */
function deriveCounty(resp: VoterInfoResponse): string | undefined {
  const haystacks: (string | undefined)[] = [];
  for (const region of resp.state ?? []) {
    haystacks.push(region.name);
    haystacks.push(region.electionAdministrationBody?.name);
    haystacks.push(region.localJurisdiction?.name);
    haystacks.push(region.localJurisdiction?.electionAdministrationBody?.name);
  }
  for (const c of resp.contests ?? []) {
    haystacks.push(c.district?.name);
  }
  for (const h of haystacks) {
    const m = /([A-Z][A-Za-z.\s]+?)\s+County\b/.exec(h ?? "");
    if (m?.[1]) return `${m[1].trim()} County`;
  }
  return undefined;
}

async function enrichContest(
  contest: Contest,
  ctx?: EnrichmentContext,
): Promise<Contest> {
  if (contest.referendumTitle) {
    // Cross-validate across all measure sources (county registrar, state SOS,
    // Vote Smart, and the ballot provider) and merge by trust tier with source
    // attribution. AI is only used as a clearly-labeled last resort.
    const cvCtx: CrossValidateContext = {
      stateAbbrev: ctx?.stateAbbrev,
      county: ctx?.county,
      electionYear: ctx?.electionYear ?? new Date().getFullYear(),
    };

    try {
      const merged = await crossValidateMeasure(
        {
          title: contest.referendumTitle,
          subtitle: contest.referendumSubtitle ?? contest.summary,
          source:
            contest.sources?.[0]?.tier === "ballotpedia"
              ? {
                  tier: "ballotpedia",
                  sourceName: contest.sources[0].name,
                  sourceUrl: contest.sources[0].url,
                  official: false,
                }
              : undefined,
          text: contest.referendumText,
          url: contest.referendumUrl,
          proStatement: contest.referendumProStatement,
          conStatement: contest.referendumConStatement,
        },
        cvCtx,
      );

      contest.summary = merged.summary ?? contest.summary;
      contest.summaryShort = merged.summaryShort ?? merged.summary;
      contest.summaryLong = merged.summaryLong ?? merged.summary;
      contest.summaryIsAiGenerated = merged.summaryIsAiGenerated;
      contest.fiscalImpact = merged.fiscalImpact;
      contest.proArguments = merged.proArguments.length
        ? merged.proArguments
        : undefined;
      contest.conArguments = merged.conArguments.length
        ? merged.conArguments
        : undefined;
      contest.citations = mergeMeasureCitations(contest, merged);

      // Back-fill the legacy single-field shape so existing UI keeps working.
      if (!contest.referendumText && merged.fullText) {
        contest.referendumText = merged.fullText;
      }
      if (!contest.referendumUrl && merged.fullTextUrl) {
        contest.referendumUrl = merged.fullTextUrl;
      }
      if (!contest.referendumProStatement && merged.proArguments[0]) {
        contest.referendumProStatement = merged.proArguments[0].text;
      }
      if (!contest.referendumConStatement && merged.conArguments[0]) {
        contest.referendumConStatement = merged.conArguments[0].text;
      }

      // Expose each citation as a Source entry for attribution UIs.
      contest.sources = contest.citations.map((c) => ({
        name: c.sourceName,
        official: c.official,
        url: c.sourceUrl,
        tier: c.tier,
      }));
    } catch {
      // Enrichment failed entirely — leave the raw provider data intact.
    }
    return contest;
  }

  // Candidate branch: a non-referendum contest with candidates. Mirror the
  // referendum branch — fan out to candidate sources, merge by trust tier, and
  // attribute every surfaced field — but cache-only per candidate (no DB rows).
  if (contest.candidates?.length) {
    const electionYear = ctx?.electionYear ?? new Date().getFullYear();
    const office = contest.office ?? "";
    const district = contest.district?.name;
    await Promise.all(
      contest.candidates.map((candidate) =>
        withEnrichLimit(async () => {
          try {
            let merged = await getCachedCandidate(
              candidate.name,
              office,
              electionYear,
              ctx?.stateAbbrev,
              district,
              ctx?.county,
            );
            if (!merged) {
              merged = await crossValidateCandidate(
                {
                  name: candidate.name,
                  party: candidate.party,
                  office: contest.office,
                  district,
                  roles: contest.roles,
                  level: contest.level,
                },
                {
                  stateAbbrev: ctx?.stateAbbrev,
                  county: ctx?.county,
                  electionYear,
                },
              );
              await setCachedCandidate(
                candidate.name,
                office,
                electionYear,
                merged,
                ctx?.stateAbbrev,
                district,
                ctx?.county,
              );
            }

            mergeCandidateEnrichment(candidate, merged);
          } catch {
            // Best-effort per candidate: one failure must not break the contest
            // or the other candidates — leave the raw provider data intact.
          }
        }),
      ),
    );
  }

  if (contest.office && !contest.roleDescription) {
    const role = contest.roles?.[0] ?? inferRole(contest.office);
    const level = contest.level?.[0] ?? inferLevel(contest.office);

    const dbDesc = await getRoleDescription(role, level);
    if (dbDesc) {
      contest.roleDescription = dbDesc;
      return contest;
    }

    try {
      const generated = await generateRoleDescription(
        contest.office,
        role,
        level,
        contest.district?.name,
      );
      contest.roleDescription = generated;
      if (role) {
        await saveRoleDescription(role, level ?? null, generated, "ai").catch(
          () => {
            // best-effort cache write; ignore failures
          },
        );
      }
    } catch {
      // AI generation failed
    }
  }

  return contest;
}

async function enrichContests(
  contests?: Contest[],
  ctx?: EnrichmentContext,
): Promise<Contest[] | undefined> {
  if (!contests?.length) return contests;
  return Promise.all(contests.map((c) => enrichContest(c, ctx)));
}

// ============================================================================
// API Functions
// ============================================================================

/**
 * Get a list of upcoming elections
 *
 * @returns List of elections visible to the API
 */
export async function getElections(address?: string): Promise<Election[]> {
  // Discovery is address-scoped; an unscoped list is not a voter's ballot.
  if (!address) return [];
  ballotProvider.requireAccess();
  const params = { startDate: ballotSelectionDate() };
  const endpoint = `${BALLOT_CACHE_VERSION}:elections`;
  return readBallot(
    JSON.stringify([endpoint, hashAddress(address), params.startDate]),
    async () => {
      const cached = await getCached<Election[]>(address, endpoint, params);
      if (cached) return cached;
      const elections = await ballotProvider.getElections(address);
      await setCache(address, endpoint, params, elections, CACHE_TTL.voterinfo);
      return elections;
    },
    10_000,
  );
}

/**
 * Get live, normalized results for the requested California statewide offices,
 * sourced from the Secretary of State election-night feed. Cached briefly (see
 * CACHE_TTL.electionResults) so the marquee races stay current without hammering
 * the SOS on every client request. Returns [] on total failure rather than
 * throwing — the results section is supplementary and shouldn't break the tab.
 */
export async function getElectionResults(
  offices?: StatewideOffice[],
): Promise<ElectionContestResult[]> {
  // Cache key is global (results aren't address-scoped); the office list
  // distinguishes entries so different selections don't collide.
  const params = {
    version: "2026-11-03-general-v2",
    offices: offices ?? "default",
  };
  const cached = await getCached<ElectionContestResult[]>(
    "__global__",
    "electionResults",
    params,
  );
  if (cached) return cached;

  try {
    const results = await getStatewideResults(offices);
    await setCache(
      "__global__",
      "electionResults",
      params,
      results,
      CACHE_TTL.electionResults,
    );
    return results;
  } catch (error) {
    console.warn("[civic] getElectionResults failed:", error);
    return [];
  }
}

/**
 * Get live results for the specific district races on a voter's ballot (US
 * House / State Senate / State Assembly). The district refs are supplied by the
 * caller (derived from the ballot), so results are scoped to the voter rather
 * than dumping every district in the state. Cached and fail-soft like the
 * statewide variant.
 */
export async function getDistrictElectionResults(
  refs: DistrictRef[],
): Promise<ElectionContestResult[]> {
  if (refs.length === 0) return [];

  // Sort refs so the cache key is stable regardless of caller ordering.
  const sorted = [...refs].sort((a, b) =>
    `${a.chamber}-${a.number}`.localeCompare(`${b.chamber}-${b.number}`),
  );
  const params = { version: "2026-11-03-general-v2", refs: sorted };
  const cached = await getCached<ElectionContestResult[]>(
    "__global__",
    "districtResults",
    params,
  );
  if (cached) return cached;

  try {
    const results = await getDistrictResults(refs);
    await setCache(
      "__global__",
      "districtResults",
      params,
      results,
      CACHE_TTL.electionResults,
    );
    return results;
  } catch (error) {
    console.warn("[civic] getDistrictElectionResults failed:", error);
    return [];
  }
}

/**
 * Get voter info for a specific address
 *
 * @param address - The registered address of the voter
 * @param electionId - Optional election ID (from getElections). If not provided,
 *                     returns info for the most relevant upcoming election.
 * @returns Polling locations, ballot info, and contests for the address
 */
const readBallot = createCivicReadGuard();
const ballotProvider = createDemocracyWorksClient();

export function getVoterInfo(
  address: string,
  electionId?: string,
  options: { includeEnrichment?: boolean } = {},
): Promise<VoterInfoResponse> {
  ballotProvider.requireAccess();
  // Match the persisted cache identity without retaining addresses in the map.
  const key = JSON.stringify([
    BALLOT_CACHE_VERSION,
    hashAddress(address),
    electionId === ""
      ? ballotSelectionDate()
      : (electionId ?? ballotSelectionDate()),
    options.includeEnrichment !== false,
  ]);
  return readBallot(
    key,
    () => loadVoterInfo(address, electionId, options),
    options.includeEnrichment === false ? 10_000 : 60_000,
  );
}

const loadVoterInfo = createVoterInfoLoader({
  observeBallot: async (ballot) => {
    try {
      await recordBallotResearchDemand(db, ballot);
    } catch {
      console.warn("[civic] Could not queue ballot candidate research");
    }
  },
  getCached,
  setCache: (address, endpoint, params, result) =>
    setCache(address, endpoint, params, result, CACHE_TTL.voterinfo),
  fetch: (params) =>
    ballotProvider.getVoterInfo(params.address ?? "", params.electionId),
  supplement: async (result) => {
    if (
      !/^ocd-division\/country:us\/state:ca(?:\/|$)/.test(
        result.election.ocdDivisionId,
      )
    )
      return result;
    const date = result.election.electionDay;
    const county = confirmedBallotCounty(result);
    const [guide, guidance, locations] = await Promise.all([
      getCached<unknown>(
        "__global__",
        CA_OFFICIAL_GUIDE_ENDPOINT,
        JSON.parse(officialGuideCacheParams(date)) as Record<string, unknown>,
      ).catch(() => null),
      getCached<unknown>(
        "__global__",
        CA_LOGISTICS_ENDPOINT,
        JSON.parse(caLogisticsCacheParams(date)) as Record<string, unknown>,
      ).catch(() => null),
      county === SANTA_CRUZ_JURISDICTION
        ? getCached<unknown>(
            "__global__",
            COUNTY_LOCATIONS_ENDPOINT,
            JSON.parse(countyLocationsCacheParams(date, county)) as Record<
              string,
              unknown
            >,
          ).catch(() => null)
        : Promise.resolve(null),
    ]);
    return attachIngestedBallotSources(result, guide, guidance, locations);
  },
  enrich: async (result) => {
    result.contests = await enrichContests(result.contests, {
      stateAbbrev: /\/state:([a-z]{2})(?:\/|$)/
        .exec(result.election.ocdDivisionId)?.[1]
        ?.toUpperCase(),
      county: deriveCounty(result),
      electionYear: result.election.electionDay
        ? new Date(result.election.electionDay).getFullYear()
        : new Date().getFullYear(),
    });
  },
});

// NOTE: Representatives lookup was removed when Google turned down the Civic
// Representatives API (2025-04-30). A replacement "your elected officials"
// feature is tracked as a roadmap enhancement — see issue #123.
