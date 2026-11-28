/**
 * The shape of a ring that comes apart. Angles are in degrees, clockwise from
 * the top, and each step takes an equal band of the circle.
 */

/** The gap left between one band and the next. */
export const BAND_GAP = 5;

export interface Ring {
  /** Width and height of the square the ring is drawn in. */
  size: number;
  /** From the centre to the middle of a band. */
  radius: number;
  /** How thick a band is. */
  width: number;
  /** How far a band travels when pulled out. */
  pull: number;
}

export function ringFor(size: number): Ring {
  return { size, radius: size * 0.34, width: size * 0.09, pull: size * 0.08 };
}

export function pointAt(ring: Ring, degrees: number, radius = ring.radius) {
  const turn = (degrees * Math.PI) / 180;
  return {
    x: ring.size / 2 + radius * Math.sin(turn),
    y: ring.size / 2 - radius * Math.cos(turn),
  };
}

export const midAngle = (index: number, count: number) =>
  ((index + 0.5) * 360) / count;

/** The direction a band moves in when it is pulled away from the centre. */
export function outward(index: number, count: number) {
  const turn = (midAngle(index, count) * Math.PI) / 180;
  return { x: Math.sin(turn), y: -Math.cos(turn) };
}

export function bandPath(ring: Ring, index: number, count: number): string {
  const sweep = 360 / count;
  const from = pointAt(ring, index * sweep + BAND_GAP / 2);
  const to = pointAt(ring, (index + 1) * sweep - BAND_GAP / 2);
  return `M${from.x} ${from.y}A${ring.radius} ${ring.radius} 0 0 1 ${to.x} ${to.y}`;
}

/** A short run along the middle of a band, where its grip dots sit. */
export function gripPath(ring: Ring, index: number, count: number): string {
  const middle = midAngle(index, count);
  // Just long enough for three dots, 11 points apart.
  const half = ((11.2 / ring.radius) * 180) / Math.PI;
  const from = pointAt(ring, middle - half);
  const to = pointAt(ring, middle + half);
  return `M${from.x} ${from.y}A${ring.radius} ${ring.radius} 0 0 1 ${to.x} ${to.y}`;
}

/**
 * The line a band's name is written along. Bands in the lower half run the
 * other way round, so their words are never upside down.
 */
export function labelPath(
  ring: Ring,
  index: number,
  count: number,
  fontSize: number,
): string {
  const sweep = 360 / count;
  const middle = midAngle(index, count);
  const under = middle > 90 && middle < 270;
  // Move the baseline off the middle of the band by about half a capital.
  const radius = ring.radius + (under ? 1 : -1) * fontSize * 0.36;
  const start = index * sweep;
  const end = start + sweep;
  const from = pointAt(ring, under ? end : start, radius);
  const to = pointAt(ring, under ? start : end, radius);
  return `M${from.x} ${from.y}A${radius} ${radius} 0 0 ${under ? 0 : 1} ${to.x} ${to.y}`;
}

/** Which band is under a finger, allowing for one that has been pulled out. */
export function bandAt(
  ring: Ring,
  x: number,
  y: number,
  count: number,
): number | null {
  const dx = x - ring.size / 2;
  const dy = y - ring.size / 2;
  const distance = Math.hypot(dx, dy);
  const slack = 14;
  const inner = ring.radius - ring.width / 2 - slack;
  const outer = ring.radius + ring.width / 2 + ring.pull + slack;
  if (distance < inner || distance > outer) return null;
  const degrees = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
  return Math.floor(degrees / (360 / count)) % count;
}

/**
 * How far out a dragged band sits: only movement away from the centre counts,
 * and past its full travel it gives a little, then holds.
 */
export function pulledBy(
  ring: Ring,
  start: number,
  drag: { x: number; y: number },
  index: number,
  count: number,
): number {
  const way = outward(index, count);
  const wanted = start + drag.x * way.x + drag.y * way.y;
  if (wanted <= 0) return 0;
  if (wanted <= ring.pull) return wanted;
  return ring.pull + Math.min((wanted - ring.pull) * 0.2, ring.pull * 0.25);
}
