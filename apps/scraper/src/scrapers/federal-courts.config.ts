import type { ScraperEnvContract } from "@acme/env";

export const federalCourtsConfig = {
  id: "federal-courts",
  name: "Federal court dockets",
  source:
    "PACER CM/ECF public RSS feeds — filing notices from U.S. district and appeals courts",
  environment: {
    // No model keys: the timeline is written without a model. Each written
    // case is queued for translation, which the translation job runs.
    required: ["POSTGRES_URL"],
    optional: ["FEDERAL_COURTS_MAX_ITEMS"],
  },
} as const satisfies ScraperEnvContract;
