/**
 * How far a list should scroll down when a toast rises over its bottom, so no
 * button the reader may want next sits under it. Spans are in the list's
 * content coordinates; `cover` is how much of the viewport's bottom the toast
 * takes. A span only partly on screen counts; one wholly off screen doesn't.
 */
export interface Span {
  top: number;
  bottom: number;
}

export function scrollToClear({
  targets,
  scrollY,
  viewport,
  cover,
  gap = 8,
}: {
  targets: readonly Span[];
  scrollY: number;
  viewport: number;
  cover: number;
  gap?: number;
}): number {
  if (cover <= 0) return 0;
  const coverTop = scrollY + viewport - cover;
  const viewBottom = scrollY + viewport;
  let delta = 0;
  for (const target of targets) {
    if (target.bottom <= coverTop || target.top >= viewBottom) continue;
    delta = Math.max(delta, target.bottom + gap - coverTop);
  }
  return delta;
}
