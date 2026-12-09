/**
 * Debate writes that outlive the screen that started them: a one-tap answer
 * waits out its Undo toast, and a mind change finishes after its sheet has
 * gone. Each updates the cached threads at once and rolls back on failure.
 */
import { useCallback } from "react";
import * as Network from "expo-network";
import { useRouter } from "expo-router";

import type { MindPart, PostKind, Resolution } from "@acme/validators";
import { GATED_KINDS } from "@acme/validators";

import type { MindFields } from "./model/mind-count";
import type { AppStringKey, appTranslator } from "~/i18n/app-strings";
import type { RouterOutputs } from "~/utils/api";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import { openSkillsCheckLock } from "~/components/skills-check/navigation";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { queryClient, trpc, trpcClient } from "~/utils/api";
import { haptic } from "./kit";
import { withMindChanged } from "./model/mind-count";
import { debateProblem, problemCopy } from "./model/problems";
import { pendingResolutions, toast } from "./store";

type Thread = RouterOutputs["debate"]["thread"];
type StepThread = RouterOutputs["debate"]["stepThread"];
type Translate = ReturnType<typeof appTranslator>;

export function refreshDebates() {
  return queryClient.invalidateQueries({ queryKey: trpc.debate.pathKey() });
}

function patchPost<T extends MindFields>(
  post: T,
  id: string,
  change: (p: T) => T,
) {
  return post.id === id ? change(post) : post;
}

/** Applies `change` to post `id` wherever a cached thread shows it. */
function patchMind(id: string, change: <T extends MindFields>(p: T) => T) {
  queryClient.setQueriesData<Thread>(
    { queryKey: trpc.debate.thread.pathKey() },
    (data) =>
      data && {
        ...data,
        post: patchPost(data.post, id, change),
        replies: data.replies.map((r) => patchPost(r, id, change)),
      },
  );
  queryClient.setQueriesData<StepThread>(
    { queryKey: trpc.debate.stepThread.pathKey() },
    (data) =>
      data && {
        ...data,
        replies: data.replies.map((r) => patchPost(r, id, change)),
      },
  );
}

export function failWith(error: unknown, t: Translate) {
  haptic.error();
  const problem = debateProblem(error);
  const say = (deviceOffline: boolean) =>
    toast.show({ message: t(problemCopy(problem, deviceOffline)) });
  if (problem.kind !== "offline") return say(false);
  void Network.getNetworkStateAsync()
    .then(
      (state) =>
        state.isConnected === false || state.isInternetReachable === false,
    )
    .catch(() => false)
    .then(say);
}

/**
 * Records a mind change. The button and the count show it at once, so the
 * count can roll as soon as the sheet has gone; the server's count replaces
 * the guess when it answers, and a failure refetches.
 */
export function recordMindChange(
  input: { postId: string; parts: MindPart[]; note?: string },
  t: Translate,
) {
  haptic.commit();
  patchMind(input.postId, withMindChanged);
  trpcClient.debate.changeMind
    .mutate(input)
    .then((post) => {
      patchMind(input.postId, (p) => ({
        ...p,
        signals: { ...p.signals, mindChanges: post.signals.mindChanges },
      }));
      void refreshDebates();
    })
    .catch((error: unknown) => {
      void refreshDebates();
      failWith(error, t);
    });
}

const RESOLVED_COPY: Record<
  "challenge" | "condition" | "ask_proof",
  AppStringKey
> = {
  challenge: "debate.toast.acceptedChallenge",
  condition: "debate.toast.acceptedCondition",
  ask_proof: "debate.toast.noProof",
};

/**
 * A one-tap answer ("Accept it", "I don't have proof"). It shows as done at
 * once and is sent when its Undo toast leaves, by timing out or a swipe.
 */
export function answerWithOneTap(
  request: { id: string; kind: PostKind },
  resolution: Exclude<Resolution, "answered">,
  t: Translate,
) {
  if (
    request.kind !== "challenge" &&
    request.kind !== "condition" &&
    request.kind !== "ask_proof"
  )
    return;
  haptic.tap();
  pendingResolutions.set(request.id, resolution);
  toast.show({
    message: t(RESOLVED_COPY[request.kind]),
    durationMs: 5000,
    action: {
      label: t("debate.toast.undo"),
      run: () => pendingResolutions.set(request.id, null),
    },
    onSettle: () => {
      trpcClient.debate.resolve
        .mutate({ requestId: request.id, resolution })
        .then(async () => {
          haptic.commit();
          await refreshDebates();
          pendingResolutions.set(request.id, null);
        })
        .catch((error: unknown) => {
          pendingResolutions.set(request.id, null);
          failWith(error, t);
        });
    },
  });
}

export type GatedVerb = "challenge" | "back_up" | "condition" | "argument";
type WriteVerb = PostKind;

const SIGN_IN_REASON: Partial<Record<WriteVerb, AppStringKey>> = {
  argument: "debate.signIn.argue",
  proof: "debate.signIn.write",
};

/**
 * Runs `open` once the viewer may write `verb`: signed in, past the skills
 * check for gated verbs, and with an ask for proof left today. `author` is
 * whose post is being answered, so passing the check can return to it.
 */
export function useWriteGate() {
  const router = useRouter();
  const requireSignIn = useRequireSignIn();
  const { t } = useAppTranslation();
  return useCallback(
    (verb: WriteVerb, open: () => void, author?: string) => {
      haptic.tap();
      requireSignIn(t(SIGN_IN_REASON[verb] ?? "debate.signIn.write"), () => {
        void queryClient
          .fetchQuery({ ...trpc.debate.viewer.queryOptions(), staleTime: 5000 })
          .then((viewer) => {
            if (!viewer.signedIn) return;
            if (GATED_KINDS.has(verb) && !viewer.checkPassedAt) {
              openSkillsCheckLock(router, verb as GatedVerb, author);
              return;
            }
            if (verb === "ask_proof" && viewer.askProofLeft === 0) {
              haptic.warning();
              toast.show({ message: t("debate.problem.askProofCap") });
              return;
            }
            open();
          })
          .catch((error: unknown) => failWith(error, t));
      });
    },
    [requireSignIn, router, t],
  );
}
