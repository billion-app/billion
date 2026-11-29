/**
 * The four places that decide things, drawn to be told apart at a glance.
 * Picking one turns its lights on.
 */
import type { ReactNode } from "react";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import type { TrackingVector } from "~/utils/onboarding-store";
import { accent } from "~/design/accent";

export const BUILDING = { width: 160, height: 120 } as const;

interface Tone {
  wall: string;
  shade: string;
  trim: string;
  window: string;
  accent: string;
}

const LIT: Tone = {
  wall: "#EDE5D2",
  shade: "#D5C9AD",
  trim: "#FBF7EE",
  window: accent.bright,
  accent: accent.main,
};
const DARK: Tone = {
  wall: "#6F6D6A",
  shade: "#5A5855",
  trim: "#85827D",
  window: "#35302A",
  accent: "#85827D",
};

const windows = (xs: number[], y: number, w: number, h: number, fill: string) =>
  xs.map((x) => (
    <Rect
      key={`${x}-${y}`}
      x={x}
      y={y}
      width={w}
      height={h}
      rx={w / 2}
      fill={fill}
    />
  ));

function ground(t: Tone) {
  return (
    <>
      <Rect x={8} y={108} width={144} height={5} rx={1} fill={t.shade} />
      <Rect x={2} y={113} width={156} height={6} rx={1.5} fill={t.trim} />
    </>
  );
}

