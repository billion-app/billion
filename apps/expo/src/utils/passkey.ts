/**
 * Passkeys from the app. Better Auth's browser client runs WebAuthn through
 * `navigator.credentials`, which React Native lacks, so this asks the server
 * for options, hands them to iOS through react-native-passkey, and posts the
 * answer back. `authClient.$fetch` carries the session and the signed
 * challenge cookie between the two requests.
 */
import { Platform } from "react-native";
import { Passkey } from "react-native-passkey";
import * as Device from "expo-device";

import type {
  PasskeyFailure,
  PasskeyOutcome,
  ServerError,
} from "./passkey-outcome";
import { authClient } from "./auth";
import { cancelled, fromNativeError, fromServerError } from "./passkey-outcome";

export interface PasskeySummary {
  id: string;
  /** The device it was made on, when the app could tell. */
  name: string | null;
  createdAt: Date | null;
}

type Step<T> = { ok: true; value: T } | { ok: false; outcome: Failure };
type Failure = typeof cancelled | { kind: "failed"; reason: PasskeyFailure };

/**
 * Only iOS: the server accepts the origin iOS reports for the app's
 * Associated Domain. Android reports an APK signature origin it doesn't list.
 */
export function passkeysAvailable() {
  return Platform.OS === "ios" && Passkey.isSupported();
}

async function call<T>(
  path: string,
  init: { method: "GET"; query?: Record<string, string> } | { body: object },
): Promise<Step<T>> {
  const { data, error } = await authClient.$fetch<T>(path, {
    ...("body" in init
      ? { method: "POST", body: init.body }
      : { method: "GET", query: init.query }),
  });
  if (error) {
    return { ok: false, outcome: fromServerError(error as ServerError) };
  }
  return { ok: true, value: data };
}

async function native<T>(prompt: () => Promise<T>): Promise<Step<T>> {
  try {
    return { ok: true, value: await prompt() };
  } catch (error) {
    return { ok: false, outcome: fromNativeError(error) };
  }
}

/** iOS leaves `type` and `clientExtensionResults` out; the server checks them. */
function credential<T extends { id: string; rawId?: string }>(result: T) {
  return {
    clientExtensionResults: {},
    ...result,
    rawId: result.rawId ?? result.id,
    type: "public-key",
  };
}

function deviceName() {
  return Device.modelName ?? Device.deviceName ?? undefined;
}

/**
 * Signs in with a passkey on this device. With `quiet`, iOS shows its sheet
 * only when this device has a Billion passkey, and stays silent otherwise.
 */
export async function signInWithPasskey(
  options: { quiet?: boolean } = {},
): Promise<PasskeyOutcome> {
  const request = await call<Parameters<typeof Passkey.get>[0]>(
    "/passkey/generate-authenticate-options",
    { method: "GET" },
  );
  if (!request.ok) return request.outcome;
  const answer = await native(() =>
    options.quiet
      ? Passkey.getImmediate(request.value)
      : Passkey.get(request.value),
  );
  if (!answer.ok) {
    const none =
      answer.outcome.kind === "failed" && answer.outcome.reason === "noPasskey";
    return options.quiet && none ? cancelled : answer.outcome;
  }
  const verified = await call("/passkey/verify-authentication", {
    body: { response: credential(answer.value) },
  });
  if (!verified.ok) return verified.outcome;
  return { kind: "done", value: undefined };
}

/** Makes an account whose only way in is a new passkey on this device. */
export async function signUpWithPasskey(name: string): Promise<PasskeyOutcome> {
  const request = await call<Parameters<typeof Passkey.create>[0]>(
    "/passkey/generate-register-options",
    { method: "GET", query: { context: name } },
  );
  if (!request.ok) return request.outcome;
  const answer = await native(() => Passkey.create(request.value));
  if (!answer.ok) return answer.outcome;
  const verified = await call("/passkey/verify-registration", {
    body: {
      response: credential(answer.value),
      name: deviceName(),
      createSession: true,
    },
  });
  if (!verified.ok) return verified.outcome;
  return { kind: "done", value: undefined };
}

/** Adds a passkey on this device to the signed-in account. */
export async function addPasskey(accountName: string): Promise<PasskeyOutcome> {
  const request = await call<Parameters<typeof Passkey.create>[0]>(
    "/passkey/generate-register-options",
    { method: "GET", query: { name: accountName } },
  );
  if (!request.ok) return request.outcome;
  const answer = await native(() => Passkey.create(request.value));
  if (!answer.ok) return answer.outcome;
  const verified = await call("/passkey/verify-registration", {
    body: { response: credential(answer.value), name: deviceName() },
  });
  if (!verified.ok) return verified.outcome;
  return { kind: "done", value: undefined };
}

export async function listPasskeys(): Promise<PasskeySummary[]> {
  const listed = await call<
    { id: string; name?: string | null; createdAt?: string | null }[]
  >("/passkey/list-user-passkeys", { method: "GET" });
  if (!listed.ok) throw new Error("Couldn't load passkeys");
  return listed.value
    .map((row) => ({
      id: row.id,
      name: row.name ?? null,
      createdAt: row.createdAt ? new Date(row.createdAt) : null,
    }))
    .sort(
      (a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0),
    );
}

export async function removePasskey(id: string): Promise<PasskeyOutcome> {
  const removed = await call("/passkey/remove", { body: { id } });
  if (!removed.ok) return removed.outcome;
  return { kind: "done", value: undefined };
}
