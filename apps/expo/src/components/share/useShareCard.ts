/**
 * Loads what a share request needs and turns it into a story card, the page
 * the link opens, and the text that travels with the link.
 */
import { useQuery } from "@tanstack/react-query";

import { outcomeSquares } from "@acme/validators";

import type { StoryCard } from "./cards";
import type { ShareRequest } from "./share-request";
import type { AppTranslation } from "~/hooks/useAppTranslation";
import type { SharePage, ShareSurface } from "~/utils/share-url";
import { trpc } from "~/utils/api";
import { mindCard, puzzleCard, questionCard } from "./cards";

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
  language: "en" | "es" | "zh",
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
  const puzzle = useQuery({
    ...trpc.puzzle.today.queryOptions({ language }),
    enabled: request.kind === "puzzle",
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
    case "puzzle": {
      if (puzzle.isPending) return { status: "loading" };
      // A day that turned over while the sheet was opening has a different
      // puzzle, and this result belongs to the old one.
      if (puzzle.isError || puzzle.data.date !== request.date)
        return { status: "error", retry: () => void puzzle.refetch() };
      const card = puzzleCard(puzzle.data, request.outcome, request.streak);
      return {
        status: "ready",
        card,
        page: { kind: "puzzle" },
        surface: "puzzle",
        message: puzzleMessage(request, puzzle.data, t),
        contentId: request.date,
      };
    }
  }
}

/** The text beside a shared puzzle card: number, marks for each try, streak. */
function puzzleMessage(
  request: Extract<ShareRequest, { kind: "puzzle" }>,
  puzzle: { number: number; tries: number },
  t: AppTranslation["t"],
): string {
  const marks = outcomeSquares(request.outcome, puzzle.tries)
    .filter((square) => square !== "unused")
    .map((square) => (square === "solved" ? "✓" : "✗"))
    .join(" ");
  const base = request.outcome.solved
    ? t("shareDebate.message.puzzleSolved", {
        number: puzzle.number,
        marks,
        n: request.outcome.tries,
        tries: puzzle.tries,
      })
    : t("shareDebate.message.puzzleMissed", { number: puzzle.number, marks });
  return request.streak >= 2
    ? `${base} ${t("shareDebate.message.streak", { n: request.streak })}`
    : base;
}
