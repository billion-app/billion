import type { ScraperEnvContract } from "@acme/env";

export const federalCourtsConfig = {
  id: "federal-courts",
  name: "Federal court dockets",
  source:
    "PACER CM/ECF public RSS feeds — filing notices from U.S. district and appeals courts",
  environment: {
    // The timeline is written without a model. Each written case is queued
    // for translation, which the translation job runs. Only news lead
    // matching uses a model, the local one alone, and it is skipped without
    // one, so the feed read needs no model.
    required: ["POSTGRES_URL"],
    optional: [
      "FEDERAL_COURTS_MAX_ITEMS",
      "COURT_NEWS_LEADS_MAX_NEW",
      "LOCAL_LLM_BASE_URL",
      "LOCAL_LLM_MODEL",
      "LOCAL_LLM_API_KEY",
    ],
  },
} as const satisfies ScraperEnvContract;
