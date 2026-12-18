import { defineConfig } from "eslint/config";

import { baseConfig } from "@acme/eslint-config/base";

export default defineConfig(
  {
    ignores: [
      "baseline.ts",
      "dist/**",
      "moderate-debates.ts",
      "seed-entry.ts",
      "seed.ts",
    ],
  },
  baseConfig,
);
