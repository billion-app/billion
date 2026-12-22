import type { ScraperEnvContract } from "@acme/env";

export const federalCourtsConfig = {
  id: "federal-courts",
  name: "Federal court dockets",
  source:
    "PACER CM/ECF public RSS feeds — filing notices from U.S. district and appeals courts",
  environment: {
    // No model keys: nothing is generated from a filing notice.
    required: ["POSTGRES_URL"],
    optional: ["FEDERAL_COURTS_MAX_ITEMS"],
  },
} as const satisfies ScraperEnvContract;
