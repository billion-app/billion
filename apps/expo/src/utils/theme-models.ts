/**
 * The six theme objects as 3D meshes: a stamped gold coin, a carved ivory
 * queen, a tangerine, a rose, ginkgo leaves and a cut lime. Each is a set of
 * sheets bent through space, coloured point by point. The stage on the colour
 * screen lights and turns them.
 *
 * Units are about half the object's height; y is up and z faces the reader.
 */
import type { Accent, AccentId } from "~/design/accent";
import { ACCENTS } from "~/design/accent";

/** Position, normal, colour, gloss and metal, for each corner. */
export const STRIDE = 11;

export interface Model {
  vertices: Float32Array;
  indices: Uint32Array;
  /** How it turns by itself: all the way round, or to and fro by this far. */
  sway: number | null;
  /** How far it is seen from above, in radians. */
  tilt: number;
}

/** A mark struck into the coin: height from 0 to 1 across a -1 to 1 square. */
export type Stamp = (x: number, y: number) => number;

type V = [number, number, number];

interface Paint {
  colour: V;
  gloss: number;
  metal?: number;
}

const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: V): V => {
  const length = Math.hypot(...a) || 1;
  return times(a, 1 / length);
};

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const fraction = (v: number) => v - Math.floor(v);
const TAU = Math.PI * 2;

const rgb = (hex: string): V =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255) as V;

const mix = (a: V, b: V, t: number): V => add(a, times(sub(b, a), clamp(t)));

/** A colour partway along a list of colours. */
function shade(stops: readonly string[], t: number): V {
  const place = clamp(t) * (stops.length - 1);
  const from = Math.min(stops.length - 2, Math.floor(place));
  return mix(
    rgb(stops[from] ?? "#000000"),
    rgb(stops[from + 1] ?? "#FFFFFF"),
    place - from,
  );
}

/** Smooth, repeatable unevenness from 0 to 1. */
function noise(x: number, y: number, z: number) {
  const hash = (a: number, b: number, c: number) =>
    fraction(Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453);
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const ease = (v: number) => v * v * (3 - 2 * v);
  const [fx, fy, fz] = [ease(x - ix), ease(y - iy), ease(z - iz)];
  const along = (dy: number, dz: number) =>
    hash(ix, iy + dy, iz + dz) * (1 - fx) + hash(ix + 1, iy + dy, iz + dz) * fx;
  return (
    (along(0, 0) * (1 - fy) + along(1, 0) * fy) * (1 - fz) +
    (along(0, 1) * (1 - fy) + along(1, 1) * fy) * fz
  );
}

class Maker {
  private readonly vertices: number[] = [];
  private readonly indices: number[] = [];

