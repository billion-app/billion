import type { ScraperEnvContract } from "@acme/env";

export const scotusConfig = {
  id: "scotus",
  name: "SCOTUS",
  source:
    "SupremeCourt.gov — published opinions, opinions relating to orders, and granted cases awaiting a ruling",
  environment: {
    required: ["POSTGRES_URL"],
    requiredAny: [
      [
        "OPENROUTER_API_KEY",
        "LOCAL_LLM_BASE_URL",
        "DEEPSEEK_API_KEY",
        "SCRAPER_FALLBACK_BASE_URL",
      ],
    ],
    recommended: ["OPENROUTER_API_KEY", "LOCAL_LLM_BASE_URL"],
    optional: [
      "OPENROUTER_MODEL",
      "LOCAL_LLM_MODEL",
      "LOCAL_LLM_API_KEY",
      "DEEPSEEK_API_KEY",
      "BFL_API_KEY",
      "BFL_MODEL",
      "LOCAL_FLUX_BASE_URL",
      "LOCAL_FLUX_MODEL",
      "SCOTUS_MAX_ITEMS",
    ],
  },
} as const satisfies ScraperEnvContract;
