/**
 * What a passkey attempt came to, from the person's side. Closing the
 * system sheet is a choice, not an error, so it is `cancelled`.
 */
export type PasskeyFailure =
  /** This device can't make or use passkeys. */
  | "unsupported"
  /** No passkey for Billion on this device, or Billion no longer knows it. */
  | "noPasskey"
  /** Adding a passkey this device already holds for the account. */
  | "alreadyAdded"
  /** Too many tries from this network for now. */
  | "tooMany"
  /** The session is too old to add a passkey; sign in again first. */
  | "signInAgain"
  /** Removing it would leave no way into the account. */
  | "lastMethod"
  | "unknown";

export type PasskeyOutcome<T = undefined> =
  | { kind: "done"; value: T }
  | { kind: "cancelled" }
  | { kind: "failed"; reason: PasskeyFailure };

export const cancelled = { kind: "cancelled" } as const;
export const failed = (reason: PasskeyFailure) =>
  ({ kind: "failed", reason }) as const;

/** react-native-passkey rejects with `{ error, message }`. */
export function fromNativeError(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "error" in error
      ? error.error
      : undefined;
  switch (code) {
    case "UserCancelled":
    case "Aborted":
      return cancelled;
    case "NotSupported":
      return failed("unsupported");
    case "NoCredentials":
      return failed("noPasskey");
    case "CredentialAlreadyExists":
      return failed("alreadyAdded");
    default:
      return failed("unknown");
  }
}

/** Better Auth's error body for a request that reached the server. */
export interface ServerError {
  status: number;
  code?: string | undefined;
}

export function fromServerError(error: ServerError) {
  if (error.status === 429) return failed("tooMany");
  switch (error.code) {
    case "SESSION_EXPIRED":
    case "SESSION_NOT_FRESH":
      return failed("signInAgain");
    case "LAST_SIGN_IN_METHOD":
      return failed("lastMethod");
    case "PASSKEY_NOT_FOUND":
      return failed("noPasskey");
    default:
      return failed("unknown");
  }
}
