/**
 * Which ways to sign in this server offers, decided once from its
 * environment. Better Auth's config and the app's `auth.methods` query both
 * read this, so the app never shows a button the server would refuse.
 */

export interface AuthProviders {
  /** Native Sign in with Apple: the app's ID token is checked against this bundle id. */
  apple: { appBundleIdentifier: string } | null;
  discord: { clientId: string; clientSecret: string } | null;
  /** Email and password, for local testing only. Never on in production. */
  devPasswordLogin: boolean;
}

export type SignInMethod = "apple" | "discord" | "devPassword";

export interface AuthProviderEnv {
  NODE_ENV?: string | undefined;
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
    apple: appleBundleId ? { appBundleIdentifier: appleBundleId } : null,
    discord:
      discordId && discordSecret
        ? { clientId: discordId, clientSecret: discordSecret }
        : null,
    devPasswordLogin: devPasswordRequested && !production,
  };
}

export function signInMethods(providers: AuthProviders): SignInMethod[] {
  const methods: SignInMethod[] = [];
  if (providers.apple) methods.push("apple");
  if (providers.discord) methods.push("discord");
  if (providers.devPasswordLogin) methods.push("devPassword");
  return methods;
}
