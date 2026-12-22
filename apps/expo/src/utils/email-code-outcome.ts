/**
 * What an email-code request came to, from the person's side. Sign-in
 * failures never say whether the email has an account: any refused code is
 * `wrongCode`.
 */
export type EmailCodeFailure =
  | "invalidEmail"
  | "wrongCode"
  /** Too many codes for this email or network for now. */
  | "tooMany"
  /** Adding an email needs a recent sign-in. */
  | "signInAgain"
  | "unknown";

export type EmailCodeOutcome =
  | { kind: "done" }
  | { kind: "failed"; reason: EmailCodeFailure };

export function emailCodeFailure(error: {
  status: number;
  code?: string | undefined;
}): EmailCodeFailure {
  if (error.status === 429) return "tooMany";
  switch (error.code) {
    case "INVALID_EMAIL":
    case "VALIDATION_ERROR":
      return "invalidEmail";
    case "INVALID_OTP":
    case "OTP_EXPIRED":
    case "TOO_MANY_ATTEMPTS":
      return "wrongCode";
    case "SESSION_EXPIRED":
    case "SESSION_NOT_FRESH":
      return "signInAgain";
    default:
      return "unknown";
  }
}

/** Codes are six digits; people paste them with spaces or dashes. */
export function cleanCode(typed: string) {
  return typed.replace(/\D/g, "").slice(0, 6);
}
