/**
 * Address-scoped elected officials.
 *
 * Google Civic's retired Representatives API used to combine district lookup
 * and office-holder data. Its supported `divisionsByAddress` endpoint still
 * resolves an address to OCD division IDs, so we pair those IDs with Open
 * States' keyless, nightly legislator CSV exports for current federal and state
 * lawmakers.
 *
 * District lookup has one fallback. When the Google Civic call fails and
 * `REVADDRESS_API_KEY` is set, the same address is resolved through RevAddress
 * and joined against the same exports. Without that key nothing changes.
 */

import type { Address, DivisionByAddressResponse } from "./civic";
import { createRevAddressClient } from "../clients/revaddress";
import { getDivisionsByAddress } from "./civic";
import { STATE_NAMES } from "./states";

const PEOPLE_BASE = "https://data.openstates.org/people/current";
const PEOPLE_SOURCE = "https://open.pluralpolicy.com/data/legislator-csv/";
const PEOPLE_CACHE_MS = 6 * 60 * 60 * 1000;

export type OfficialLevel = "country" | "administrativeArea1";
export type OfficialChamber = "upper" | "lower";

export interface ElectedOfficial {
  id: string;
  name: string;
  party?: string;
  office: string;
  level: OfficialLevel;
  chamber: OfficialChamber;
  district?: string;
  image?: string;
  email?: string;
  phone?: string;
  address?: string;
  url?: string;
}

export interface ElectedOfficialsResponse {
  normalizedInput: Address;
  officials: ElectedOfficial[];
  source: {
    name: string;
    url: string;
    updated: string;
  };
}

interface PeopleRow {
  id: string;
  name: string;
  current_party: string;
  current_district: string;
  current_chamber: string;
  image: string;
  email: string;
  links: string;
  capitol_address: string;
  capitol_voice: string;
  district_address: string;
  district_voice: string;
}

interface Districts {
  stateCode: string;
  stateName: string;
  congressional?: string;
  stateUpper?: string;
  stateLower?: string;
}

interface CachedPeople {
  expiresAt: number;
  rows: PeopleRow[];
}

const peopleCache = new Map<string, CachedPeople>();

/** RFC 4180-compatible CSV parser, including commas/newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === undefined) continue;
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field || row.length) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows;
}

function parsePeopleCsv(text: string): PeopleRow[] {
  const [headers, ...records] = parseCsv(text);
  if (!headers) return [];
  return records
    .filter((record) => record.some(Boolean))
    .map((record) =>
      Object.fromEntries(headers.map((header, i) => [header, record[i] ?? ""])),
    ) as unknown as PeopleRow[];
}

async function getPeople(code: string): Promise<PeopleRow[]> {
  const cacheKey = code.toLowerCase();
  const cached = peopleCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.rows;

  const response = await fetch(`${PEOPLE_BASE}/${cacheKey}.csv`, {
    headers: {
      Accept: "text/csv",
      "User-Agent": "BillionCivicBot/1.0 (+https://billion-news.app)",
    },
  });
  if (!response.ok) {
    throw new Error(
      `Open States people export error for ${cacheKey} (${response.status})`,
    );
  }
  const rows = parsePeopleCsv(await response.text());
  peopleCache.set(cacheKey, {
    rows,
    expiresAt: Date.now() + PEOPLE_CACHE_MS,
  });
  return rows;
}

function segment(ocdId: string, name: string): string | undefined {
  return new RegExp(`(?:^|/)${name}:([^/]+)`).exec(ocdId)?.[1];
}

/** Extract the legislative districts needed to join against people exports. */
export function extractDistricts(
  response: DivisionByAddressResponse,
): Districts {
  const entries = Object.entries(response.divisions);
  const ids = entries.flatMap(([id, division]) => [
    id,
    ...(division.alsoKnownAs ?? []),
  ]);
  const stateId = ids.find((id) => segment(id, "state"));
  const stateCode = stateId ? segment(stateId, "state") : undefined;
  if (!stateCode) {
    throw new Error("Google Civic did not return a state for this address");
  }

  const canonicalStateId = `ocd-division/country:us/state:${stateCode}`;
  const stateDivision = entries.find(
    ([id, division]) =>
      id === canonicalStateId ||
      division.alsoKnownAs?.includes(canonicalStateId),
  )?.[1];
  const congressional = ids
    .map((id) => segment(id, "cd"))
    .find((value) => value !== undefined);
  return {
    stateCode: stateCode.toUpperCase(),
    stateName: stateDivision?.name ?? response.normalizedInput.state,
    congressional: congressional === "0" ? "AL" : congressional,
    stateUpper: ids
      .map((id) => segment(id, "sldu"))
      .find((value) => value !== undefined),
    stateLower: ids
      .map((id) => segment(id, "sldl"))
      .find((value) => value !== undefined),
  };
}

