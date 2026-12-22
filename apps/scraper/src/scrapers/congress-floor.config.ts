import type { ScraperEnvContract } from "@acme/env";

import { congressConfig } from "./congress.config.js";

export const congressFloorConfig = {
  id: "congress-floor",
  name: "Congress floor logs",
  source:
    "House Clerk and Senate floor logs — final floor decisions, matched to Congress.gov the same day",
  environment: {
    ...congressConfig.environment,
    optional: [
      ...congressConfig.environment.optional.filter(
        (key) => key !== "CONGRESS_MAX_ITEMS",
      ),
      "CONGRESS_FLOOR_MAX_ITEMS",
    ],
  },
} as const satisfies ScraperEnvContract;
