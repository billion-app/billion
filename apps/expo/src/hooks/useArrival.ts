import { useSyncExternalStore } from "react";

import { getArrival, subscribeArrival } from "~/utils/arrival";

/** The shared link this run of the app was opened with, if any. */
export function useArrival() {
  return useSyncExternalStore(subscribeArrival, getArrival, getArrival);
}
