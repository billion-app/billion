/**
 * Which ways to sign in this server offers, decided once from its
 * environment. Better Auth's config and the app's `auth.methods` query both
 * read this, so the app never shows a button the server would refuse.
 */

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
  discord: { clientId: string; clientSecret: string } | null;
  /** Email and password, for local testing only. Never on in production. */
  devPasswordLogin: boolean;
}

export type SignInMethod = "passkey" | "apple" | "discord" | "devPassword";

export interface AuthProviderEnv {
  NODE_ENV?: string | undefined;
  AUTH_PASSKEY_RP_ID?: string | undefined;
  AUTH_PASSKEY_ORIGINS?: string | undefined;
  AUTH_APPLE_BUNDLE_ID?: string | undefined;
  AUTH_DISCORD_ID?: string | undefined;
  AUTH_DISCORD_SECRET?: string | undefined;
  AUTH_DEV_PASSWORD_LOGIN?: string | undefined;
}

export function resolveAuthProviders(env: AuthProviderEnv): AuthProviders {
  const appleBundleId = env.AUTH_APPLE_BUNDLE_ID?.trim();
  const discordId = env.AUTH_DISCORD_ID?.trim();
  const discordSecret = env.AUTH_DISCORD_SECRET?.trim();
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
    discord:
      discordId && discordSecret
        ? { clientId: discordId, clientSecret: discordSecret }
        : null,
    devPasswordLogin: devPasswordRequested && !production,
  };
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
  if (providers.discord) methods.push("discord");
  if (providers.devPasswordLogin) methods.push("devPassword");
  return methods;
}
