/** Shared by the tab masthead and Home's greeting bar, which must line up. */
export const MASTHEAD_ROW = 44;
export const MASTHEAD_SECOND = 40;

export const MASTHEAD_TYPE = {
  fontSize: 26,
  lineHeight: 31,
  letterSpacing: -0.8,
} as const;

/**
 * The safe area leaves generous room under the sensor housing, so the masthead
 * sits a little higher in it.
 */
export function mastheadTop(insetTop: number): number {
  return Math.max(insetTop - 8, 20);
}