function first(value: string): string | undefined {
  return value
    .split(";")
    .map((item) => item.trim())
    .find(Boolean);
}

function normalizeOfficial(
  row: PeopleRow,
  office: string,
  level: OfficialLevel,
  district?: string,
): ElectedOfficial {
  const email = row.email.includes("@") ? row.email : undefined;
  return {
    id: row.id,
    name: row.name,
    party: row.current_party || undefined,
    office,
    level,
    chamber: row.current_chamber as OfficialChamber,
    district,
    image: row.image || undefined,
    email,
    phone: row.capitol_voice || row.district_voice || undefined,
    address: row.capitol_address || row.district_address || undefined,
    url: first(row.links),
  };
}

function personNameKey(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(?:rep(?:resentative)?|sen(?:ator)?)\b\.?/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Open States encodes a row's seat two different ways: `"FL-4"` for the House,
 * but the full state name (`"Florida"`) for the Senate. Normalize both to a
 * two-letter code so a sponsor label's state can be compared against them.
 */
function rowStateCode(row: PeopleRow): string | undefined {
  const district = row.current_district.trim();
  if (!district) return undefined;
  if (district.includes("-")) return district.split("-")[0]?.toUpperCase();
  const entry = Object.entries(STATE_NAMES).find(
    ([, stateName]) => stateName.toLowerCase() === district.toLowerCase(),
  );
  return entry?.[0];
}

/**
 * Match a current federal lawmaker without requiring the user's address.
 *
 * `state` is required to disambiguate: names are not unique across Congress
 * over time, so a bill sponsored by a *former* member can otherwise resolve to
 * a sitting member who happens to share their name and chamber — rendering the
 * wrong person's headshot with no error. Mike Rogers (R-MI, through 2015) and
 * Mike Rogers (R-AL-3, sitting) are a real instance. When the caller has no
 * state we fall back to name+chamber, which is the historical behavior.
 */
export function selectFederalOfficialByName(
  rows: PeopleRow[],
  name: string,
  chamber?: string | null,
  state?: string | null,
): ElectedOfficial | undefined {
  const expectedChamber =
    chamber?.toLowerCase() === "senate" ? "upper" : "lower";
  const expectedState = state?.trim().toUpperCase();
  const nameKey = personNameKey(name);
  const edgeNameKey = (value: string) => {
    const parts = personNameKey(value).split(" ").filter(Boolean);
    return [parts[0], parts.at(-1)].filter(Boolean).join(" ");
  };
  const row = rows.find(
    (person) =>
      person.current_chamber === expectedChamber &&
      (!expectedState || rowStateCode(person) === expectedState) &&
      (personNameKey(person.name) === nameKey ||
        edgeNameKey(person.name) === edgeNameKey(name)),
  );
  if (!row) return undefined;

  const district =
    expectedChamber === "lower"
      ? row.current_district.split("-").at(-1)
      : undefined;
  return normalizeOfficial(
    row,
    expectedChamber === "upper" ? "U.S. Senator" : "U.S. Representative",
    "country",
    district,
  );
}

/** Load and find a current federal lawmaker without the user's address. */
export async function getFederalOfficialByName(
  name: string,
  chamber?: string | null,
  state?: string | null,
): Promise<ElectedOfficial | undefined> {
  return selectFederalOfficialByName(
    await getPeople("us"),
    name,
    chamber,
    state,
  );
}

export function selectOfficials(
  federalRows: PeopleRow[],
  stateRows: PeopleRow[],
  districts: Districts,
): ElectedOfficial[] {
  const officials: ElectedOfficial[] = [];

  for (const row of federalRows) {
    if (
      row.current_chamber === "upper" &&
      row.current_district.toLowerCase() === districts.stateName.toLowerCase()
    ) {
      officials.push(normalizeOfficial(row, "U.S. Senator", "country"));
    }
  }

  if (districts.congressional) {
    const district = `${districts.stateCode}-${districts.congressional}`;
    const row = federalRows.find(
      (person) =>
        person.current_chamber === "lower" &&
        person.current_district.toUpperCase() === district,
    );
    if (row) {
      officials.push(
        normalizeOfficial(
          row,
          `U.S. Representative · District ${districts.congressional}`,
          "country",
          districts.congressional,
        ),
      );
    }
  }

  const stateRefs: {
    chamber: OfficialChamber;
    district?: string;
    office: string;
  }[] = [
    {
      chamber: "upper",
      district: districts.stateUpper,
      office: "State Senate",
    },
    {
      chamber: "lower",
      district: districts.stateLower,
      office: districts.stateCode === "CA" ? "State Assembly" : "State House",
    },
  ];

  for (const ref of stateRefs) {
    if (!ref.district) continue;
    const row = stateRows.find(
      (person) =>
        person.current_chamber === ref.chamber &&
        person.current_district === ref.district,
    );
    if (row) {
      officials.push(
        normalizeOfficial(
          row,
          `${ref.office} · District ${ref.district}`,
          "administrativeArea1",
          ref.district,
        ),
      );
    }
  }

  return officials;
}

interface ResolvedDistricts {
  districts: Districts;
  normalizedInput: Address;
}

type DistrictProvider = (
  address: string,
) => Promise<ResolvedDistricts | undefined>;

const districtFallback = createRevAddressClient();

async function districtsFromGoogleCivic(
  address: string,
): Promise<ResolvedDistricts> {
  const divisions = await getDivisionsByAddress(address);
  return {
    districts: extractDistricts(divisions),
    normalizedInput: divisions.normalizedInput,
  };
}

async function districtsFromRevAddress(
  address: string,
): Promise<ResolvedDistricts | undefined> {
  const found = await districtFallback.getDistricts(address);
  const stateName = found ? STATE_NAMES[found.stateCode] : undefined;
  if (!found || !stateName) return undefined;
  return {
    districts: {
      stateCode: found.stateCode,
      stateName,
      congressional: found.congressional,
      stateUpper: found.stateUpper,
      stateLower: found.stateLower,
    },
    normalizedInput: found.normalizedInput,
  };
}

/**
 * Resolve an address to its districts, asking the fallback only after the
 * primary provider has failed. A fallback that is not configured, cannot read
 * the address or fails itself leaves the primary provider's error standing, so
 * the caller sees the same failure it saw before a fallback existed.
 */
export async function resolveDistricts(
  address: string,
  providers: { primary: DistrictProvider; fallback: DistrictProvider } = {
    primary: districtsFromGoogleCivic,
    fallback: districtsFromRevAddress,
  },
): Promise<ResolvedDistricts> {
  let primaryError: unknown;
  try {
    const resolved = await providers.primary(address);
    if (resolved) return resolved;
  } catch (error) {
    primaryError = error;
  }

  const resolved = await providers.fallback(address).catch(() => undefined);
  if (resolved) return resolved;
  if (primaryError instanceof Error) throw primaryError;
  throw new Error("No districts found for this address", {
    cause: primaryError,
  });
}

export async function getElectedOfficials(
  address: string,
): Promise<ElectedOfficialsResponse> {
  const { districts: districtRefs, normalizedInput } =
    await resolveDistricts(address);
  const [federal, state] = await Promise.allSettled([
    getPeople("us"),
    getPeople(districtRefs.stateCode),
  ]);

  const officials = selectOfficials(
    federal.status === "fulfilled" ? federal.value : [],
    state.status === "fulfilled" ? state.value : [],
    districtRefs,
  );

  if (officials.length === 0) {
    throw new Error("No current elected officials found for this address");
  }

  return {
    normalizedInput,
    officials,
    source: {
      name: "Open States legislator data",
      url: PEOPLE_SOURCE,
      updated: "nightly",
    },
  };
}
