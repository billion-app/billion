/**
 * The shapes behind the pinned phone, as numbers. `t` counts chapters: 0 when
 * the first is square on the screen, 1 for the second, and -1 while the first
 * is still below it.
 */

/** Narrow, short and reduced-motion screens stack the chapters instead. */
export const STACKED_QUERY =
  "(max-width: 899px), (max-height: 559px), (prefers-reduced-motion: reduce)";

export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** A rounded rectangle given as distances in from each edge of the window. */
export interface Field {
  top: number;
  side: number;
  bottom: number;
  radius: number;
  opacity: number;
}

const clamp = (value: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, value));

/** Rests briefly at each end, and moves smoothly between them. */
export function ease(part: number) {
  const p = clamp((part - 0.08) / 0.84);
  return p * p * (3 - 2 * p);
}

/**
 * The gold field: a card rising out of the black, then the whole window. It
 * then draws in behind the phone and is gone before the next chapter settles,
 * so no gold edge is ever left around the phone.
 */
export function fieldAt(
  t: number,
  view: { width: number; height: number },
  phone: Box,
): Field {
  const states: Omit<Field, "opacity">[] = [
    { top: 0, side: view.width * 0.27, bottom: 0, radius: 64 },
    { top: 0, side: 0, bottom: 0, radius: 0 },
    {
      top: phone.top + 12,
      side: phone.left + 12,
      bottom: view.height - phone.top - phone.height + 12,
      radius: phone.width * 0.15,
    },
  ];
  // states[0] belongs to t = -1.
  const place = clamp(t + 1, 0, states.length - 1);
  const index = Math.min(states.length - 2, Math.floor(place));
  const mix = ease(place - index);
  const from = states[index] ?? { top: 0, side: 0, bottom: 0, radius: 0 };
  const to = states[index + 1] ?? from;
  const between = (a: number, b: number) => a + (b - a) * mix;
  return {
    top: between(from.top, to.top),
    side: between(from.side, to.side),
    bottom: between(from.bottom, to.bottom),
    radius: between(from.radius, to.radius),
    opacity: clamp(1 - (t - 0.55) / 0.3),
  };
}

/** How much of a fixed phone to cut away so it shows only inside its chapter. */
export function windowCut(
  chapter: { top: number; bottom: number },
  phone: Box,
  gap = 12,
) {
  const top = clamp(chapter.top + gap - phone.top, 0, phone.height);
  const bottom = clamp(
    phone.top + phone.height - (chapter.bottom - gap),
    0,
    phone.height,
  );
  return { top, bottom, hidden: top + bottom >= phone.height - 1 };
}

/** The colour behind the stage once the field has moved off it. */
export function stagePage(t: number) {
  return t >= 0 && t < 1.5 ? "cream" : "black";
}

/** What sits behind the top bar while the stage is under it. */
export function stageGround(t: number) {
  if (t < 0.12) return "accent";
  return t < 1.5 ? "ivory" : "black";
}
