import type { ScraperEnvContract } from "@acme/env";

export const federalCourtsConfig = {
  id: "federal-courts",
  name: "Federal court dockets",
  source:
    "PACER CM/ECF public RSS feeds — filing notices from U.S. district and appeals courts",
  environment: {
    // The timeline is written without a model. Each written case is queued
    // for translation, which the translation job runs. A model is asked only
    // whether a caption is the case in a news lead, and the feed read does
    // not depend on the answer, so no model key is required.
    required: ["POSTGRES_URL"],
    optional: [
      "FEDERAL_COURTS_MAX_ITEMS",
      "COURT_NEWS_LEADS_MAX_NEW",
      "LOCAL_LLM_BASE_URL",
      "LOCAL_LLM_MODEL",
      "LOCAL_LLM_API_KEY",
      "OPENROUTER_API_KEY",
      "OPENROUTER_MODEL",
      "DEEPSEEK_API_KEY",
    ],
  },
} as const satisfies ScraperEnvContract;
