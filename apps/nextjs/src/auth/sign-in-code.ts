import "server-only";

import { env } from "~/env";

/**
 * Emails a sign-in code through Resend. In local development without a Resend
 * key the code is printed to the server's own log, so debates can be tried
 * without sending mail. Production refuses instead of logging a credential.
 */
export async function sendSignInCode(email: string, code: string) {
  const apiKey = env.RESEND_API_KEY;
  const from = env.SIGN_IN_FROM_EMAIL ?? env.FEEDBACK_FROM_EMAIL;
  if (!apiKey || !from) {
    if (env.NODE_ENV !== "development")
      throw new Error("Sign-in email is not configured");
    console.info(`[sign-in] development code for ${email}: ${code}`);
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: `${code} is your Billion sign-in code`,
      text: `Your Billion sign-in code is ${code}. It works for 10 minutes.\n\nIf you did not ask for it, you can ignore this email.`,
    }),
  });
  if (!response.ok)
    throw new Error(`Sign-in email failed (${response.status})`);
}
