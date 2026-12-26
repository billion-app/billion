/**
 * The cast that readers choose their picture from: twelve glossy little
 * characters, each a bright shape with big eyes on a deep tile. A reader who has
 * not chosen wears the one their name draws.
 */
import type { ReactNode } from "react";
import { useId } from "react";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import type { DebateMascot } from "@acme/validators";
import { DEBATE_MASCOTS } from "@acme/validators";

const INK = "#170A2B";

/** An upright pill of an eye with a catch of light. */
function Eye({
  x,
  y,
  w = 8,
  h = 13,
  pale,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  pale?: boolean;
}) {
  return (
    <>
      <Rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={w / 2}
        fill={pale ? "#FFFFFF" : INK}
      />
      {pale ? null : (
        <Circle cx={x + w * 0.14} cy={y - h * 0.24} r={w * 0.2} fill="#FFF" />
      )}
    </>
  );
}

/** Two eyes, leaning together the way a curious face does. */
function Eyes({
  x = 50,
  y,
  gap = 15,
  tilt = -8,
  ...eye
}: {
  x?: number;
  y: number;
  gap?: number;
  tilt?: number;
  w?: number;
  h?: number;
  pale?: boolean;
}) {
  return (
    <G rotation={tilt} origin={`${x}, ${y}`}>
      <Eye x={x - gap / 2} y={y} {...eye} />
      <Eye x={x + gap / 2} y={y} {...eye} />
    </G>
  );
}

const smile = (x: number, y: number, w = 6, color = INK) => (
  <Path
    d={`M${x - w} ${y}q${w} ${w * 0.9} ${w * 2} 0`}
    stroke={color}
    strokeWidth={3}
    strokeLinecap="round"
    fill="none"
  />
);

interface Character {
  /** The tile behind, from top to bottom. */
  ground: readonly [string, string];
  /** The body's colours, from its upper left to its lower right. */
  body: readonly [string, string, string];
  /** The one colour that stands for this character elsewhere. */
  color: string;
  shape: string;
  face: ReactNode;
}

