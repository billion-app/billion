import { QueryClient } from "@tanstack/react-query";
import {
  createTRPCClient,
  httpBatchLink,
  httpLink,
  loggerLink,
  splitLink,
  TRPCClientError,
} from "@trpc/client";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import superjson from "superjson";

import type { AppRouter } from "@acme/api";

import { authClient } from "./auth";
import { BALLOT_STALE_TIME } from "./ballot-preloading";
import { getBaseUrl } from "./base-url";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 4xx (not found, forbidden, bad input) won't change on retry, so
      // show it at once instead of after three backoffs.
      retry: (failures, error) => {
        const status =
          error instanceof TRPCClientError
            ? (error.data as { httpStatus?: number } | undefined)?.httpStatus
            : undefined;
        if (status !== undefined && status >= 400 && status < 500) return false;
        return failures < 3;
      },
    },
  },
});

const httpOptions = {
  transformer: superjson,
  url: `${getBaseUrl()}/api/trpc`,
  async headers() {
    const headers = new Map<string, string>();
    headers.set("x-trpc-source", "expo-react");
    const cookies = await authClient.getCookie();
    if (cookies) headers.set("Cookie", cookies);
    return headers;
  },
};

/**
 * A set of typesafe hooks for consuming your API.
 */
export const trpcClient = createTRPCClient<AppRouter>({
  links: [
    loggerLink({
      enabled: (opts) =>
        process.env.NODE_ENV === "development" && opts.direction === "up",
      colorMode: "ansi",
    }),
    splitLink({
      condition: (operation) =>
        operation.path === "civic.getBallotTranslation" ||
        operation.path === "content.translationStatus",
      true: httpLink({ ...httpOptions, methodOverride: "POST" }),
      false: httpBatchLink(httpOptions),
    }),
  ],
});

export const trpc = createTRPCOptionsProxy<AppRouter>({
  client: trpcClient,
  queryClient,
});

queryClient.setQueryDefaults(trpc.civic.getCaliforniaGuide.queryKey(), {
  staleTime: BALLOT_STALE_TIME,
});

export { type RouterInputs, type RouterOutputs } from "@acme/api";
