import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod/v4";

import { envSchemas } from "@acme/env";

export function authEnv() {
  return createEnv({
    server: {
      AUTH_DISCORD_ID: envSchemas.AUTH_DISCORD_ID!.optional(),
      AUTH_DISCORD_SECRET: envSchemas.AUTH_DISCORD_SECRET!.optional(),
      AUTH_PASSKEY_RP_ID: envSchemas.AUTH_PASSKEY_RP_ID!.optional(),
      AUTH_PASSKEY_ORIGINS: envSchemas.AUTH_PASSKEY_ORIGINS!.optional(),
      AUTH_APPLE_BUNDLE_ID: envSchemas.AUTH_APPLE_BUNDLE_ID!.optional(),
      AUTH_DEV_PASSWORD_LOGIN: envSchemas.AUTH_DEV_PASSWORD_LOGIN!.optional(),
      BETTER_AUTH_SECRET: envSchemas.BETTER_AUTH_SECRET!,
      NODE_ENV: z.enum(["development", "production"]).optional(),
    },
    experimental__runtimeEnv: {},
    skipValidation:
      !!process.env.CI || process.env.npm_lifecycle_event === "lint",
  });
}