const CHARACTERS: Record<DebateMascot, Character> = {
  drop: {
    ground: ["#1B2A7A", "#0A0F38"],
    body: ["#A5F3FF", "#3FA9FF", "#5B3DF5"],
    color: "#3FA9FF",
    shape:
      "M50 15C56 27 78 42 78 60C78 76 66 85 50 85S22 76 22 60C22 42 44 27 50 15Z",
    face: (
      <>
        <Eyes y={57} />
        {smile(51, 69, 5)}
      </>
    ),
  },
  clover: {
    ground: ["#0B4A3A", "#03201B"],
    body: ["#D9FF8A", "#35E08B", "#0A9C8E"],
    color: "#35E08B",
    shape:
      "M50 30C52 12 82 14 76 38C94 40 94 70 74 66C78 90 52 92 50 74C48 92 22 90 26 66C6 70 6 40 24 38C18 14 48 12 50 30Z",
    face: (
      <>
        <Eyes y={49} />
        {smile(50, 61)}
      </>
    ),
  },
  moon: {
    ground: ["#3A1458", "#14062A"],
    body: ["#FFF3A8", "#FFB23E", "#FF5E7A"],
    color: "#FFB23E",
    shape:
      "M60 15C40 22 33 42 41 55C49 68 68 70 84 60C80 76 66 85 50 85C30 85 15 70 15 50S34 13 60 15Z",
    face: <Eyes x={32} y={62} gap={10} w={6} h={10} />,
  },
  cloud: {
    ground: ["#5B3BD6", "#241160"],
    body: ["#FFFFFF", "#E3D4FF", "#8FB8FF"],
    color: "#B9A6FF",
    shape:
      "M30 78C17 78 11 69 13 61C14 53 21 49 27 49C25 34 37 24 50 25C63 25 72 34 72 45C83 45 89 54 87 63C85 73 78 78 68 78Z",
    face: (
      <>
        <Eyes y={55} gap={17} />
        {smile(50, 67, 5)}
      </>
    ),
  },
  peak: {
    ground: ["#57103F", "#210619"],
    body: ["#FFD36B", "#FF6A4D", "#D6249F"],
    color: "#FF6A4D",
    shape:
      "M40 23C45 15 55 15 60 23L84 65C89 75 83 83 72 83H28C17 83 11 75 16 65Z",
    face: (
      <>
        <Eyes y={55} />
        {smile(50, 69)}
      </>
    ),
  },
  gem: {
    ground: ["#14315C", "#06101F"],
    body: ["#9CFFF0", "#41C7F4", "#8A4DFF"],
    color: "#41C7F4",
    shape:
      "M43 16Q50 12 57 16L77 28Q83 32 83 39V62Q83 69 77 73L57 85Q50 89 43 85L23 73Q17 69 17 62V39Q17 32 23 28Z",
    face: (
      <>
        <Eyes y={47} gap={18} w={9} h={15} />
        {smile(50, 63, 7)}
      </>
    ),
  },
  sprout: {
    ground: ["#2D4A08", "#101C02"],
    body: ["#F2FF9E", "#9BE22D", "#2FA84F"],
    color: "#9BE22D",
    shape:
      "M48 34C46 28 47 24 50 21C47 13 37 10 30 14C33 22 41 26 48 23C52 12 63 9 71 13C68 22 59 26 52 23C51 27 51 30 52 34C71 35 83 47 83 61C83 76 68 85 50 85S17 76 17 61C17 47 29 35 48 34Z",
    face: (
      <>
        <Eyes y={57} gap={17} />
        {smile(50, 70)}
      </>
    ),
  },
  comet: {
    ground: ["#4A1206", "#1C0602"],
    body: ["#FFF07A", "#FF8A1F", "#F0285A"],
    color: "#FF8A1F",
    shape:
      "M13 17C28 22 34 21 44 31C49 28 55 27 60 29C76 32 86 45 84 60C82 75 70 85 56 84C40 83 29 70 31 55C31 50 33 46 35 43C27 38 17 33 13 17Z",
    face: (
      <>
        <Eyes x={60} y={53} />
        {smile(61, 66, 5)}
      </>
    ),
  },
  heart: {
    ground: ["#5A0B2C", "#220311"],
    body: ["#FFC2E0", "#FF5C93", "#C9184A"],
    color: "#FF5C93",
    shape:
      "M50 31C57 15 87 17 86 42C85 62 63 76 55 82Q50 86 45 82C37 76 15 62 14 42C13 17 43 15 50 31Z",
    face: (
      <>
        <Eyes y={47} gap={19} />
        {smile(50, 60)}
      </>
    ),
  },
  cube: {
    ground: ["#101A66", "#050826"],
    body: ["#FF9AD5", "#9A6BFF", "#2D7BFF"],
    color: "#9A6BFF",
    shape:
      "M33 19L69 23Q81 25 80 37L76 71Q74 83 62 82L28 78Q17 76 19 64L22 30Q23 18 33 19Z",
    face: (
      <>
        <Eyes y={47} gap={19} tilt={6} w={9} h={15} pale />
        {smile(49, 64, 7, "#FFFFFF")}
      </>
    ),
  },
  ears: {
    ground: ["#2B0F63", "#0F0428"],
    body: ["#E7B8FF", "#A64DFF", "#4B1FC4"],
    color: "#A64DFF",
    shape:
      "M20 20Q23 15 29 19L41 29Q50 27 59 29L71 19Q77 15 80 20Q84 30 80 43Q85 51 85 59C85 76 70 84 50 84S15 76 15 59Q15 51 20 43Q16 30 20 20Z",
    face: (
      <>
        <Eyes y={55} gap={20} w={9} h={14} pale />
        <Ellipse cx={50} cy={68} rx={3.6} ry={2.6} fill="#FFB3D9" />
      </>
    ),
  },
  bean: {
    ground: ["#063F4C", "#02181F"],
    body: ["#FFE98A", "#FF9F6E", "#FF4FB0"],
    color: "#FF9F6E",
    shape:
      "M62 16C79 18 87 33 79 46C73 56 82 62 74 74C64 89 37 88 24 73C10 56 17 33 31 24C40 17 51 15 62 16Z",
    face: (
      <>
        <Eyes x={46} y={46} tilt={-16} />
        {smile(48, 61)}
      </>
    ),
  },
};

