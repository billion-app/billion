import assert from "node:assert/strict";
import { test } from "node:test";

import {
  createRevAddressClient,
  DistrictProviderError,
  splitUsAddress,
} from "./revaddress";

// Trimmed from a response the provider returned for San Francisco City Hall.
// Only the fields this client reads are kept, plus one it ignores.
const cityHall = {
  matched_address: "1 DR CARLTON P GOODLETT PL, SAN FRANCISCO, CA, 94102",
  districts: {
    congressional: { geoid: "0611", district: "11", vintage: "120" },
    state_senate: { geoid: "06011", district: "11", vintage: "2026" },
    state_house: { geoid: "06017", district: "17", vintage: "2026" },
    county: { geoid: "06075", district: "San Francisco" },
  },
};

const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );

void test("splitUsAddress reads the one-line forms the app and the provider produce", () => {
  assert.deepEqual(splitUsAddress("123 Oak St, Sacramento, CA 95814"), {
    streetAddress: "123 Oak St",
    city: "Sacramento",
    state: "CA",
    ZIPCode: "95814",
  });
  assert.deepEqual(
    splitUsAddress("123 Oak St, Apt 2, Sacramento, ca 95814-1234, USA"),
    {
      streetAddress: "123 Oak St, Apt 2",
      city: "Sacramento",
      state: "CA",
      ZIPCode: "95814",
    },
  );
  assert.deepEqual(splitUsAddress(cityHall.matched_address), {
    streetAddress: "1 DR CARLTON P GOODLETT PL",
    city: "SAN FRANCISCO",
    state: "CA",
    ZIPCode: "94102",
  });
  assert.deepEqual(
    splitUsAddress("200 E Santa Clara St, San Jose, California"),
    {
      streetAddress: "200 E Santa Clara St",
      city: "San Jose",
      state: "CA",
      ZIPCode: undefined,
    },
  );
});

void test("splitUsAddress declines an address it cannot place", () => {
  for (const address of [
    "",
    "123 Oak St",
    "Sacramento, CA",
    "123 Oak St, Sacramento",
    "123 Oak St, Sacramento, ZZ 95814",
    "95814",
  ])
    assert.equal(splitUsAddress(address), undefined, address);
});

void test("getDistricts sends the address in parts and maps the three districts", async () => {
  const requests: { url: URL; key: string | null }[] = [];
  const client = createRevAddressClient({
    apiKey: () => " synthetic ",
    fetch: (url, init) => {
      requests.push({
        url:
          url instanceof URL
            ? url
            : new URL(url instanceof Request ? url.url : url),
        key: new Headers(init?.headers).get("X-API-Key"),
      });
      return json(cityHall);
    },
  });

  assert.deepEqual(
    await client.getDistricts(
      "1 Dr Carlton B Goodlett Pl, San Francisco, CA 94102",
    ),
    {
      stateCode: "CA",
      congressional: "11",
      stateUpper: "11",
      stateLower: "17",
      normalizedInput: {
        line1: "1 DR CARLTON P GOODLETT PL",
        city: "SAN FRANCISCO",
        state: "CA",
        zip: "94102",
      },
    },
  );

  assert.equal(requests.length, 1);
  const [request] = requests;
  assert.ok(request);
  assert.equal(request.key, "synthetic");
  assert.equal(request.url.origin, "https://api.revaddress.com");
  assert.equal(request.url.pathname, "/api/address/districts");
  assert.deepEqual(Object.fromEntries(request.url.searchParams), {
    streetAddress: "1 Dr Carlton B Goodlett Pl",
    city: "San Francisco",
    state: "CA",
    ZIPCode: "94102",
  });
});

void test("getDistricts keeps an at-large seat and leaves a missing chamber out", async () => {
  const client = createRevAddressClient({
    apiKey: () => "synthetic",
    fetch: () =>
      json({
        districts: {
          congressional: { district: "AL" },
          state_senate: { district: "26" },
          state_house: null,
        },
      }),
  });

  assert.deepEqual(await client.getDistricts("1445 K St, Lincoln, NE 68508"), {
    stateCode: "NE",
    congressional: "AL",
    stateUpper: "26",
    stateLower: undefined,
    normalizedInput: {
      line1: "1445 K St",
      city: "Lincoln",
      state: "NE",
      zip: "68508",
    },
  });
});

void test("getDistricts makes no request without a key or without a placeable address", async () => {
  let count = 0;
  const fetch: typeof globalThis.fetch = () => {
    count++;
    return json(cityHall);
  };

  assert.equal(
    await createRevAddressClient({
      apiKey: () => undefined,
      fetch,
    }).getDistricts("123 Oak St, Sacramento, CA 95814"),
    undefined,
  );
  assert.equal(
    await createRevAddressClient({
      apiKey: () => "synthetic",
      fetch,
    }).getDistricts("123 Oak St"),
    undefined,
  );
  assert.equal(count, 0);
});

void test("getDistricts reports a failed or malformed answer without the provider's payload", async () => {
  const address = "123 Oak St, Sacramento, CA 95814";

  await assert.rejects(
    createRevAddressClient({
      apiKey: () => "synthetic",
      fetch: () =>
        Promise.resolve(
          new Response("sensitive upstream body", { status: 403 }),
        ),
    }).getDistricts(address),
    (e) =>
      e instanceof DistrictProviderError &&
      e.reason === "provider" &&
      !e.message.includes("sensitive"),
  );
  await assert.rejects(
    createRevAddressClient({
      apiKey: () => "synthetic",
      fetch: () => Promise.reject(new Error("socket hang up")),
    }).getDistricts(address),
    (e) => e instanceof DistrictProviderError && e.reason === "provider",
  );
  await assert.rejects(
    createRevAddressClient({
      apiKey: () => "synthetic",
      fetch: () => json({ matched_address: "x", districts: "none" }),
    }).getDistricts(address),
    (e) => e instanceof DistrictProviderError && e.reason === "response",
  );
});
