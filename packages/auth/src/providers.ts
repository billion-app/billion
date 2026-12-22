/**
 * Which ways to sign in this server offers, decided once from its
 * environment. Better Auth's config and the app's `auth.methods` query both
 * read this, so the app never shows a button the server would refuse.
 */

import type { SendCode } from "./code-mail";
import { consoleCodeSender, resendCodeSender } from "./code-mail";

/**
 * WebAuthn relying party settings. A passkey is bound to `rpID` for life, so
 * it must be the registrable domain the app's Associated Domains entitlement
 * names (`webcredentials:billion-news.app`), not a host that may move.
 */
export interface PasskeyRelyingParty {
  rpID: string;
  /**
   * Every origin a ceremony may report. iOS reports `https://<rpID>` for an
   * app with the entitlement; a browser reports the page's own origin.
   */
  origins: string[];
}

export interface AuthProviders {
  /** Passkeys: sign up and sign in with nothing else. */
  passkey: PasskeyRelyingParty | null;
  /** Native Sign in with Apple: the app's ID token is checked against this bundle id. */
  apple: { appBundleIdentifier: string } | null;
  /**
   * Six-digit email codes: sign in with a verified email (account recovery)
   * and add one to an account. Off when nothing can deliver them.
   */
  emailCode: SendCode | null;
  /** Email and password, for local testing only. Never on in production. */
  devPasswordLogin: boolean;
}

export type SignInMethod = "passkey" | "apple" | "email" | "devPassword";

export interface AuthProviderEnv {
  NODE_ENV?: string | undefined;
  AUTH_PASSKEY_RP_ID?: string | undefined;
  AUTH_PASSKEY_ORIGINS?: string | undefined;
  AUTH_APPLE_BUNDLE_ID?: string | undefined;
  RESEND_API_KEY?: string | undefined;
  RESEND_MAILING_LIST_CONFIRMATION_FROM_EMAIL?: string | undefined;
  AUTH_DEV_PASSWORD_LOGIN?: string | undefined;
}

export function resolveAuthProviders(env: AuthProviderEnv): AuthProviders {
  const appleBundleId = env.AUTH_APPLE_BUNDLE_ID?.trim();
  const devPasswordRequested = env.AUTH_DEV_PASSWORD_LOGIN === "true";
  const production = env.NODE_ENV === "production";

  if (devPasswordRequested && production) {
    console.error(
      "AUTH_DEV_PASSWORD_LOGIN is ignored in production; email and password sign-in stays off.",
    );
  }

  return {
    passkey: resolvePasskey(env),
    apple: appleBundleId ? { appBundleIdentifier: appleBundleId } : null,
    emailCode: resolveEmailCode(env),
    devPasswordLogin: devPasswordRequested && !production,
  };
}

/**
 * Production sends through Resend. A local dev server prints the code to its
 * own console instead, so trying the flow never emails anyone.
 */
function resolveEmailCode(env: AuthProviderEnv): SendCode | null {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.RESEND_MAILING_LIST_CONFIRMATION_FROM_EMAIL?.trim();
  if (env.NODE_ENV === "production") {
    return apiKey && from ? resendCodeSender({ apiKey, from }) : null;
  }
  return env.NODE_ENV === "development" ? consoleCodeSender : null;
}

function resolvePasskey(env: AuthProviderEnv): PasskeyRelyingParty | null {
  const rpID = env.AUTH_PASSKEY_RP_ID?.trim().toLowerCase();
  if (!rpID) return null;
  const listed = (env.AUTH_PASSKEY_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const origins =
    listed.length > 0 ? listed : [`https://${rpID}`, `https://www.${rpID}`];
  const invalid = origins.filter((origin) => !mayUseRpID(origin, rpID));
  if (invalid.length > 0) {
    console.error(
      `AUTH_PASSKEY_ORIGINS lists origins that cannot use rpID ${rpID}: ${invalid.join(", ")}. Passkeys stay off.`,
    );
    return null;
  }
  return { rpID, origins };
}

/**
 * WebAuthn lets a secure origin use an rpID equal to its host or a parent
 * domain of it; `http://localhost` counts as secure.
 */
function mayUseRpID(origin: string, rpID: string) {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.origin !== origin) return false;
  const secure =
    url.protocol === "https:" ||
    (url.protocol === "http:" && url.hostname === "localhost");
  return secure && (url.hostname === rpID || url.hostname.endsWith(`.${rpID}`));
}

/** In the order the sign-in sheet shows them: passkeys first. */
export function signInMethods(providers: AuthProviders): SignInMethod[] {
  const methods: SignInMethod[] = [];
  if (providers.passkey) methods.push("passkey");
  if (providers.apple) methods.push("apple");
  if (providers.emailCode) methods.push("email");
  if (providers.devPasswordLogin) methods.push("devPassword");
  return methods;
}
