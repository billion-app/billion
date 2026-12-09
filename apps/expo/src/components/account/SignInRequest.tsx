/**
 * Asks for sign-in at the moment someone tries to write, then carries on with
 * what they were doing. Reading never asks.
 *
 * The sheet is the `/sign-in` route, presented as a native form sheet. This
 * provider holds the one open request: why it was asked, and what to run once
 * the person has signed in and the sheet has gone.
 */
import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useMemo, useRef } from "react";
import { useRouter } from "expo-router";

import { queryClient } from "~/utils/api";
import { authClient } from "~/utils/auth";

interface SignInRequest {
  reason: string;
  then: () => void;
  signedIn: boolean;
}

interface SignInRequests {
  /** Runs `then` now when signed in; otherwise asks first and runs it after. */
  requireSignIn: (reason: string, then: () => void) => void;
  /** Asks even when signed in, for actions that need a fresh sign-in. */
  signInAgain: (reason: string, then: () => void) => void;
  current: () => SignInRequest | null;
  markSignedIn: () => void;
  settle: () => void;
}

const SignInContext = createContext<SignInRequests | null>(null);

export function SignInRequestProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const request = useRef<SignInRequest | null>(null);
  const { data: session, isPending } = authClient.useSession();
  const signedIn = Boolean(session?.user);

  const open = useCallback(
    (reason: string, then: () => void) => {
      if (request.current) return;
      request.current = { reason, then, signedIn: false };
      router.push("/sign-in");
    },
    [router],
  );

  const current = useCallback(() => request.current, []);
  const markSignedIn = useCallback(() => {
    if (request.current) request.current.signedIn = true;
    void queryClient.invalidateQueries();
  }, []);
  const settle = useCallback(() => {
    const finished = request.current;
    request.current = null;
    if (finished?.signedIn) finished.then();
  }, []);

  const value = useMemo<SignInRequests>(
    () => ({
      requireSignIn: (reason, then) => {
        if (signedIn) return then();
        if (!isPending) return open(reason, then);
        void authClient.getSession().then(({ data }) => {
          if (data?.user) then();
          else open(reason, then);
        });
      },
      signInAgain: open,
      current,
      markSignedIn,
      settle,
    }),
    [signedIn, isPending, open, current, markSignedIn, settle],
  );

  return (
    <SignInContext.Provider value={value}>{children}</SignInContext.Provider>
  );
}

function useSignInRequests() {
  const requests = useContext(SignInContext);
  if (!requests) throw new Error("SignInRequestProvider is not mounted");
  return requests;
}

/**
 * `requireSignIn("Sign in to challenge this post.", openComposer)`.
 * Call it from a route screen, not from inside a React Native `Modal`, which
 * would cover the sheet.
 */
export function useRequireSignIn() {
  return useSignInRequests().requireSignIn;
}

export function useSignInAgain() {
  return useSignInRequests().signInAgain;
}

/** For the sign-in sheet only. */
export function useOpenSignInRequest() {
  const { current, markSignedIn, settle } = useSignInRequests();
  return { reason: current()?.reason ?? null, markSignedIn, settle };
}
