export const SIGN_IN_PATH = "/sign-in";

export interface SignInRequest {
  reason: string;
  then: () => void;
  signedIn: boolean;
}

/**
 * The one open sign-in request. It settles when the route leaves the sheet,
 * not when the sheet component unmounts: a remount (Fast Refresh, a re-render
 * that swaps the tree) must not drop what the person was trying to do.
 */
export function createSignInRequests() {
  let pending: SignInRequest | null = null;
  let onSheet = false;
  return {
    current: () => pending,
    /** False while another request is open, so a double tap asks once. */
    ask(reason: string, then: () => void) {
      if (pending) return false;
      pending = { reason, then, signedIn: false };
      return true;
    },
    markSignedIn() {
      if (pending) pending.signedIn = true;
    },
    /** Leaving the sheet runs the action if they signed in, else drops it. */
    routeChanged(pathname: string) {
      const wasOnSheet = onSheet;
      onSheet = pathname === SIGN_IN_PATH;
      if (!wasOnSheet || onSheet) return;
      const finished = pending;
      pending = null;
      if (finished?.signedIn) finished.then();
    },
  };
}
