/**
 * The onboarding lesson: a reader drags a dot around a ring, and each quarter
 * they complete is one step from idea to law.
 */

export const LESSON_STEPS = 4;
/** How far ahead of or behind the dot a finger may be and still move it. */
const REACH = 0.22;

/**
 * Where the dot goes for a finger at `fraction` of the way round, measured
 * clockwise from the top. The dot only follows a finger that is near it, so a
 * touch across the ring cannot skip steps.
 */
export function followRing(progress: number, fraction: number): number {
  // The top is both the start and the finish; the dot decides which is meant.
  const meant =
    progress > 0.7 && fraction < 0.2
      ? 1
      : progress < 0.2 && fraction > 0.8
        ? 0
        : fraction;
  return Math.abs(meant - progress) > REACH ? progress : meant;
}

/** Steps fully completed at this point on the ring. */
export function stepsReached(progress: number): number {
  return Math.floor(progress * LESSON_STEPS + 0.03);
}

/** The step a released dot comes to rest on. */
export function restingStep(progress: number): number {
  return Math.round(progress * LESSON_STEPS);
}

/** A touch as a fraction of the way round a square ring of this size. */
export function fractionAt(size: number, x: number, y: number): number {
  const turn = Math.atan2(x - size / 2, size / 2 - y) / (Math.PI * 2);
  return (turn + 1) % 1;
}
