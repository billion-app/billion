/**
 * When the floating tab bar should be small. It follows the system behaviour:
 * it shrinks as the reader scrolls down, returns as they scroll back up, and is
 * always full size at the top of a page.
 */

/** Within this distance of the top the bar is full size. */
export const TOP_ZONE = 24;
/** How far a finger travels one way before the bar changes. */
export const TRAVEL = 28;

export interface ScrollTrack {
  y: number;
  /** Distance covered since the last change of direction; down is positive. */
  travel: number;
}

export const SCROLL_START: ScrollTrack = { y: 0, travel: 0 };

export function trackScroll(
  track: ScrollTrack,
  minimized: boolean,
  offset: { y: number; contentHeight: number; viewHeight: number },
): { track: ScrollTrack; minimized: boolean } {
  const end = Math.max(offset.contentHeight - offset.viewHeight, 0);
  // The rubber band past either end is not the reader changing direction.
  const y = Math.min(Math.max(offset.y, 0), end);
  if (y <= TOP_ZONE) return { track: { y, travel: 0 }, minimized: false };

  const step = y - track.y;
  const turned = step !== 0 && Math.sign(step) !== Math.sign(track.travel);
  const travel = (turned ? 0 : track.travel) + step;
  return {
    track: { y, travel },
    minimized: travel > TRAVEL ? true : travel < -TRAVEL ? false : minimized,
  };
}
