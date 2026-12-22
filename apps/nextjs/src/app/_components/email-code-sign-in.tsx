"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@acme/ui/button";
import { Input } from "@acme/ui/input";

import { authClient } from "~/auth/client";

/**
 * Web sign-in for editors: the six-digit code sent to the verified email on
 * their account. Add that email in the app under Settings › Account.
 */
export function EmailCodeSignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setMessage(null);
    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email: email.trim(),
      type: "sign-in",
    });
    setBusy(false);
    if (error) return setMessage("Couldn't send a code. Try again later.");
    setSent(true);
  };

  const verify = async () => {
    setBusy(true);
    setMessage(null);
    const { error } = await authClient.signIn.emailOtp({
      email: email.trim(),
      otp: code.trim(),
    });
    setBusy(false);
    if (error) return setMessage("That code didn't work. Send a new one.");
    router.refresh();
  };

  return (
    <form
      className="flex max-w-sm flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void (sent ? verify() : send());
      }}
    >
      <label className="flex flex-col gap-1 text-sm">
        Email on your Billion account
        <Input
          type="email"
          autoComplete="email"
          required
          value={email}
          disabled={sent || busy}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      {sent ? (
        <label className="flex flex-col gap-1 text-sm">
          6-digit code
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            disabled={busy}
            onChange={(event) => setCode(event.target.value)}
          />
          <span className="text-muted-foreground">
            If this email is on an account, a code is on its way.
          </span>
        </label>
      ) : null}
      <Button size="lg" type="submit" disabled={busy}>
        {sent ? "Sign in" : "Email me a code"}
      </Button>
      {message ? <p role="alert">{message}</p> : null}
    </form>
  );
}
