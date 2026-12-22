import assert from "node:assert/strict";
import test from "node:test";

import { definitionsFor, envRegistry, validateEnvironment } from "./index";

const scraperContracts = [
  {
    id: "congress",
    name: "Congress.gov",
    source: "Congress.gov API",
    environment: {
      required: ["POSTGRES_URL", "CONGRESS_API_KEY"],
      requiredAny: [["OPENROUTER_API_KEY", "DEEPSEEK_API_KEY"]],
      recommended: ["OPENROUTER_API_KEY"],
      optional: ["DEEPSEEK_API_KEY"],
    },
  },
  {
    id: "ca-sos-statements",
    name: "CA SOS statements",
    source: "California SOS",
    environment: { required: ["POSTGRES_URL"] },
  },
] as const;

void test("registry keys are unique", () => {
  const keys = envRegistry.map((definition) => definition.key);
  assert.equal(new Set(keys).size, keys.length);
});

void test("Expo surface never includes secrets", () => {
  assert.deepEqual(
    definitionsFor("expo").map(({ definition }) => definition.key),
    [
      "EXPO_PUBLIC_POSTHOG_TOKEN",
      "POSTHOG_HOST",
      "EXPO_PUBLIC_API_URL",
      "META_APP_ID",
    ],
  );
  assert.equal(
    definitionsFor("expo").every(({ definition }) => !definition.secret),
    true,
  );
});

void test("Expo requires valid PostHog configuration", () => {
  const missing = validateEnvironment({
    environment: { EXPO_PUBLIC_API_URL: "https://example.com" },
    surface: "expo",
  });
  assert.deepEqual(
    missing.issues.map((issue) => issue.key),
    ["EXPO_PUBLIC_POSTHOG_TOKEN", "POSTHOG_HOST"],
  );

  const invalid = validateEnvironment({
    environment: {
      EXPO_PUBLIC_API_URL: "https://example.com",
      EXPO_PUBLIC_POSTHOG_TOKEN: "not-a-project-token",
      POSTHOG_HOST: "not-a-url",
    },
    surface: "expo",
  });
  assert.deepEqual(
    invalid.issues.map((issue) => issue.key),
    ["EXPO_PUBLIC_POSTHOG_TOKEN", "POSTHOG_HOST"],
  );
});

void test("Next.js can start without the feature-specific Democracy Works key", () => {
  const civic = definitionsFor("nextjs").find(
    ({ definition }) => definition.key === "DEMOCRACY_WORKS_API_KEY",
  );
  assert.equal(civic?.requirement, "recommended");
  const result = validateEnvironment({ environment: {}, surface: "nextjs" });
  assert.equal(
    result.issues.some(({ key }) => key === "DEMOCRACY_WORKS_API_KEY"),
    false,
  );
});

void test("configured optional values cannot be blank", () => {
  const result = validateEnvironment({
    environment: { RESEND_MAILING_LIST_CONFIRMATION_FROM_EMAIL: "   " },
    surface: "nextjs",
  });
  const issue = result.issues.find(
    ({ key }) => key === "RESEND_MAILING_LIST_CONFIRMATION_FROM_EMAIL",
  );

  assert.equal(issue?.message, "must not be empty");
  assert.equal(
    result.statuses.find(
      ({ definition }) =>
        definition.key === "RESEND_MAILING_LIST_CONFIRMATION_FROM_EMAIL",
    )?.state,
    "invalid",
  );
});

void test("Congress validation requires only its relevant core keys", () => {
  const result = validateEnvironment({
    environment: {},
    surface: "scraper",
    scrapers: ["congress"],
    scraperContracts,
  });
  assert.deepEqual(result.issues.map((issue) => issue.key).sort(), [
    "CONGRESS_API_KEY",
    "DEEPSEEK_API_KEY|OPENROUTER_API_KEY",
    "POSTGRES_URL",
  ]);
});

void test("Congress validation accepts either AI provider key", () => {
  for (const aiEnvironment of [
    { OPENROUTER_API_KEY: "openrouter-test-key" },
    { DEEPSEEK_API_KEY: "deprecated-deepseek-test-key" },
  ]) {
    const result = validateEnvironment({
      environment: {
        POSTGRES_URL: "postgres://user:password@example.com:5432/postgres",
        CONGRESS_API_KEY: "congress-test-key",
        ...aiEnvironment,
      },
      surface: "scraper",
      scrapers: ["congress"],
      scraperContracts,
    });
    assert.equal(result.success, true);
  }
});

void test("a cache-only scraper requires just Postgres", () => {
  const result = validateEnvironment({
    environment: {},
    surface: "scraper",
    scrapers: ["ca-sos-statements"],
    scraperContracts,
  });
  assert.deepEqual(
    result.issues.map((issue) => issue.key),
    ["POSTGRES_URL"],
  );
});

void test("the court scout's daily allowance stops at the scraper's limit of 100", () => {
  const rejects = (value: string) =>
    validateEnvironment({
      environment: { COURT_WATCH_SCOUT_MAX_NEW: value },
      surface: "scraper",
    }).issues.some(({ key }) => key === "COURT_WATCH_SCOUT_MAX_NEW");
  assert.equal(rejects("100"), false);
  assert.equal(rejects("1"), false);
  assert.equal(rejects("101"), true);
  assert.equal(rejects("0"), true);
});
