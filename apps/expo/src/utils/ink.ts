/**
 * Lines that look drawn by hand: a little uneven, and the same every time for
 * the same record, so nothing shifts between renders.
 */

export interface InkPoint {
  x: number;
  y: number;
}

/** A repeatable stream of numbers from -1 to 1, started by `seed`. */
export function inkNoise(seed: string) {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return (((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

const at = (value: number) => Math.round(value * 100) / 100;

/** One stroke between two points, bowed slightly off the straight line. */
export function inkStroke(
  from: InkPoint,
  to: InkPoint,
  noise: () => number,
  wobble = 1.6,
) {
  const midX = (from.x + to.x) / 2 + noise() * wobble;
  const midY = (from.y + to.y) / 2 + noise() * wobble;
  return `M${at(from.x)} ${at(from.y)}Q${at(midX)} ${at(midY)} ${at(to.x)} ${at(to.y)}`;
}

/** A long ruled line across `width`, made of a few unhurried bends. */
export function inkLine(width: number, y: number, noise: () => number) {
  const bends = Math.max(1, Math.round(width / 70));
  const span = width / bends;
  let path = `M1 ${at(y + noise() * 0.6)}`;
  for (let i = 1; i <= bends; i += 1) {
    const end = i === bends ? width - 1 : span * i;
    path += `Q${at(span * (i - 0.5))} ${at(y + noise() * 1.6)} ${at(end)} ${at(y + noise() * 0.6)}`;
  }
  return path;
}

/** A dot or ring that is not quite round. */
export function inkBlob(centre: InkPoint, radius: number, noise: () => number) {
  const { x, y } = centre;
  const reach = () => radius * (1 + noise() * 0.14);
  const [right, bottom, left, top] = [reach(), reach(), reach(), reach()];
  // How far a curve's handles reach to draw a quarter circle.
  const k = 0.5523;
  return [
    `M${at(x + right)} ${at(y)}`,
    `C${at(x + right)} ${at(y + bottom * k)} ${at(x + right * k)} ${at(y + bottom)} ${at(x)} ${at(y + bottom)}`,
    `C${at(x - left * k)} ${at(y + bottom)} ${at(x - left)} ${at(y + bottom * k)} ${at(x - left)} ${at(y)}`,
    `C${at(x - left)} ${at(y - top * k)} ${at(x - left * k)} ${at(y - top)} ${at(x)} ${at(y - top)}`,
    `C${at(x + right * k)} ${at(y - top)} ${at(x + right)} ${at(y - top * k)} ${at(x + right)} ${at(y)}Z`,
  ].join("");
}

/** The lean of a picture laid down by hand, in degrees. */
export function inkTilt(seed: string) {
  const noise = inkNoise(seed);
  const side = noise() < 0 ? -1 : 1;
  return at(side * (1.4 + Math.abs(noise())));
}
