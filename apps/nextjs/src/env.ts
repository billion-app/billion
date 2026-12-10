import { createEnv } from "@t3-oss/env-nextjs";
import { vercel } from "@t3-oss/env-nextjs/presets-zod";
import { z } from "zod/v4";

import { authEnv } from "@acme/auth/env";
import { envSchemas } from "@acme/env";

export const env = createEnv({
  extends: [authEnv(), vercel()],
  shared: {
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
  },
  /**
   * Specify your server-side environment variables schema here.
   * This way you can ensure the app isn't built with invalid env vars.
   */
  server: {
    POSTGRES_URL: envSchemas.POSTGRES_URL!,
    DEMOCRACY_WORKS_API_KEY: envSchemas.DEMOCRACY_WORKS_API_KEY!.optional(),
    GOOGLE_CIVIC_API_KEY: envSchemas.GOOGLE_CIVIC_API_KEY!.optional(),
    RESEND_API_KEY: envSchemas.RESEND_API_KEY!.optional(),
    RESEND_GENERAL_UPDATES_SEGMENT_ID:
      envSchemas.RESEND_GENERAL_UPDATES_SEGMENT_ID!.optional(),
    RESEND_GENERAL_UPDATES_TOPIC_ID:
      envSchemas.RESEND_GENERAL_UPDATES_TOPIC_ID!.optional(),
    RESEND_MAILING_LIST_CONFIRMATION_FROM_EMAIL:
      envSchemas.RESEND_MAILING_LIST_CONFIRMATION_FROM_EMAIL!.optional(),
    EXPO_ACCESS_TOKEN: envSchemas.EXPO_ACCESS_TOKEN!.optional(),
    DEBATES: envSchemas.DEBATES!.optional(),
    FEEDBACK_FROM_EMAIL: envSchemas.FEEDBACK_FROM_EMAIL!.optional(),
    SIGN_IN_FROM_EMAIL: envSchemas.SIGN_IN_FROM_EMAIL!.optional(),
  },

  /**
   * Specify your client-side environment variables schema here.
   * For them to be exposed to the client, prefix them with `NEXT_PUBLIC_`.
   */
  client: {
    // NEXT_PUBLIC_CLIENTVAR: z.string(),
    NEXT_PUBLIC_POSTHOG_KEY: z.string(),
    NEXT_PUBLIC_POSTHOG_HOST: z.string().url(),
  },
  /**
   * Destructure all variables from `process.env` to make sure they aren't tree-shaken away.
   */
  experimental__runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    // NEXT_PUBLIC_CLIENTVAR: process.env.NEXT_PUBLIC_CLIENTVAR,
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  },
  skipValidation:
    !!process.env.CI || process.env.npm_lifecycle_event === "lint",
});
