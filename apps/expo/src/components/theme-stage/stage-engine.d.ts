import type { AccentId } from "~/design/accent";

export function mountThemeStage(
  sheet: HTMLCanvasElement,
  id: AccentId,
  still: boolean,
): () => void;
