import { useEffect } from "react";
import { AppState } from "react-native";
import { useQuery } from "@tanstack/react-query";

import { trpc } from "~/utils/api";

export function useOwedCount(): number {
  const { data, refetch } = useQuery(trpc.debate.viewer.queryOptions());
  useEffect(() => {
    const watch = AppState.addEventListener("change", (state) => {
      if (state === "active") void refetch();
    });
    return () => watch.remove();
  }, [refetch]);
  return data?.signedIn ? data.owedCount : 0;
}
