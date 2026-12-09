/** iOS's largest standard text size is 1.35; anything above is an accessibility size. */
export const ACCESSIBILITY_SIZE_FROM = 1.35;

export function isAccessibilitySize(fontScale: number) {
  return fontScale > ACCESSIBILITY_SIZE_FROM;
}

/**
 * How many lines an argument's words get in the question list. At the
 * largest sizes four lines fill the screen with one side, so the list
 * clamps tighter and the first Yes and the first No both show.
 */
export function listQuoteLines(fontScale: number) {
  if (fontScale >= 1.6) return 2;
  if (isAccessibilitySize(fontScale)) return 3;
  return 4;
}
