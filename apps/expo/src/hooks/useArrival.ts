import { useSyncExternalStore } from "react";

import { getArrival, subscribeArrival } from "~/utils/arrival";

export function useArrival() {
  return useSyncExternalStore(subscribeArrival, getArrival, getArrival);
}
