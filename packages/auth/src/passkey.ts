/**
 * Passkeys as a full way in: make an account with only a passkey, sign in
 * with one, and add or remove them from Settings.
 *
 * Sign-up rides on the plugin's passkey-first registration, so there is no
 * second ceremony to keep in step with it:
 *
 * 1. `GET /passkey/generate-register-options?context=<name>` with no session.
 *    `resolveUser` checks the name and returns a placeholder id. Nothing is
 *    written but the challenge, which expires in five minutes and is bound to
 *    this browser or app by a signed cookie.
 * 2. `POST /passkey/verify-registration` with `createSession: true`. Only once
 *    the attestation verifies against our rpID and origins does
 *    `afterVerification` create the user. The plugin then stores the passkey
 *    and the session in the same transaction, so an abandoned or failed
 *    sign-up leaves no user behind.
 *
 * A placeholder id never names a real user, so a sign-up can only make a new
 * account. A signed-in person adding a passkey gets their own id instead, and
 * the plugin binds that challenge to their session token.
 */
import type { BetterAuthPlugin } from "better-auth";
import { passkey } from "@better-auth/passkey";
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
  getSessionFromCtx,
  sessionMiddleware,
} from "better-auth/api";
import { generateRandomString } from "better-auth/crypto";
import { z } from "zod/v4";

import type { db } from "@acme/db/client";
import { and, count, eq, sql } from "@acme/db";
import { account, passkey as passkeyTable } from "@acme/db/schema";
import { signUpName } from "@acme/validators";

import type { PasskeyRelyingParty } from "./providers";

type Database = typeof db;

const SIGN_UP_ID_PREFIX = "signup_";

/**
 * A passkey-only account has no email, but Better Auth requires a unique
 * one. `.invalid` can never receive mail (RFC 2606), and the app hides
 * addresses on it.
 */
const NO_EMAIL_DOMAIN = "passkey.invalid";

export const LAST_SIGN_IN_METHOD = "LAST_SIGN_IN_METHOD";

export function passkeyPlugins(rp: PasskeyRelyingParty, database: Database) {
  return [
    passkey({
      rpID: rp.rpID,
      rpName: "Billion",
      origin: rp.origins,
      // A passkey is the whole sign-in, so it must be discoverable (no
      // username to type) and must check that its owner is present.
      authenticatorSelection: {
        residentKey: "required",
        userVerification: "required",
      },
      registration: {
        requireSession: false,
        resolveUser: ({ context }) => {
          const name = signUpName.safeParse(context);
          if (!name.success) {
            throw new APIError("BAD_REQUEST", {
              code: "INVALID_NAME",
              message: "Give the name people will see in debates.",
            });
          }
          return {
            id: `${SIGN_UP_ID_PREFIX}${generateRandomString(24, "a-z", "0-9")}`,
            name: name.data,
            displayName: name.data,
          };
        },
        afterVerification: async ({ ctx, user }) => {
          if (!user.id.startsWith(SIGN_UP_ID_PREFIX)) return;
          const created = await ctx.context.internalAdapter.createUser(
            {
              name: user.name,
              email: `${user.id.slice(SIGN_UP_ID_PREFIX.length)}@${NO_EMAIL_DOMAIN}`,
              emailVerified: false,
            },
            { method: "passkey" },
          );
          return { userId: created.id };
        },
      },
    }),
    passkeyRules(database),
  ];
}

function passkeyRules(database: Database) {
  return {
    id: "billion-passkey",
    hooks: {
      before: [
        {
          matcher: (context) =>
            context.path === "/passkey/generate-register-options",
          // Signing up needs no session. Adding a passkey to an account
          // does, and a fresh one, as deleting the account does, so a
          // stolen old session can't plant a lasting way in.
          handler: createAuthMiddleware(async (ctx) => {
            const session = await getSessionFromCtx(ctx);
            if (!session) return;
            const freshAge = ctx.context.sessionConfig.freshAge * 1000;
            const age =
              Date.now() - new Date(session.session.createdAt).getTime();
            if (freshAge !== 0 && age >= freshAge) {
              throw new APIError("FORBIDDEN", {
                code: "SESSION_EXPIRED",
                message: "Sign in again to add a passkey.",
              });
            }
          }),
        },
        {
          matcher: (context) => context.path === "/passkey/verify-registration",
          // Without a session this can only be a sign-up. The plugin wraps
          // the new user, passkey and session in one transaction only when
          // it creates the session, so a sign-up must ask for one.
          handler: createAuthMiddleware(async (ctx) => {
            const body = ctx.body as { createSession?: unknown } | undefined;
            if (body?.createSession === true) return;
            if (await getSessionFromCtx(ctx)) return;
            throw new APIError("BAD_REQUEST", {
              code: "SIGN_UP_NEEDS_SESSION",
              message: "Signing up with a passkey must create a session.",
            });
          }),
        },
      ],
    },
    endpoints: {
      removePasskey: createAuthEndpoint(
        "/passkey/remove",
        {
          method: "POST",
          body: z.object({ id: z.string().min(1) }),
          use: [sessionMiddleware],
        },
        async (ctx) => {
          const outcome = await removePasskey(
            database,
            ctx.context.session.user.id,
            ctx.body.id,
          );
          if (outcome === "notFound") {
            throw new APIError("NOT_FOUND", {
              code: "PASSKEY_NOT_FOUND",
              message: "That passkey isn't on your account.",
            });
          }
          if (outcome === "last") {
            throw new APIError("BAD_REQUEST", {
              code: LAST_SIGN_IN_METHOD,
              message: "This is the only way into your account.",
            });
          }
          return ctx.json({ status: true });
        },
      ),
    },
    // Per client IP. Sign-up is the costly one: each success is a new account.
    rateLimit: [
      {
        pathMatcher: (path) => path === "/passkey/generate-register-options",
        window: 600,
        max: 30,
      },
      {
        pathMatcher: (path) => path === "/passkey/verify-registration",
        window: 3600,
        max: 20,
      },
      {
        pathMatcher: (path) =>
          path === "/passkey/generate-authenticate-options",
        window: 60,
        max: 30,
      },
      {
        pathMatcher: (path) => path === "/passkey/verify-authentication",
        window: 60,
        max: 20,
      },
    ],
  } satisfies BetterAuthPlugin;
}

/**
 * Deletes one of the person's passkeys unless it is their last way in. The
 * user row is locked so two removals at once can't each see the other's
 * passkey and leave none.
 */
export async function removePasskey(
  database: Database,
  userId: string,
  passkeyId: string,
): Promise<"removed" | "notFound" | "last"> {
  return database.transaction(async (tx) => {
    await tx.execute(sql`select 1 from "user" where id = ${userId} for update`);
    const [owned] = await tx
      .select({ id: passkeyTable.id })
      .from(passkeyTable)
      .where(
        and(eq(passkeyTable.id, passkeyId), eq(passkeyTable.userId, userId)),
      );
    if (!owned) return "notFound";
    const [passkeys] = await tx
      .select({ n: count() })
      .from(passkeyTable)
      .where(eq(passkeyTable.userId, userId));
    const [accounts] = await tx
      .select({ n: count() })
      .from(account)
      .where(eq(account.userId, userId));
    if ((passkeys?.n ?? 0) + (accounts?.n ?? 0) <= 1) return "last";
    await tx.delete(passkeyTable).where(eq(passkeyTable.id, passkeyId));
    return "removed";
  });
}