  /** A sheet over u and v from 0 to 1. */
  surface(
    shape: (u: number, v: number) => V,
    across: number,
    down: number,
    paint: (u: number, v: number) => Paint,
  ) {
    const first = this.vertices.length / STRIDE;
    const step = 0.0006;
    for (let i = 0; i <= across; i += 1) {
      for (let j = 0; j <= down; j += 1) {
        const u = i / across;
        const v = j / down;
        // Just inside the edges, where a sheet can pinch to nothing.
        const nu = Math.max(0.002, Math.min(0.998 - step, u));
        const nv = Math.max(0.002, Math.min(0.998 - step, v));
        const base = shape(nu, nv);
        const normal = unit(
          cross(
            sub(shape(nu + step, nv), base),
            sub(shape(nu, nv + step), base),
          ),
        );
        const { colour, gloss, metal = 0 } = paint(u, v);
        this.vertices.push(...shape(u, v), ...normal, ...colour, gloss, metal);
      }
    }
    for (let i = 0; i < across; i += 1) {
      for (let j = 0; j < down; j += 1) {
        const a = first + i * (down + 1) + j;
        const b = a + down + 1;
        this.indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  /** A round rod along a curve. */
  tube(
    path: (s: number) => V,
    radius: (s: number) => number,
    along: number,
    paint: (s: number) => Paint,
  ) {
    this.surface(
      (s, a) => {
        const forward = unit(
          sub(path(Math.min(1, s + 0.01)), path(Math.max(0, s - 0.01))),
        );
        const side = unit(
          cross(forward, Math.abs(forward[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]),
        );
        const other = cross(forward, side);
        const turn = a * TAU;
        return add(
          path(s),
          times(
            add(times(side, Math.cos(turn)), times(other, Math.sin(turn))),
            radius(s),
          ),
        );
      },
      along,
      20,
      (s) => paint(s),
    );
  }

  model(sway: number | null, tilt: number): Model {
    return {
      vertices: new Float32Array(this.vertices),
      indices: new Uint32Array(this.indices),
      sway,
      tilt,
    };
  }
}

const bezier =
  (a: V, b: V, c: V, d: V) =>
  (s: number): V => {
    const u = 1 - s;
    return [0, 1, 2].map(
      (i) =>
        u * u * u * (a[i] ?? 0) +
        3 * u * u * s * (b[i] ?? 0) +
        3 * u * s * s * (c[i] ?? 0) +
        s * s * s * (d[i] ?? 0),
    ) as V;
  };

const GREENS = ["#0C2408", "#24591A", "#3F8A2C", "#8FC46A"] as const;

/** A pointed, veined, saw-edged leaf growing from `base` toward `way`. */
function leaf(
  make: Maker,
  base: V,
  way: V,
  length: number,
  width: number,
  droop: number,
) {
  const forward = unit(way);
  const side = unit(cross(forward, [0, 0.35, 1]));
  const up = unit(cross(side, forward));
  const vein = (u: number, s: number) =>
    Math.max(
      1 - smooth(0.02, 0.07, s),
      (1 - smooth(0.03, 0.12, Math.abs(fraction(u * 7 - s * 1.8) - 0.5))) *
        (1 - smooth(0.6, 0.95, s)),
    );
  make.surface(
    (u, v) => {
      const s = v * 2 - 1;
      const saw = 1 + 0.08 * fraction(u * 12) * smooth(0.1, 0.3, u);
      const half = width * Math.sin(Math.PI * clamp(u)) ** 0.75 * saw;
      const lift =
        Math.abs(s) * 0.07 -
        droop * u * u +
        0.012 * Math.sin(s * 9 + u * 4) -
        0.007 * vein(u, Math.abs(s));
      return add(
        base,
        add(
          times(forward, u * length),
          add(times(side, s * half), times(up, lift)),
        ),
      );
    },
    180,
    96,
    (u, v) => {
      const s = Math.abs(v * 2 - 1);
      return {
        colour: mix(
          shade(GREENS, 0.3 + 0.32 * u + 0.1 * s),
          rgb("#B5DC8C"),
          vein(u, s) * 0.55,
        ),
        gloss: 0.42,
      };
    },
  );
}

function rose(): Model {
  const make = new Maker();
  const t = ACCENTS.rose;
  // Richer than the theme colour toward the heart, so it never turns grey.
  const petals = ["#8E0028", "#DC0048", "#FF2E72", t.main, "#FFC9DA"];
  // Paul Nylander's rose: one curled sheet whose folds are the petals.
  const bloom = (u: number, v: number): V => {
    const turn = -2 * Math.PI + u * 17 * Math.PI;
    const open = (Math.PI / 2) * Math.exp(-turn / (8 * Math.PI));
    const wrap = (((3.6 * turn) % TAU) + TAU) % TAU;
    const scallop = 1 - 0.5 * (1.25 * (1 - wrap / Math.PI) ** 2 - 0.25) ** 2;
    const curl =
      1.9565284531299512 *
      v *
      v *
      (1.2768869870150188 * v - 1) ** 2 *
      Math.sin(open);
    const r = scallop * (v * Math.sin(open) + curl * Math.cos(open));
    const h = scallop * (v * Math.cos(open) - curl * Math.sin(open));
    return [
      r * Math.sin(turn) * 0.74,
      h * 0.78 + 0.34,
      r * Math.cos(turn) * 0.74,
    ];
  };
  make.surface(bloom, 1500, 44, (u, v) => ({
    // Dark in the folds and the heart, light along each rolled rim.
    colour: shade(
      petals,
      0.1 +
        0.62 * v ** 1.5 +
        0.28 * smooth(0.9, 1, v) -
        0.16 * smooth(0.6, 1, u),
    ),
    // Velvet: a wet shine would grey the deep petals.
    gloss: 0.1,
  }));
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU + 0.3;
    leaf(
      make,
      [0, 0.34, 0],
      [Math.cos(a), -0.5, Math.sin(a)],
      0.46,
      0.07,
      0.24,
    );
  }
  const stem = bezier(
    [0, 0.35, 0],
    [0.04, -0.2, 0],
    [-0.12, -0.75, 0.02],
    [0.03, -1.3, 0],
  );
  make.tube(
    stem,
    () => 0.032,
    160,
    () => ({
      colour: rgb("#3F7A2A"),
      gloss: 0.4,
    }),
  );
  for (const [s, way] of [
    [0.4, 1],
    [0.74, -1],
    [0.88, 1],
  ] as const) {
    const foot = stem(s);
    make.tube(
      (u) => add(foot, [way * 0.09 * u, 0.045 * u, 0]),
      (u) => 0.022 * (1 - u) + 0.001,
      12,
      () => ({ colour: rgb("#7FA84A"), gloss: 0.5 }),
    );
  }
  leaf(make, stem(0.58), [-1, 0.18, 0.3], 0.82, 0.27, 0.22);
  leaf(make, stem(0.72), [1, 0.1, 0.12], 0.76, 0.25, 0.24);
  return make.model(null, 0.46);
}

function coin(stamp?: Stamp): Model {
  const make = new Maker();
  const radius = 1;
  // Without a stamp, a star of eight points.
  const mark: Stamp =
    stamp ??
    ((x, y) => {
      const r = Math.hypot(x, y);
      const a = Math.atan2(y, x);
      const edge = 0.9 * (0.28 + 0.72 * Math.abs(Math.cos(a * 4)) ** 5);
      return smooth(edge + 0.03, edge - 0.03, r);
    });
  /** The relief of a face, from the centre (0) to the rim (1). */
  const relief = (r: number, a: number, x: number, y: number) => {
    const band = (from: number, to: number) =>
      smooth(from - 0.008, from + 0.008, r) *
      (1 - smooth(to - 0.008, to + 0.008, r));
    const beads =
      band(0.8, 0.86) *
      Math.max(0, 1 - Math.hypot((r - 0.83) / 0.028, Math.sin(a * 36) * 1.1));
    const grooves = band(0.62, 0.76) * (0.5 + 0.5 * Math.cos(r * 200));
    const raised =
      smooth(0.9, 0.93, r) * 0.05 +
      beads * 0.045 +
      band(0.76, 0.775) * 0.022 +
      band(0.605, 0.62) * 0.022 +
      grooves * 0.006;
    const centre = r < 0.58 ? mark(x / 0.52, y / 0.52) : 0;
    return { height: raised + centre * 0.038, centre };
  };
  for (const face of [1, -1]) {
    const place = (u: number, v: number) => {
      const r = u;
      const a = v * TAU;
      return { r, a, x: Math.cos(a) * r, y: Math.sin(a) * r };
    };
    make.surface(
      (u, v) => {
        const { r, a, x, y } = place(u, v);
        return [
          x * radius * face,
          y * radius,
          face * (0.08 + relief(r, a, x, y).height),
        ];
      },
      300,
      600,
      (u, v) => {
        const { r, a, x, y } = place(u, v);
        const { height, centre } = relief(r, a, x, y);
        // The raised work is polished; the field between is matt and deeper.
        const bright = Math.max(centre, smooth(0.012, 0.04, height));
        return {
          // Warmer than the flat theme colour, which turns olive as metal.
          colour: mix(rgb("#C98F12"), rgb("#FFCB30"), bright),
          gloss: 0.55 + 0.4 * bright,
          metal: 1,
        };
      },
    );
  }
  // The milled edge
  make.surface(
    (u, v) => {
      const a = u * TAU;
      const reeded = radius * (1 + 0.006 * Math.sign(Math.sin(a * 110)));
      // As thick as the two raised rims it joins.
      return [Math.cos(a) * reeded, Math.sin(a) * reeded, (v - 0.5) * 0.26];
    },
    880,
    6,
    () => ({ colour: rgb("#E8A91C"), gloss: 0.8, metal: 1 }),
  );
  return make.model(null, 0.12);
}

/** A carved chess queen. */
function queen(): Model {
  const make = new Maker();
  const t = ACCENTS.ivory;
  // Its outline from foot to crown: height and radius.
  const outline: [number, number][] = [
    [-1.18, 0],
    [-1.18, 0.55],
    [-1.1, 0.6],
    [-1.02, 0.54],
    [-0.97, 0.43],
    [-0.9, 0.48],
    [-0.84, 0.42],
    [-0.78, 0.3],
    [-0.55, 0.19],
    [-0.2, 0.14],
    [0.18, 0.125],
    [0.24, 0.3],
    [0.29, 0.31],
    [0.33, 0.17],
    [0.38, 0.25],
    [0.42, 0.16],
    [0.5, 0.17],
    [0.66, 0.25],
    [0.84, 0.36],
  ];
  const point = (i: number): [number, number] => outline[i] ?? [0, 0];
  const at = (s: number): [number, number] => {
    const place = clamp(s) * (outline.length - 1);
    const i = Math.min(outline.length - 2, Math.floor(place));
    const f = place - i;
    const [y0, r0] = point(i);
    const [y1, r1] = point(i + 1);
    const e = f * f * (3 - 2 * f);
    return [y0 + (y1 - y0) * (0.5 * f + 0.5 * e), r0 + (r1 - r0) * e];
  };
  // A shade under the theme colour, so the carving keeps its form.
  const grain = (x: number, y: number, z: number): Paint => ({
    colour: times(
      mix(
        rgb(t.main),
        rgb(t.mid),
        smooth(0.4, 0.8, noise(x * 5, y * 1.4, z * 5)) * 0.7,
      ),
      0.86,
    ),
    gloss: 0.85,
  });
  const turned = (u: number, v: number): V => {
    const [y, r] = at(v);
    const a = u * TAU;
    // The crown rises into eight points.
    const crown = smooth(0.82, 1, v);
    const point = Math.abs(Math.cos(a * 4)) ** 3;
    return [
      Math.cos(a) * r * (1 + crown * 0.05 * point),
      y + crown * 0.16 * point,
      Math.sin(a) * r * (1 + crown * 0.05 * point),
    ];
  };
  make.surface(turned, 240, 360, (u, v) => grain(...turned(u, v)));
  // The dome inside the crown, and the pearl on top
  const dome = (u: number, v: number): V => {
    const a = u * TAU;
    // Narrower than the crown's wall, so it sits inside.
    const r = 0.21 * Math.cos((v * Math.PI) / 2);
    return [
      Math.cos(a) * r,
      0.8 + 0.2 * Math.sin((v * Math.PI) / 2),
      Math.sin(a) * r,
    ];
  };
  make.surface(dome, 120, 60, (u, v) => grain(...dome(u, v)));
  const pearl = (u: number, v: number): V => {
    const a = u * TAU;
    const b = (v - 0.5) * Math.PI;
    return [
      0.12 * Math.cos(b) * Math.cos(a),
      1.09 + 0.12 * Math.sin(b),
      0.12 * Math.cos(b) * Math.sin(a),
    ];
  };
  make.surface(pearl, 80, 60, (u, v) => grain(...pearl(u, v)));
  return make.model(null, 0.16);
}

function tangerine(): Model {
  const make = new Maker();
  const t = ACCENTS.tangerine;
  const fruit = (u: number, v: number): V => {
    const a = u * TAU;
    const b = (v - 0.5) * Math.PI;
    const [x, y, z] = [
      Math.cos(b) * Math.cos(a),
      Math.sin(b),
      Math.cos(b) * Math.sin(a),
    ];
    // Pores, a faint ribbing, and the hollow round the stalk
    const pores = smooth(0.54, 0.84, noise(x * 38, y * 38, z * 38));
    const ribs = 0.008 * Math.cos(a * 9) * smooth(0.4, 0.95, y);
    const hollow = 0.13 * Math.exp(-(((1 - y) / 0.045) ** 1.2));
    const r = 0.88 * (1 - pores * 0.006 + ribs - hollow);
    return [x * r, y * r * 0.86 - 0.22, z * r];
  };
  make.surface(fruit, 560, 380, (u, v) => {
    const [x, y, z] = fruit(u, v);
    const mottled = noise(x * 3.5, y * 3.5, z * 3.5);
    const pore = smooth(0.62, 0.86, noise(x * 38, (y + 0.22) * 44, z * 38));
    return {
      colour: mix(
        shade(["#D94E00", "#F26C05", "#FF8A1C"], mottled),
        rgb(t.deep),
        pore * 0.3 + smooth(0.45, 0.62, y) * 0.25,
      ),
      gloss: 0.66,
    };
  });
  const top = 0.88 * 0.86 * (1 - 0.13) - 0.22;
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU;
    leaf(make, [0, top, 0], [Math.cos(a), 0.08, Math.sin(a)], 0.19, 0.05, 0.04);
  }
  const stalk = bezier(
    [0, top - 0.02, 0],
    [0, top + 0.14, 0],
    [0.03, top + 0.24, 0],
    [0.12, top + 0.31, 0],
  );
  make.tube(
    stalk,
    (s) => 0.05 - s * 0.012,
    40,
    () => ({
      colour: rgb("#6E5424"),
      gloss: 0.3,
    }),
  );
  leaf(make, stalk(0.5), [1, 0.34, 0.35], 0.9, 0.3, 0.3);
  leaf(make, stalk(0.35), [-1, 0.16, 0.45], 0.62, 0.2, 0.18);
  return make.model(null, 0.34);
}

function ginkgo(): Model {
  const make = new Maker();
  const t = ACCENTS.leaf;
  const fan = (
    base: V,
    size: number,
    lean: number,
    back: number,
    dim: number,
  ) => {
    // How far the blade reaches at each angle: wavy, with one deep cleft.
    const reach = (a: number) =>
      size *
      (1 -
        0.36 * Math.exp(-(((a - 93) / 5.5) ** 2)) +
        0.028 * Math.sin(a / 5.5) +
        0.016 * Math.sin(a / 2.3) -
        0.2 * (Math.abs(a - 90) / 76) ** 3);
    const veins = (u: number, v: number) =>
      (1 - smooth(0.06, 0.3, Math.abs(fraction(v * 46 + u * 0.4) - 0.5))) *
      smooth(0.02, 0.18, u);
    make.surface(
      (u, v) => {
        const a = 16 + v * 148;
        // The sides curve in toward the stalk.
        const r = reach(a) * u;
        const angle = ((a + lean) * Math.PI) / 180;
        const cup = 0.4 * u * u * Math.cos(((a - 90) * Math.PI) / 80);
        const ripple = 0.06 * Math.sin(a / 5) * u * u;
        return add(base, [
          Math.cos(angle) * r,
          Math.sin(angle) * r,
          back + cup + ripple + 0.006 * veins(u, v),
        ]);
      },
      130,
      420,
      (u, v) => ({
        colour: times(
          mix(
            shade(["#155C2C", t.deep, t.mid, t.main], u * 1.05),
            rgb(t.pale),
            Math.max(veins(u, v) * 0.45, smooth(0.965, 0.998, u) * 0.6),
          ),
          dim,
        ),
        gloss: 0.36,
      }),
    );
  };
  const foot: V = [0, -0.4, 0];
  const second: V = [0.3, -0.5, -0.62];
  fan(foot, 1.34, -2, 0, 1);
  fan(second, 0.82, -46, 0, 0.62);
  for (const [from, dim] of [
    [foot, 1],
    [second, 0.62],
  ] as const) {
    make.tube(
      bezier(from, [0.02, -0.7, 0], [-0.05, -0.95, 0.03], [-0.22, -1.2, 0.05]),
      (s) => 0.022 + 0.014 * s,
      80,
      () => ({ colour: times(rgb(t.mid), dim), gloss: 0.45 }),
    );
  }
  return make.model(0.75, 0.14);
}

function lime(): Model {
  const make = new Maker();
  const t = ACCENTS.lime;
  const radius = 0.98;
  // The rind: the back half of the fruit
  const rind = (u: number, v: number): V => {
    const a = u * TAU;
    const b = (v * Math.PI) / 2;
    const [x, y, z] = [
      Math.cos(b) * Math.cos(a),
      Math.cos(b) * Math.sin(a),
      -Math.sin(b),
    ];
    const pores = smooth(0.55, 0.85, noise(x * 19, y * 19, z * 19));
    const r = radius * (1 - pores * 0.012);
    return [x * r, y * r, z * r * 0.82];
  };
  make.surface(rind, 360, 130, (u, v) => {
    const [x, y, z] = rind(u, v);
    return {
      colour: shade(
        ["#3E6A0A", "#5F950F", t.deep, t.mid],
        noise(x * 6, y * 6, z * 6) * 0.9 + 0.05,
      ),
      gloss: 0.6,
    };
  });
  // The cut face: rind, pith and nine segments of juice
  const face = (u: number, v: number) => {
    const a = v * TAU;
    const segment = fraction((a / TAU) * 9);
    const side = Math.min(segment, 1 - segment) * (TAU / 9) * u;
    const flesh =
      smooth(0.016, 0.034, side) *
      smooth(0.1, 0.13, u) *
      (1 - smooth(0.825, 0.845, u));
    // Beads of juice, drawn out toward the heart
    const wobble = noise(a * 9, u * 5, 3) * 0.9;
    const bead = noise(a * 34 + wobble, u * 9 + wobble * 2, 1);
    const skin = smooth(0.915, 0.93, u);
    const height = flesh * (0.018 + 0.03 * bead) + skin * 0.012;
    return { flesh, bead, skin, height, a };
  };
  make.surface(
    (u, v) => {
      const { height, a } = face(u, v);
      return [
        Math.cos(a) * u * radius,
        Math.sin(a) * u * radius,
        0.004 + height,
      ];
    },
    230,
    620,
    (u, v) => {
      const { flesh, bead, skin } = face(u, v);
      const pith = rgb("#F7FCE2");
      const juice = shade(
        ["#6E9410", "#A9CC26", t.main, t.pale],
        0.06 + 0.5 * u + smooth(0.45, 0.85, bead) * 0.5,
      );
      return {
        colour: mix(mix(pith, juice, flesh), rgb("#6A9E12"), skin),
        gloss: 0.45 + 0.5 * flesh,
      };
    },
  );
  return make.model(0.62, 0.16);
}

const MAKERS: Record<AccentId, (stamp?: Stamp) => Model> = {
  gold: coin,
  ivory: queen,
  tangerine,
  rose,
  leaf: ginkgo,
  lime,
};

export const themeModel = (id: AccentId, stamp?: Stamp) => MAKERS[id](stamp);

/** The colour a theme's object is lit with from behind. */
export const rimColour = (theme: Accent): V => rgb(theme.main);
