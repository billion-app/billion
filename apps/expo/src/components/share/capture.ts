import type { RefObject } from "react";
import type { View } from "react-native";
import { PixelRatio } from "react-native";
import { captureRef } from "react-native-view-shot";

/** Instagram's story size, whatever the device's pixel density. */
const STORY_PX = { width: 1080, height: 1920 } as const;

/** The card view as a story-sized PNG in the cache directory. */
export function captureStoryCard(card: RefObject<View | null>) {
  return captureRef(card, {
    format: "png",
    result: "tmpfile",
    width: STORY_PX.width / PixelRatio.get(),
    height: STORY_PX.height / PixelRatio.get(),
  });
}
