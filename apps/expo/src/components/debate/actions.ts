/**
 * Debate writes that outlive the screen that started them: a mind change
 * finishes after its sheet has gone.
 */
import { useCallback } from "react";
import * as Network from "expo-network";
import { useRouter } from "expo-router";

import type { MindPart, PostKind } from "@acme/validators";

import type { MindFields } from "./model/mind-count";
import type { AppStringKey, appTranslator } from "~/i18n/app-strings";
import type { RouterOutputs } from "~/utils/api";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import {
  isLockedVerb,
  openSkillsCheckLock,
} from "~/components/skills-check/navigation";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { touchArgument } from "~/hooks/useMyArguments";
import { queryClient, trpc, trpcClient } from "~/utils/api";
import { debateHowSeen } from "~/utils/debate-how-seen";
import { haptic } from "./kit";
import { debateHow } from "./model/how-sheet";
import { withMindChanged } from "./model/mind-count";
import { debateProblem, problemCopy } from "./model/problems";
import { toast } from "./store";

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
  touchArgument(input.postId, "flipped");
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

/** Says why a suspended account can't write; true when it was said. */
function refusedSuspended(
  viewer: RouterOutputs["debate"]["viewer"],
  t: Translate,
) {
  if (!viewer.signedIn || !viewer.suspended) return false;
  haptic.warning();
  toast.show({ message: t("debate.problem.suspended") });
  return true;
}

/**
 * Runs `open` once the viewer is signed in and may take part: a suspended
 * account hears why instead of filling in a sheet the server will refuse.
 */
export function useParticipate() {
  const requireSignIn = useRequireSignIn();
  const { t } = useAppTranslation();
  return useCallback(
    (reason: string, open: () => void) =>
      requireSignIn(reason, () => {
        void queryClient
          .fetchQuery({ ...trpc.debate.viewer.queryOptions(), staleTime: 5000 })
          .then((viewer) => {
            if (viewer.signedIn && !refusedSuspended(viewer, t)) open();
          })
          .catch((error: unknown) => failWith(error, t));
      }),
    [requireSignIn, t],
  );
}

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
            if (refusedSuspended(viewer, t)) return;
            if (isLockedVerb(verb) && !viewer.checkPassedAt) {
              openSkillsCheckLock(router, verb, author);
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

type DebateGet = RouterOutputs["debate"]["get"];

/** Every cached copy of a post wears the reader's new position at once. */
function patchPosition(id: string, position: boolean | null) {
  const set = <T extends { id: string; viewer: { position: boolean | null } }>(
    post: T,
  ): T =>
    post.id === id ? { ...post, viewer: { ...post.viewer, position } } : post;
  // A question screen reads the debate by id, measure, framework or bill.
  for (const queryKey of [
    trpc.debate.get.pathKey(),
    trpc.debate.forCrux.pathKey(),
    trpc.debate.forFramework.pathKey(),
    trpc.debate.forBill.pathKey(),
  ])
    queryClient.setQueriesData<DebateGet>(
      { queryKey },
      (data) => data && { ...data, arguments: data.arguments.map(set) },
    );
  queryClient.setQueriesData<Thread>(
    { queryKey: trpc.debate.thread.pathKey() },
    (data) =>
      data && { ...data, post: set(data.post), replies: data.replies.map(set) },
  );
  queryClient.setQueriesData<StepThread>(
    { queryKey: trpc.debate.stepThread.pathKey() },
    (data) => data && { ...data, replies: data.replies.map(set) },
  );
}

type Clash = NonNullable<RouterOutputs["debate"]["position"]["clash"]>;
export type ClashSide = Clash["item"];

export function openClash(router: ReturnType<typeof useRouter>, clash: Clash) {
  haptic.warning();
  router.push({
    pathname: "/debate/clash",
    params: {
      line: clash.line,
      item: JSON.stringify(clash.item),
      other: JSON.stringify(clash.other),
    },
  });
}

/**
 * Records an agree or disagree, privately, and says so in a toast. When the
 * new agree can't be true alongside something else the reader holds,
 * Billion asks which they mean.
 */
export function useRecordPosition() {
  const router = useRouter();
  const { t } = useAppTranslation();
  return useCallback(
    (postId: string, holds: boolean | null) => {
      haptic.tap();
      patchPosition(postId, holds);
      if (holds !== null)
        toast.show({
          message: t(
            holds
              ? "debate.position.heldAgree"
              : "debate.position.heldDisagree",
          ),
        });
      trpcClient.debate.position
        .mutate({ postId, holds })
        .then(({ clash }) => {
          if (clash) openClash(router, clash);
        })
        .catch((error: unknown) => {
          void refreshDebates();
          failWith(error, t);
        });
    },
    [router, t],
  );
}

/**
 * Agree or disagree, once signed in. The first one on this install first
 * shows what Agree is; that sheet records the tap as it closes.
 */
export function usePosition() {
  const requireSignIn = useRequireSignIn();
  const record = useRecordPosition();
  const { t } = useAppTranslation();
  return useCallback(
    (postId: string, holds: boolean | null) =>
      requireSignIn(t("debate.signIn.position"), () => {
        if (holds === null) return record(postId, holds);
        void debateHowSeen().then((seen) => {
          if (seen) return record(postId, holds);
          haptic.tap();
          debateHow.open({ postId, holds });
        });
      }),
    [requireSignIn, record, t],
  );
}
