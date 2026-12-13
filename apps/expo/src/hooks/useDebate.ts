/**
 * The debate map's data and what a reader can do to it. Anything that writes
 * goes through `asMember`: a reader without an account or a name is asked to
 * join first, and the action runs once they have.
 */
import { useCallback, useRef, useState } from "react";
import { Alert } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";

import type { AppStringKey } from "~/i18n/app-strings";
import type { RouterOutputs } from "~/utils/api";
import { hasAppString } from "~/i18n/app-strings";
import { queryClient, trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";
import { useAppTranslation } from "./useAppTranslation";

export type DebateMap = RouterOutputs["debate"]["map"];
export type DebateClaim = DebateMap["claims"][number];
export type DebateLink = DebateMap["links"][number];
export type DebateTurn = DebateMap["turns"][number];
export type DebateRecord = NonNullable<DebateClaim["author"]>["record"];

/** The server answers with a code; this is its sentence. */
export function debateErrorKey(error: unknown): AppStringKey {
  const code = error instanceof Error ? error.message : "";
  const key = `debate.error.${code}`;
  return hasAppString(key) ? key : "debate.error.unknown";
}

export function refreshDebate() {
  return queryClient.invalidateQueries(trpc.debate.pathFilter());
}

/** Whether this deployment has debates switched on at all. */
export function useDebateOpen(): boolean {
  const config = useQuery({
    ...trpc.debate.config.queryOptions(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  return config.data?.open ?? false;
}

export function useMembership() {
  const session = authClient.useSession();
  const signedIn = !!session.data?.user;
  const me = useQuery({
    ...trpc.debate.me.queryOptions(),
    enabled: signedIn,
    retry: false,
  });
  const name = signedIn ? (me.data?.name ?? null) : null;
  const mascot = signedIn ? (me.data?.mascot ?? null) : null;
  const [joining, setJoining] = useState(false);
  const waiting = useRef<(() => void) | null>(null);

  const asMember = useCallback(
    (action: () => void) => {
      if (name) action();
      else {
        waiting.current = action;
        setJoining(true);
      }
    },
    [name],
  );

  const closeJoin = useCallback((joined: boolean) => {
    setJoining(false);
    const action = waiting.current;
    waiting.current = null;
    // The sheet has to be gone before another one can open over the page.
    if (joined && action) setTimeout(action, 450);
  }, []);

  return {
    signedIn,
    name,
    mascot,
    loading: session.isPending || (signedIn && me.isPending),
    joining,
    asMember,
    openJoin: () => setJoining(true),
    closeJoin,
  };
}

export function useDebateActions(billId: string) {
  const { t } = useAppTranslation();
  const mapKey = trpc.debate.map.queryKey({ billId });
  const failed = (error: unknown) => Alert.alert(t(debateErrorKey(error)));

  /** Shows a private choice at once, and puts it back if the server says no. */
  const patch = async (change: (map: DebateMap) => DebateMap) => {
    await queryClient.cancelQueries({ queryKey: mapKey });
    const before = queryClient.getQueryData<DebateMap>(mapKey);
    if (before) queryClient.setQueryData<DebateMap>(mapKey, change(before));
    return { before };
  };
  const restore = (
    error: unknown,
    _input: unknown,
    context: { before?: DebateMap } | undefined,
  ) => {
    if (context?.before) queryClient.setQueryData(mapKey, context.before);
    failed(error);
  };

  const answer = useMutation(
    trpc.debate.answer.mutationOptions({
      onMutate: (input) => patch((map) => ({ ...map, answer: input.answer })),
      onError: restore,
      onSettled: () => void refreshDebate(),
    }),
  );
  const hold = useMutation(
    trpc.debate.hold.mutationOptions({
      onMutate: (input) =>
        patch((map) => ({
          ...map,
          claims: map.claims.map((claim) =>
            claim.id === input.claimId
              ? { ...claim, holds: input.holds }
              : claim,
          ),
        })),
      onError: restore,
      onSettled: () => void refreshDebate(),
    }),
  );
  const vote = useMutation(
    trpc.debate.vote.mutationOptions({
      onError: failed,
      onSuccess: () => void refreshDebate(),
    }),
  );
  const plain = {
    onError: failed,
    onSuccess: () => void refreshDebate(),
  };
  const askProof = useMutation(trpc.debate.askProof.mutationOptions(plain));
  const concede = useMutation(trpc.debate.concede.mutationOptions(plain));
  const remove = useMutation(trpc.debate.remove.mutationOptions(plain));
  const block = useMutation(trpc.debate.block.mutationOptions(plain));
  const report = useMutation(
    trpc.debate.report.mutationOptions({
      onError: failed,
      onSuccess: () => {
        Alert.alert(t("debate.reported"));
        void refreshDebate();
      },
    }),
  );

  return { answer, hold, vote, askProof, concede, remove, block, report };
}
