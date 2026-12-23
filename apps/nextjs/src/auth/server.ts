import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { after } from "next/server";

import { initAuth } from "@acme/auth";
import { resolveAuthProviders } from "@acme/auth/providers";

import { env } from "~/env";

const baseUrl =
  env.VERCEL_ENV === "production"
    ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
    : env.VERCEL_ENV === "preview"
      ? `https://${env.VERCEL_URL}`
      : "http://localhost:3000";

export const auth = initAuth({
  baseUrl,
  productionUrl: `https://${env.VERCEL_PROJECT_PRODUCTION_URL ?? "turbo.t3.gg"}`,
  secret: env.BETTER_AUTH_SECRET,
  providers: resolveAuthProviders(env),
  runInBackground: (task) => after(task),
});

export const getSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }),
);
