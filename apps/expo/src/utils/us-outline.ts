/**
 * The bill map's geometry: the real borders, and how to draw them as dots and
 * paths where Apple Maps isn't there.
 */
import type { Ring } from "./us-borders";

export { ALASKA, HAWAII, MAINLAND, STATES } from "./us-borders";

type Point = readonly [number, number];

/** A flat projection, narrowed for the latitude so shapes keep their form. */
export function project([lon, lat]: Point): [number, number] {
  return [(lon + 125) * 0.79, 50 - lat];
}

export function pathOf(rings: readonly Ring[]): string {
  return rings
    .map(
      (points) =>
        points
          .map((p, i) => {
            const [x, y] = project(p);
            return `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
          })
          .join("") + "Z",
    )
    .join("");
}

function inside(x: number, y: number, ring: [number, number][]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] ?? [0, 0];
    const [xj, yj] = ring[j] ?? [0, 0];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      hit = !hit;
  }
  return hit;
}

/** Evenly spaced dots filling a shape, each a zero-length stroke in one path. */
export function dotsIn(rings: readonly Ring[], gap: number): string {
  const shapes = rings.map((points) => points.map(project));
  const xs = shapes.flatMap((ring) => ring.map((p) => p[0]));
  const ys = shapes.flatMap((ring) => ring.map((p) => p[1]));
  let d = "";
  for (let y = Math.min(...ys) + gap / 2; y < Math.max(...ys); y += gap)
    for (let x = Math.min(...xs) + gap / 2; x < Math.max(...xs); x += gap)
      if (shapes.some((ring) => inside(x, y, ring)))
        d += `M${x.toFixed(2)} ${y.toFixed(2)}h0`;
  return d;
}
