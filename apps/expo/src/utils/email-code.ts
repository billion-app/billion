/** Six-digit email codes: sign in with the account's email, or add one. */
import type { EmailCodeOutcome } from "./email-code-outcome";
import { authClient } from "./auth";
import { emailCodeFailure } from "./email-code-outcome";

interface Result {
  error: { status: number; code?: string } | null;
}

const done: EmailCodeOutcome = { kind: "done" };

async function settle(request: Promise<Result>): Promise<EmailCodeOutcome> {
  try {
    const { error } = await request;
    return error ? { kind: "failed", reason: emailCodeFailure(error) } : done;
  } catch {
    return { kind: "failed", reason: "unknown" };
  }
}

/** Answers `done` whether or not the email has an account. */
export function sendSignInCode(email: string) {
  return settle(
    authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" }),
  );
}

export function signInWithCode(email: string, code: string) {
  return settle(authClient.signIn.emailOtp({ email, otp: code }));
}

export function sendAddEmailCode(email: string) {
  return settle(authClient.emailOtp.requestEmailChange({ newEmail: email }));
}

export async function addEmailWithCode(email: string, code: string) {
  const outcome = await settle(
    authClient.emailOtp.changeEmail({ newEmail: email, otp: code }),
  );
  // The client refreshes the session for some paths, not this one.
  if (outcome.kind === "done") authClient.$store.notify("$sessionSignal");
  return outcome;
}