const ART: Record<TrackingVector, (t: Tone) => ReactNode> = {
  // the Capitol: a tall dome over two wings
  congress: (t) => (
    <>
      <Path d="M79 4h2v8h-2z" fill={t.accent} />
      <Circle cx={80} cy={4} r={2.5} fill={t.accent} />
      <Path d="M73 22c0-7 3-10 7-10s7 3 7 10z" fill={t.accent} />
      <Path d="M73 22h14v9H73z" fill={t.wall} />
      <Path d="M57 62c0-22 9-31 23-31s23 9 23 31z" fill={t.wall} />
      <Path d="M80 31c14 0 23 9 23 31H92c0-18-4-27-12-31z" fill={t.shade} />
      <Rect x={54} y={61} width={52} height={5} fill={t.trim} />
      <Rect x={58} y={66} width={44} height={14} fill={t.wall} />
      {windows([62, 71, 78, 85, 94], 69, 4, 9, t.window)}
      <Rect x={14} y={82} width={132} height={26} fill={t.wall} />
      <Rect x={11} y={78} width={138} height={5} fill={t.trim} />
      {windows([20, 31, 42, 112, 123, 134], 89, 6, 14, t.window)}
      <Path d="M56 84l24-11 24 11z" fill={t.trim} />
      <Rect x={58} y={84} width={44} height={24} fill={t.shade} />
      <G fill={t.trim}>
        {[60, 69, 78, 87, 96].map((x) => (
          <Rect key={x} x={x} y={84} width={4} height={24} />
        ))}
      </G>
      {ground(t)}
    </>
  ),
  // a state capitol: a broader dome with a lantern, between two palms
  state: (t) => (
    <>
      <Path d="M79 8h2v10h-2z" fill={t.accent} />
      <Circle cx={80} cy={8} r={3} fill={t.accent} />
      <Rect x={72} y={18} width={16} height={16} rx={3} fill={t.wall} />
      {windows([75, 82], 22, 3, 9, t.window)}
      <Path d="M50 58c2-17 14-26 30-26s28 9 30 26z" fill={t.shade} />
      <Path d="M50 58c2-17 14-26 30-26-10 5-15 14-16 26z" fill={t.wall} />
      <Rect x={46} y={56} width={68} height={6} fill={t.trim} />
      <Rect x={52} y={62} width={56} height={18} fill={t.wall} />
      {windows([57, 68, 77, 86, 97], 65, 6, 12, t.window)}
      <Rect x={34} y={82} width={92} height={26} fill={t.wall} />
      <Rect x={30} y={78} width={100} height={5} fill={t.trim} />
      {windows([40, 52, 100, 112], 89, 7, 14, t.window)}
      <Path d="M70 108V92q0-8 10-8t10 8v16z" fill={t.window} />
      {[16, 144].map((x) => (
        <G key={x}>
          <Path d={`M${x - 2} 108q3-24 1-44h3q3 22 1 44z`} fill={t.shade} />
          <Path
            d={`M${x} 64q-8-9-15-3 9-1 12 6-8 0-10 8 7-6 13-6 6 0 13 6-2-8-10-8 3-7 12-6-7-6-15 3z`}
            fill={t === LIT ? "#5E9E3A" : t.trim}
          />
        </G>
      ))}
      {ground(t)}
    </>
  ),
  // the White House: low, wide, with a flag and a porch of columns
  executive: (t) => (
    <>
      <Rect x={79} y={14} width={2.5} height={34} fill={t.trim} />
      <Path
        d="M81.500 15q7-4 13 0t11 0v14q-5 4-11 0t-13 0z"
        fill={t === LIT ? "#FF5A52" : t.trim}
      />
      {t === LIT ? (
        <Rect x={81.5} y={15} width={11} height={7} fill={accent.badge} />
      ) : null}
      <Rect x={14} y={62} width={132} height={46} fill={t.wall} />
      <Rect x={116} y={62} width={30} height={46} fill={t.shade} />
      <Rect x={10} y={57} width={140} height={6} fill={t.trim} />
      {[70, 90].map((y) => (
        <G key={y}>{windows([20, 33, 119, 132], y, 8, 12, t.window)}</G>
      ))}
      <Path d="M48 62l32-18 32 18z" fill={t.trim} />
      <Path d="M58 59l22-12 22 12z" fill={t.shade} />
      <Rect x={52} y={62} width={56} height={46} fill={t.shade} />
      {windows([62, 76, 90], 72, 8, 14, t.window)}
      <Path d="M74 108V96q0-6 6-6t6 6v12z" fill={t.window} />
      <G fill={t.trim}>
        {[52, 66, 90, 103].map((x) => (
          <Rect key={x} x={x} y={62} width={5} height={46} />
        ))}
      </G>
      {ground(t)}
    </>
  ),
  // a courthouse: a deep pediment bearing a pair of scales
  courts: (t) => (
    <>
      <Path d="M16 46 80 8l64 38z" fill={t.trim} />
      <Path d="M30 42 80 14l50 28z" fill={t.shade} />
      <G stroke={t.accent} strokeWidth={2.4} strokeLinecap="round" fill="none">
        <Path d="M80 21v17M68 25h24M68 25l-5 9M68 25l5 9M92 25l-5 9M92 25l5 9M74 39h12" />
      </G>
      <Path d="M63 34a5 4 0 0 0 10 0zM87 34a5 4 0 0 0 10 0z" fill={t.accent} />
      <Rect x={16} y={46} width={128} height={9} fill={t.trim} />
      <Rect
        x={22}
        y={55}
        width={116}
        height={46}
        fill={t.window}
        opacity={0.9}
      />
      <G fill={t.wall}>
        {[24, 47, 70, 83, 106, 127].map((x) => (
          <Rect key={x} x={x} y={55} width={9} height={46} />
        ))}
      </G>
      <G fill={t.trim}>
        {[24, 47, 70, 83, 106, 127].map((x) => (
          <G key={x}>
            <Rect x={x - 2} y={55} width={13} height={4} />
            <Rect x={x - 2} y={97} width={13} height={4} />
          </G>
        ))}
      </G>
      <Rect x={16} y={101} width={128} height={7} fill={t.shade} />
      {ground(t)}
    </>
  ),
};

export function Building({
  kind,
  lit,
  width,
}: {
  kind: TrackingVector;
  lit: boolean;
  width: number;
}) {
  return (
    <Svg
      width={width}
      height={(width * BUILDING.height) / BUILDING.width}
      viewBox={`0 0 ${BUILDING.width} ${BUILDING.height}`}
      accessible={false}
    >
      {lit ? (
        <>
          <Circle cx={80} cy={56} r={56} fill={accent.main} opacity={0.14} />
          <Circle cx={80} cy={56} r={40} fill={accent.main} opacity={0.16} />
        </>
      ) : null}
      {ART[kind](lit ? LIT : DARK)}
    </Svg>
  );
}
