import type { db } from "@acme/db/client";
import { count, eq } from "@acme/db";
import { account, passkey, user } from "@acme/db/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * A passkey-only account has no email, but Better Auth requires a unique
 * one. `.invalid` can never receive mail (RFC 2606), and the app hides
 * addresses on it.
 */
export const NO_EMAIL_DOMAIN = "passkey.invalid";

export function isPlaceholderEmail(email: string) {
  return email.toLowerCase().endsWith(".invalid");
}

/**
 * Every way someone can still get into an account: passkeys, linked sign-ins
 * (Apple, the dev password) and a verified email that can receive a code.
 * Call it inside a transaction that has locked the user row.
 */
export async function countWaysIn(tx: Transaction, userId: string) {
  const [passkeys] = await tx
    .select({ n: count() })
    .from(passkey)
    .where(eq(passkey.userId, userId));
  const [accounts] = await tx
    .select({ n: count() })
    .from(account)
    .where(eq(account.userId, userId));
  const [owner] = await tx
    .select({ email: user.email, verified: user.emailVerified })
    .from(user)
    .where(eq(user.id, userId));
  const email = owner?.verified && !isPlaceholderEmail(owner.email) ? 1 : 0;
  return (passkeys?.n ?? 0) + (accounts?.n ?? 0) + email;
}
