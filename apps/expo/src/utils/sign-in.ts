import * as AppleAuthentication from "expo-apple-authentication";

import type { PasskeyFailure, PasskeyOutcome } from "./passkey-outcome";
import { authClient } from "./auth";
import { signInWithPasskey, signUpWithPasskey } from "./passkey";

export type SignInOutcome =
  | { kind: "signedIn" }
  | { kind: "cancelled" }
  | { kind: "failed"; reason: "wrongPassword" | PasskeyFailure };

const signedIn: SignInOutcome = { kind: "signedIn" };
const cancelled: SignInOutcome = { kind: "cancelled" };
const failed: SignInOutcome = { kind: "failed", reason: "unknown" };

function isCancel(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ERR_REQUEST_CANCELED"
  );
}

function signedInWhenDone(outcome: PasskeyOutcome): SignInOutcome {
  return outcome.kind === "done" ? signedIn : outcome;
}

export async function continueWithPasskey(
  options: { quiet?: boolean } = {},
): Promise<SignInOutcome> {
  return signedInWhenDone(await signInWithPasskey(options));
}

export async function createAccountWithPasskey(
  name: string,
): Promise<SignInOutcome> {
  return signedInWhenDone(await signUpWithPasskey(name));
}

export async function signInWithApple(): Promise<SignInOutcome> {
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
  } catch (error) {
    return isCancel(error) ? cancelled : failed;
  }
  if (!credential.identityToken) return failed;

  // Apple shares the name only on the first sign-in and never inside the token.
  const firstName = credential.fullName?.givenName ?? undefined;
  const lastName = credential.fullName?.familyName ?? undefined;
  const { error } = await authClient.signIn.social({
    provider: "apple",
    idToken: {
      token: credential.identityToken,
      user: {
        ...(firstName || lastName ? { name: { firstName, lastName } } : {}),
        ...(credential.email ? { email: credential.email } : {}),
      },
    },
  });
  return error ? failed : signedIn;
}

export async function signInWithDiscord(): Promise<SignInOutcome> {
  const { error } = await authClient.signIn.social({
    provider: "discord",
    callbackURL: "/",
  });
  if (error) return failed;
  // Closing the browser is not an error to the client, so ask whether a session exists.
  const session = await authClient.getSession();
  return session.data ? signedIn : cancelled;
}

/** Signs in, or makes the test account when this email is new. Dev servers only. */
export async function signInWithDevPassword(
  email: string,
  password: string,
): Promise<SignInOutcome> {
  const attempt = await authClient.signIn.email({ email, password });
  if (!attempt.error) return signedIn;
  if (attempt.error.code !== "INVALID_EMAIL_OR_PASSWORD") return failed;

  const created = await authClient.signUp.email({
    email,
    password,
    name: nameFromEmail(email),
  });
  if (!created.error) return signedIn;
  return created.error.code?.startsWith("USER_ALREADY_EXISTS")
    ? { kind: "failed", reason: "wrongPassword" }
    : failed;
}

/** "priya.sharma@example.com" becomes "Priya Sharma". */
function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? email;
  const words = local.split(/[._-]+/).filter(Boolean);
  if (words.length === 0) return email;
  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
