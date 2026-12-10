/**
 * Asks for sign-in at the moment someone tries to write, then carries on with
 * what they were doing. Reading never asks.
 *
 * The sheet is the `/sign-in` route, presented as a native form sheet. This
 * provider holds the one open request: why it was asked, and what to run once
 * the person has signed in and the route has left the sheet.
 */
import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "expo-router";

import { queryClient } from "~/utils/api";
import { authClient } from "~/utils/auth";
import { createSignInRequests, SIGN_IN_PATH } from "~/utils/sign-in-request";

interface SignInRequests {
  /** Runs `then` now when signed in; otherwise asks first and runs it after. */
  requireSignIn: (reason: string, then: () => void) => void;
  /** Asks even when signed in, for actions that need a fresh sign-in. */
  signInAgain: (reason: string, then: () => void) => void;
  reason: () => string | null;
  markSignedIn: () => void;
}

const SignInContext = createContext<SignInRequests | null>(null);

export function SignInRequestProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [requests] = useState(createSignInRequests);
  const { data: session, isPending } = authClient.useSession();
  const signedIn = Boolean(session?.user);

  useEffect(() => requests.routeChanged(pathname), [requests, pathname]);

  const value = useMemo<SignInRequests>(() => {
    const open = (reason: string, then: () => void) => {
      if (requests.ask(reason, then)) router.push(SIGN_IN_PATH);
    };
    return {
      requireSignIn: (reason, then) => {
        if (signedIn) return then();
        if (!isPending) return open(reason, then);
        void authClient.getSession().then(({ data }) => {
          if (data?.user) then();
          else open(reason, then);
        });
      },
      signInAgain: open,
      reason: () => requests.current()?.reason ?? null,
      markSignedIn: () => {
        requests.markSignedIn();
        void queryClient.invalidateQueries();
      },
    };
  }, [requests, router, signedIn, isPending]);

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
  const { reason, markSignedIn } = useSignInRequests();
  return { reason: reason(), markSignedIn };
}
