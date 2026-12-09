import { fileURLToPath } from "node:url";
import { withPostHogConfig } from "@posthog/nextjs-config";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);

/** @type {any} */
const nextEnv = await jiti.import("@next/env");
const loadEnvConfig = nextEnv.loadEnvConfig ?? nextEnv.default?.loadEnvConfig;

// Next only auto-loads env files from the app directory. Load the monorepo root
// so every workspace can continue sharing the repository-level .env file.
// fileURLToPath matters: URL.pathname yields "/C:/..." on Windows, which fs
// cannot open, so the root .env would silently fail to load there.
if (typeof loadEnvConfig === "function") {
  loadEnvConfig(
    fileURLToPath(new URL("../..", import.meta.url)),
    process.env.NODE_ENV === "development",
    undefined,
    true,
  );
}

// Import env files to validate at build time. Use jiti so we can load .ts files in here.
await jiti.import("./src/env");

/** @type {import("next").NextConfig} */
const config = {
  /** Enables hot reloading for local packages without a build step */
  transpilePackages: [
    "@acme/api",
    "@acme/auth",
    "@acme/db",
    "@acme/ui",
    "@acme/validators",
  ],

  /** We already do linting and typechecking as separate tasks in CI */
  typescript: { ignoreBuildErrors: true },

  /**
   * Passkeys belong to billion-news.app, and iOS reads that host's
   * apple-app-site-association without following redirects. Every other
   * apex path still goes to www. This takes effect once the apex domain
   * serves this project instead of redirecting at Vercel's edge.
   */
  redirects: async () => [
    {
      source: "/:path((?!\\.well-known/).*)",
      has: [{ type: "host", value: "billion-news.app" }],
      destination: "https://www.billion-news.app/:path",
      permanent: false,
    },
  ],
};

const canUploadPostHogSourceMaps =
  Boolean(process.env.POSTHOG_API_KEY) &&
  Boolean(process.env.POSTHOG_PROJECT_ID);

export default canUploadPostHogSourceMaps
  ? withPostHogConfig(config, {
      personalApiKey: process.env.POSTHOG_API_KEY ?? "",
      projectId: process.env.POSTHOG_PROJECT_ID,
      host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
      sourcemaps: {
        enabled: true,
        releaseName: "billion-nextjs",
        releaseVersion:
          process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GIT_COMMIT_SHA,
        deleteAfterUpload: true,
      },
    })
  : config;
