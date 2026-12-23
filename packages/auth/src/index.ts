import type { BetterAuthOptions } from "better-auth";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { oAuthProxy } from "better-auth/plugins";

import { db } from "@acme/db/client";

import type { AuthProviders } from "./providers";
import { deleteAccount } from "./delete-account";
import { emailCodePlugins, UNUSED_EMAIL_CODE_PATHS } from "./email-code";
import { passkeyPlugins } from "./passkey";

function expoPlugin(options?: { disableOriginOverride?: boolean }) {
  return {
    id: "expo",
    init: () => {
      return {
        options: {
          trustedOrigins:
            // eslint-disable-next-line no-restricted-properties
            process.env.NODE_ENV === "development" ? ["exp://"] : [],
        },
      };
    },
    // eslint-disable-next-line @typescript-eslint/require-await
    async onRequest(request: Request) {
      if (options?.disableOriginOverride || request.headers.get("origin"))
        return;

      // Expo native clients send their origin separately, so mirror it for Better Auth's origin check.
      const expoOrigin = request.headers.get("expo-origin");
      if (!expoOrigin) return;

      try {
        request.headers.set("origin", expoOrigin);
        return { request };
      } catch {
        const newHeaders = new Headers(request.headers);
        newHeaders.set("origin", expoOrigin);
        return { request: new Request(request, { headers: newHeaders }) };
      }
    },
    hooks: {
      after: [
        {
          matcher(context: { path?: string | null }) {
            /* eslint-disable @typescript-eslint/prefer-nullish-coalescing */
            return !!(
              context.path?.startsWith("/callback") ||
              context.path?.startsWith("/oauth2/callback") ||
              context.path?.startsWith("/magic-link/verify") ||
              context.path?.startsWith("/verify-email")
            );
            /* eslint-enable @typescript-eslint/prefer-nullish-coalescing */
          },
          // eslint-disable-next-line @typescript-eslint/require-await
          handler: createAuthMiddleware(async (ctx) => {
            const headers = ctx.context.responseHeaders;
            const location = headers?.get("location");
            if (!location || location.includes("/oauth-proxy-callback")) return;

            let redirectURL: URL;
            try {
              redirectURL = new URL(location);
            } catch {
              return;
            }

            if (
              redirectURL.protocol === "http:" ||
              redirectURL.protocol === "https:" ||
              !ctx.context.isTrustedOrigin(location)
            ) {
              return;
            }

            const cookie = headers?.get("set-cookie");
            if (!cookie) return;

            redirectURL.searchParams.set("cookie", cookie);
            ctx.setHeader("location", redirectURL.toString());
          }),
        },
      ],
    },
    options,
  };
}

export function initAuth(options: {
  baseUrl: string;
  productionUrl: string;
  secret: string | undefined;
  providers: AuthProviders;
  /** Defaults to on in production only, as Better Auth's own default does. */
  rateLimit?: boolean;
  /**
   * Keeps work such as sending an email running after the response. A code
   * request then answers as fast for an unknown address as for a real one.
   */
  runInBackground?: (task: Promise<unknown>) => void;
}) {
  const { passkey, apple, emailCode, devPasswordLogin } = options.providers;
  const config = {
    database: drizzleAdapter(db, {
      provider: "pg",
      // Passkey sign-up creates the user, passkey and session together.
      transaction: true,
    }),
    baseURL: options.baseUrl,
    secret: options.secret,
    plugins: [
      oAuthProxy({
        productionURL: options.productionUrl,
      }),
      expoPlugin(),
      ...(passkey ? passkeyPlugins(passkey, db) : []),
      ...(emailCode ? emailCodePlugins(emailCode, db) : []),
    ],
    disabledPaths: [
      // `/passkey/remove` replaces it and refuses to remove the last way in.
      "/passkey/delete-passkey",
      ...UNUSED_EMAIL_CODE_PATHS,
    ],
    // Counted in Postgres: serverless instances share no memory.
    rateLimit: { enabled: options.rateLimit, storage: "database" },
    socialProviders: {
      // The app signs in natively and sends Apple's ID token, so only the
      // bundle id is needed: it is the token's audience. No web redirect flow.
      ...(apple
        ? {
            apple: {
              clientId: apple.appBundleIdentifier,
              appBundleIdentifier: apple.appBundleIdentifier,
            },
          }
        : {}),
    },
    emailAndPassword: { enabled: devPasswordLogin },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => {
          await deleteAccount(db, user.id);
        },
      },
    },
    trustedOrigins: ["billion://", "exp+billion://", "expo://"],
    ...(options.runInBackground
      ? {
          advanced: {
            backgroundTasks: { handler: options.runInBackground },
          },
        }
      : {}),
    onAPIError: {
      onError(error, ctx) {
        console.error("BETTER AUTH API ERROR", error, ctx);
      },
    },
  } satisfies BetterAuthOptions;

  return betterAuth(config);
}

export type Auth = ReturnType<typeof initAuth>;
export type Session = Auth["$Infer"]["Session"];
