/**
 * Email codes as a way back in. Better Auth's emailOTP plugin does the work:
 *
 * - Recovery: `POST /email-otp/send-verification-otp` (`type: "sign-in"`),
 *   then `POST /sign-in/email-otp`. Sign-up is off, so a code only opens an
 *   account that already has this verified email.
 * - Adding an email: `POST /email-otp/request-email-change`, then
 *   `POST /email-otp/change-email`, both signed in. The second marks the
 *   address verified, which makes it a way in (`countWaysIn`).
 *
 * Neither path says whether an email has an account. A send always answers
 * `{ success: true }` (the plugin sends nothing for an unknown or taken
 * address), and every rejected sign-in code answers 400 `INVALID_OTP`.
 */
import { createHash, randomUUID } from "node:crypto";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { emailOTP } from "better-auth/plugins";

import type { db } from "@acme/db/client";
import { sql } from "@acme/db";

import type { SendCode } from "./code-mail";
import { refuseStaleSession } from "./fresh-session";
import { isPlaceholderEmail } from "./ways-in";

type Database = typeof db;

export const CODE_LIFETIME_SECONDS = 600;
export const CODE_ATTEMPTS = 3;
/** Codes sent to one address, whoever asks and from wherever. */
export const CODES_PER_EMAIL = { max: 5, windowSeconds: 3600 } as const;
/** Per client IP and path, counted by Better Auth's own limiter. */
const CODES_PER_IP = { max: 10, window: 600 } as const;

export const TOO_MANY_CODES = "TOO_MANY_CODES";

const SEND_PATHS = new Set([
  "/email-otp/send-verification-otp",
  "/email-otp/request-email-change",
]);

/** Plugin routes this app has no use for. */
export const UNUSED_EMAIL_CODE_PATHS = [
  "/email-otp/verify-email",
  "/email-otp/check-verification-otp",
  "/email-otp/request-password-reset",
  "/email-otp/reset-password",
  "/forget-password/email-otp",
];

export function emailCodePlugins(send: SendCode, database: Database) {
  return [
    emailOTP({
      otpLength: 6,
      expiresIn: CODE_LIFETIME_SECONDS,
      allowedAttempts: CODE_ATTEMPTS,
      storeOTP: "hashed",
      disableSignUp: true,
      changeEmail: { enabled: true },
      rateLimit: CODES_PER_IP,
      sendVerificationOTP: async ({ email, otp, type }, ctx) => {
        if (isPlaceholderEmail(email)) return;
        await send({
          to: email,
          code: otp,
          purpose: type === "change-email" ? "add-email" : "sign-in",
          language: ctx?.headers?.get("accept-language") ?? null,
        });
      },
    }),
    emailCodeRules(database),
  ];
}

function emailCodeRules(database: Database) {
  return {
    id: "billion-email-code",
    hooks: {
      before: [
        {
          matcher: (context) =>
            context.path === "/email-otp/request-email-change",
          handler: createAuthMiddleware((ctx) =>
            refuseStaleSession(ctx, "Sign in again to add an email."),
          ),
        },
        {
          matcher: (context) =>
            context.path === "/email-otp/send-verification-otp",
          // eslint-disable-next-line @typescript-eslint/require-await
          handler: createAuthMiddleware(async (ctx) => {
            const body = ctx.body as { type?: unknown } | undefined;
            if (body?.type === "sign-in") return;
            throw new APIError("BAD_REQUEST", {
              code: "UNSUPPORTED_CODE_TYPE",
              message: "Codes here are only for signing in.",
            });
          }),
        },
        {
          // The plugin answers an expired code, or one tried too often, with
          // its own error, and those exist only for a real account. Refuse
          // them here first with the same answer as any wrong code.
          matcher: (context) => context.path === "/sign-in/email-otp",
          handler: createAuthMiddleware(async (ctx) => {
            const body = ctx.body as { email?: unknown } | undefined;
            if (typeof body?.email !== "string") return;
            const identifier = `sign-in-otp-${body.email.toLowerCase()}`;
            const stored =
              await ctx.context.internalAdapter.findVerificationValue(
                identifier,
              );
            if (!stored) return;
            const attempts = Number(stored.value.split(":").at(-1));
            if (stored.expiresAt > new Date() && attempts < CODE_ATTEMPTS) {
              return;
            }
            await ctx.context.internalAdapter.deleteVerificationByIdentifier(
              identifier,
            );
            throw new APIError("BAD_REQUEST", {
              code: "INVALID_OTP",
              message: "Invalid OTP",
            });
          }),
        },
        {
          matcher: (context) => SEND_PATHS.has(context.path ?? ""),
          handler: createAuthMiddleware(async (ctx) => {
            const body = ctx.body as
              | { email?: unknown; newEmail?: unknown }
              | undefined;
            const email = body?.email ?? body?.newEmail;
            if (typeof email !== "string") return;
            if (await takeCodeSend(database, email)) return;
            throw new APIError("TOO_MANY_REQUESTS", {
              code: TOO_MANY_CODES,
              message: "Too many codes for this email. Try again later.",
            });
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin;
}

/** The `rate_limit` key that counts codes sent to one address. Hashed, so the table holds no addresses. */
export function emailCodeLimitKey(email: string) {
  const digest = createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex");
  return `email-code:${digest}`;
}

/**
 * Counts one code send to this address in a fixed window and says whether
 * it is allowed. One upsert, so parallel requests can't both slip under.
 * For these keys `last_request` holds when the window started.
 */
export async function takeCodeSend(database: Database, email: string) {
  const key = emailCodeLimitKey(email);
  const now = Date.now();
  const windowStart = now - CODES_PER_EMAIL.windowSeconds * 1000;
  const result = await database.execute<{ count: number }>(sql`
    insert into rate_limit (id, key, count, last_request)
    values (${randomUUID()}, ${key}, 1, ${now})
    on conflict (key) do update set
      count = case when rate_limit.last_request <= ${windowStart}
        then 1 else rate_limit.count + 1 end,
      last_request = case when rate_limit.last_request <= ${windowStart}
        then ${now} else rate_limit.last_request end
    returning count
  `);
  return (result.rows[0]?.count ?? 0) <= CODES_PER_EMAIL.max;
}
