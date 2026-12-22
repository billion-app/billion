/** The ways to sign in, in the order the sheet offers them. Passkeys lead. */
export const SIGN_IN_ORDER = [
  "passkey",
  "apple",
  "email",
  "devPassword",
] as const;

export type SignInMethod = (typeof SIGN_IN_ORDER)[number];

/**
 * What the sheet shows: methods the server accepts (`auth.methods`) that this
 * device can also do, in `SIGN_IN_ORDER` whatever order the server sent.
 */
export function offeredMethods(
  server: readonly string[],
  device: { apple: boolean; passkey: boolean },
): SignInMethod[] {
  return SIGN_IN_ORDER.filter(
    (method) =>
      server.includes(method) &&
      (method !== "apple" || device.apple) &&
      (method !== "passkey" || device.passkey),
  );
}

/** A passkey-only account's placeholder address (`…@passkey.invalid`) isn't one to show. */
export function shownEmail(email: string | null | undefined) {
  return email && !email.endsWith(".invalid") ? email : null;
}

/** The email that can get someone back in: verified, and not a placeholder. */
export function recoveryEmail(
  user: { email: string; emailVerified: boolean } | null | undefined,
) {
  return user?.emailVerified ? shownEmail(user.email) : null;
}
