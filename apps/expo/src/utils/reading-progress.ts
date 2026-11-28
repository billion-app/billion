/**
 * How far down a page the reader is. The line only appears on a page long
 * enough to need one, and once the opening has been left behind.
 */
const LONG_PAGES = 2.2;
const LEFT_THE_TOP = 120;

export function readingProgress(
  y: number,
  contentHeight: number,
  viewHeight: number,
): { progress: number; shown: boolean } {
  const end = contentHeight - viewHeight;
  const progress = end > 0 ? Math.min(Math.max(y / end, 0), 1) : 0;
  return {
    progress,
    shown: contentHeight > viewHeight * LONG_PAGES && y > LEFT_THE_TOP,
  };
}