/** FNV-1a: names that differ by a letter or two still draw different faces. */
export function mascotFor(
  name: string,
  chosen?: DebateMascot | null,
): DebateMascot {
  // A choice this version of the app does not know falls back to the name's.
  if (chosen && Object.hasOwn(CHARACTERS, chosen)) return chosen;
  let hash = 0x811c9dc5;
  for (const char of name)
    hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  return DEBATE_MASCOTS[hash % DEBATE_MASCOTS.length] ?? "drop";
}

export function mascotColor(name: string, chosen?: DebateMascot | null) {
  return CHARACTERS[mascotFor(name, chosen)].color;
}

/** One character on its tile, drawn in a hundred-unit square. */
function Art({
  id,
  disc,
  bare,
}: {
  id: DebateMascot;
  disc?: boolean;
  bare?: boolean;
}) {
  const character = CHARACTERS[id];
  // Gradient names are shared by every drawing on the screen on the web, and
  // React's ids carry colons that `url(#…)` cannot.
  const key = `m${useId().replace(/\W/g, "")}`;
  const fill = (part: string) => `url(#${key}${part})`;
  return (
    <>
      <Defs>
        <LinearGradient id={`${key}g`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={character.ground[0]} />
          <Stop offset="1" stopColor={character.ground[1]} />
        </LinearGradient>
        <LinearGradient id={`${key}b`} x1="0.15" y1="0" x2="0.85" y2="1">
          <Stop offset="0" stopColor={character.body[0]} />
          <Stop offset="0.5" stopColor={character.body[1]} />
          <Stop offset="1" stopColor={character.body[2]} />
        </LinearGradient>
        {/* The light the body throws onto its tile. */}
        <RadialGradient id={`${key}a`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={character.color} stopOpacity="0.55" />
          <Stop offset="1" stopColor={character.color} stopOpacity="0" />
        </RadialGradient>
        {/* A gloss from above, and shade gathering underneath. */}
        <RadialGradient id={`${key}s`} cx="0.32" cy="0.22" r="0.55">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id={`${key}d`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.55" stopColor="#12002B" stopOpacity="0" />
          <Stop offset="1" stopColor="#12002B" stopOpacity="0.38" />
        </LinearGradient>
      </Defs>
      {bare ? null : disc ? (
        <Circle cx={50} cy={50} r={50} fill={fill("g")} />
      ) : (
        <Rect width={100} height={100} rx={28} fill={fill("g")} />
      )}
      {bare ? null : <Circle cx={50} cy={54} r={46} fill={fill("a")} />}
      {/* Drawn in from the rim, so no tip touches a rounded corner. */}
      <G transform={disc ? "translate(9 9) scale(0.82)" : undefined}>
        <Path d={character.shape} fill={fill("b")} />
        <Path d={character.shape} fill={fill("d")} />
        <Path
          d={character.shape}
          fill={fill("s")}
          stroke="#FFFFFF"
          strokeOpacity={0.35}
          strokeWidth={1.2}
        />
        {character.face}
      </G>
    </>
  );
}

export function Mascot({
  name,
  mascot,
  size,
}: {
  name: string;
  mascot?: DebateMascot | null;
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Art id={mascotFor(name, mascot)} />
    </Svg>
  );
}

/**
 * The same character inside a larger drawing: in a circle, such as on the map,
 * or bare, with nothing behind it.
 */
export function MascotAt({
  name,
  mascot,
  x,
  y,
  r,
  bare,
}: {
  name: string;
  mascot?: DebateMascot | null;
  x: number;
  y: number;
  r: number;
  bare?: boolean;
}) {
  return (
    <G transform={`translate(${x - r} ${y - r}) scale(${r / 50})`}>
      <Art id={mascotFor(name, mascot)} disc={!bare} bare={bare} />
    </G>
  );
}
