/**
 * Ways into the share sheet. Other screens call these rather than building
 * the route by hand, so the params stay in one place.
 */
import type { useRouter } from "expo-router";

import type { PuzzleOutcome } from "@acme/validators";

import type { ShareRequest } from "./share-request";
import { D } from "../debate/kit";
import { shareParams } from "./share-request";

type Router = Pick<ReturnType<typeof useRouter>, "push">;

const SHARE_ROUTE = "/debate/share";

function open(router: Router, request: ShareRequest) {
  router.push({ pathname: SHARE_ROUTE, params: shareParams(request) });
}

/** The question screen's share button. */
export function openShareDebate(router: Router, debateId: string) {
  open(router, { kind: "debate", debateId });
}

/**
 * Shares the signed-in person's own mind change on `postId` (#455 SH3). Call
 * it only from a control the person chose to press, next to their own mind
 * change; the sheet shows nothing if the mind change isn't theirs.
 */
export function openShareMindChange(router: Router, postId: string) {
  open(router, { kind: "mind", postId });
}

export function openSharePuzzle(
  router: Router,
  date: string,
  outcome: PuzzleOutcome,
) {
  router.push({
    pathname: "/puzzle-share",
    params: shareParams({ kind: "puzzle", date, outcome }),
  });
}

/**
 * Route options for `debate/share`, for the `<Stack.Screen name="share">`
 * in `app/debate/_layout.tsx`: a native form sheet, so it opens with the
 * system spring and dismisses by swipe.
 */
export const shareSheetOptions = {
  presentation: "formSheet" as const,
  sheetAllowedDetents: [0.94],
  sheetGrabberVisible: true,
  sheetCornerRadius: 28,
  contentStyle: { backgroundColor: D.sheet },
};
