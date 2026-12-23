/**
 * RevAddress districts lookup: https://revaddress.com/districts/
 *
 * Fallback geography for the elected-officials lookup. It answers the one
 * question that lookup asks of Google Civic: which congressional and state
 * legislative districts hold this address. The lawmakers themselves still come
 * from the Open States exports.
 *
 * The endpoint takes an address in parts, so a one-line address is split first.
 * An address that cannot be split is never sent.
 */
import { z } from "zod/v4";

import type { Address } from "../lib/civic";
import { STATE_NAMES } from "../lib/states";

const BASE = "https://api.revaddress.com";

const district = z.object({ district: z.string().min(1) }).nullish();
const responseSchema = z.object({
  matched_address: z.string().nullish(),
  districts: z.object({
    congressional: district,
    state_senate: district,
    state_house: district,
  }),
});

export interface AddressParts {
  streetAddress: string;
  city: string;
  state: string;
  ZIPCode?: string;
}

export interface DistrictLookup {
  stateCode: string;
  congressional?: string;
  stateUpper?: string;
  stateLower?: string;
  normalizedInput: Address;
}

export class DistrictProviderError extends Error {
  constructor(readonly reason: "provider" | "response") {
    super("District lookup is unavailable from the fallback provider.");
  }
}

const COUNTRY = /^(?:usa?|u\.s\.a?\.?|united states(?: of america)?)$/i;
const ZIP = /^(\d{5})(?:-\d{4})?$/;

function stateCodeOf(value: string): string | undefined {
  const code = value.toUpperCase();
  if (STATE_NAMES[code]) return code;
  return Object.entries(STATE_NAMES).find(
    ([, name]) => name.toLowerCase() === value.toLowerCase(),
  )?.[0];
}

/**
 * Split `"123 Oak St, Sacramento, CA 95814"` into the parts the endpoint takes.
 *
 * Reads the forms the app produces and the provider returns: state and ZIP in
 * one segment or two, a state code or a state name, an optional ZIP and an
 * optional trailing country. Anything else returns `undefined`.
 */
export function splitUsAddress(address: string): AddressParts | undefined {
  const parts = address
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length > 1 && COUNTRY.test(parts.at(-1) ?? "")) parts.pop();

  let zip: string | undefined;
  let last = parts.pop();
  if (last === undefined) return undefined;

  const whole = ZIP.exec(last);
  if (whole) {
    zip = whole[1];
    last = parts.pop();
  } else {
    const trailing = /^(.+?)\s+(\d{5})(?:-\d{4})?$/.exec(last);
    if (trailing) {
      last = trailing[1];
      zip = trailing[2];
    }
  }

  const state = last ? stateCodeOf(last) : undefined;
  const city = parts.pop();
  const streetAddress = parts.join(", ");
  if (!state || !city || !streetAddress) return undefined;
  return { streetAddress, city, state, ZIPCode: zip };
}

export function createRevAddressClient({
  apiKey = () => process.env.REVADDRESS_API_KEY,
  fetch: request = fetch,
}: {
  apiKey?: () => string | undefined;
  fetch?: typeof fetch;
} = {}) {
  /**
   * Districts for a one-line address. Resolves `undefined`, without a request,
   * when no key is configured or the address cannot be split.
   */
  async function getDistricts(
    address: string,
  ): Promise<DistrictLookup | undefined> {
    const key = apiKey()?.trim();
    if (!key) return undefined;
    const parts = splitUsAddress(address);
    if (!parts) return undefined;

    const url = new URL(`${BASE}/api/address/districts`);
    url.searchParams.set("streetAddress", parts.streetAddress);
    url.searchParams.set("city", parts.city);
    url.searchParams.set("state", parts.state);
    if (parts.ZIPCode) url.searchParams.set("ZIPCode", parts.ZIPCode);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4_000);
    let payload: z.infer<typeof responseSchema>;
    try {
      const response = await request(url, {
        headers: { "X-API-Key": key, Accept: "application/json" },
        signal: controller.signal,
      });
      if (!response.ok) throw new DistrictProviderError("provider");
      const parsed = responseSchema.safeParse(await response.json());
      if (!parsed.success) throw new DistrictProviderError("response");
      payload = parsed.data;
    } catch (error) {
      if (error instanceof DistrictProviderError) throw error;
      throw new DistrictProviderError("provider");
    } finally {
      clearTimeout(timer);
    }

    // The provider's matched address is the standardized form of the input.
    const matched = payload.matched_address
      ? splitUsAddress(payload.matched_address)
      : undefined;
    const resolved = matched ?? parts;
    const { congressional, state_senate, state_house } = payload.districts;
    return {
      stateCode: resolved.state,
      congressional: congressional?.district,
      stateUpper: state_senate?.district,
      stateLower: state_house?.district,
      normalizedInput: {
        line1: resolved.streetAddress,
        city: resolved.city,
        state: resolved.state,
        zip: resolved.ZIPCode ?? "",
      },
    };
  }

  return { getDistricts };
}
