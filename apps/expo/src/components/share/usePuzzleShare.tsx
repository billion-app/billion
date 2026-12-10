/**
 * Shares a finished puzzle straight to the system share sheet, with the story
 * card as an image and the puzzle's link beside it. There is no sheet of our
 * own first: the card has nothing to pick between, so a preview would only be
 * a tap in the way.
 *
 * The card is drawn off screen, at rest, so the image is exactly what
 * StoryCardView shows and a redesign of the card needs no change here.
 */
import type { ReactElement } from "react";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import type { PuzzleOutcome } from "@acme/validators";
import { outcomeSquares } from "@acme/validators";

import type { AppTranslation } from "~/hooks/useAppTranslation";
import type { RouterOutputs } from "~/utils/api";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  appShareUrl,
  nameShareFile,
  shareBaseUrl,
  shareCardImage,
} from "~/utils/share";
import { shareHost } from "~/utils/share-url";
import { haptic } from "../debate/kit";
import { captureStoryCard } from "./capture";
import { puzzleCard } from "./cards";
import { CARD_SIZE, StoryCardView } from "./StoryCard";

type Puzzle = RouterOutputs["puzzle"]["today"];

/** The text beside a shared puzzle card: number, marks for each try, streak. */
export function puzzleShareMessage(
  puzzle: Pick<Puzzle, "number" | "tries">,
  outcome: PuzzleOutcome,
  streak: number,
  t: AppTranslation["t"],
): string {
  const marks = outcomeSquares(outcome, puzzle.tries)
    .filter((square) => square !== "unused")
    .map((square) => (square === "solved" ? "✓" : "✗"))
    .join(" ");
  const base = outcome.solved
    ? t("shareDebate.message.puzzleSolved", {
        number: puzzle.number,
        marks,
        n: outcome.tries,
        tries: puzzle.tries,
      })
    : t("shareDebate.message.puzzleMissed", { number: puzzle.number, marks });
  return streak >= 2
    ? `${base} ${t("shareDebate.message.streak", { n: streak })}`
    : base;
}

export function usePuzzleShare({
  puzzle,
  outcome,
  streak,
}: {
  puzzle: Puzzle;
  outcome: PuzzleOutcome | null;
  streak: number;
}): {
  /** Mount once, anywhere: it is invisible and only exists to be captured. */
  card: ReactElement | null;
  share: () => Promise<void>;
  busy: boolean;
  failed: boolean;
} {
  const { t, language, formatDate } = useAppTranslation();
  const cardRef = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const base = shareBaseUrl();
  const url = appShareUrl({ kind: "puzzle" }, "puzzle", language);

  const share = async () => {
    if (busy || !outcome || !url) return;
    setBusy(true);
    setFailed(false);
    try {
      const image = await nameShareFile(
        await captureStoryCard(cardRef),
        t("puzzle.fileName", { n: puzzle.number }),
      );
      await shareCardImage(
        image,
        url,
        puzzleShareMessage(puzzle, outcome, streak, t),
        t("shareDebate.dialogTitle"),
        { content_id: puzzle.date, content_type: "puzzle", surface: "puzzle" },
      );
    } catch {
      setFailed(true);
      haptic.error();
    } finally {
      setBusy(false);
    }
  };

  const card =
    outcome && base ? (
      <View
        style={s.offscreen}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <StoryCardView
          card={puzzleCard(puzzle, outcome, streak)}
          host={shareHost(base)}
          play={false}
          reduce
          t={t}
          dateLabel={formatDate(puzzle.date, {
            month: "short",
            day: "numeric",
          })}
          captureRef={cardRef}
        />
      </View>
    ) : null;

  return { card, share, busy, failed };
}

const s = StyleSheet.create({
  offscreen: {
    position: "absolute",
    top: 0,
    left: -CARD_SIZE.width * 3,
    width: CARD_SIZE.width,
    height: CARD_SIZE.height,
  },
});
