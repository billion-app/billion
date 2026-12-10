/**
 * Loads what a share request needs and turns it into a story card, the page
 * the link opens, and the text that travels with the link.
 */
import { useQuery } from "@tanstack/react-query";

import type { StoryCard } from "./cards";
import type { ShareRequest } from "./share-request";
import type { AppTranslation } from "~/hooks/useAppTranslation";
import type { SharePage, ShareSurface } from "~/utils/share-url";
import { trpc } from "~/utils/api";
import { mindCard, questionCard } from "./cards";

export interface ReadyShare {
  card: StoryCard;
  page: SharePage;
  surface: ShareSurface;
  /** Asks the person who receives it to do something. */
  message: string;
  contentId: string;
}

export type ShareCardState =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  /** A mind change that isn't the viewer's, or no longer exists. */
  | { status: "notYours" }
  | ({ status: "ready" } & ReadyShare);

export function useShareCard(
  request: ShareRequest,
  t: AppTranslation["t"],
): ShareCardState {
  const debate = useQuery({
    ...trpc.debate.get.queryOptions({
      id: request.kind === "debate" ? request.debateId : "",
    }),
    enabled: request.kind === "debate",
  });
  const postId = request.kind === "mind" ? request.postId : "";
  const thread = useQuery({
    ...trpc.debate.thread.queryOptions({ postId }),
    enabled: request.kind === "mind",
  });
  const why = useQuery({
    ...trpc.debate.why.queryOptions({ postId }),
    enabled: request.kind === "mind",
  });

  switch (request.kind) {
    case "debate": {
      if (debate.isPending) return { status: "loading" };
      if (debate.isError)
        return { status: "error", retry: () => void debate.refetch() };
      const card = questionCard(debate.data);
      return {
        status: "ready",
        card,
        page: { kind: "debate", id: card.debateId },
        surface: "debate",
        message: t("shareDebate.message.question", { question: card.question }),
        contentId: card.debateId,
      };
    }
    case "mind": {
      if (thread.isPending || why.isPending) return { status: "loading" };
      if (thread.isError || why.isError)
        return {
          status: "error",
          retry: () => {
            void thread.refetch();
            void why.refetch();
          },
        };
      const card = mindCard(thread.data, why.data);
      if (!card) return { status: "notYours" };
      return {
        status: "ready",
        card,
        page: { kind: "debate", id: card.debateId },
        surface: "mind_change",
        message: t("shareDebate.message.mind"),
        contentId: request.postId,
      };
    }
  }
}
