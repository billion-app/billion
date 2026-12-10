import type { useRouter } from "expo-router";

import { D } from "../debate/kit";
import { shareParams } from "./share-request";

type Router = Pick<ReturnType<typeof useRouter>, "push">;

/**
 * Shares the signed-in person's own mind change on `postId`. Call
 * it only from a control the person chose to press, next to their own mind
 * change; the sheet shows nothing if the mind change isn't theirs.
 */
export function openShareMindChange(router: Router, postId: string) {
  router.push({
    pathname: "/debate/share",
    params: shareParams({ kind: "mind", postId }),
  });
}

export const shareSheetOptions = {
  presentation: "formSheet" as const,
  sheetAllowedDetents: [0.94],
  sheetGrabberVisible: true,
  sheetCornerRadius: 28,
  contentStyle: { backgroundColor: D.sheet },
};
