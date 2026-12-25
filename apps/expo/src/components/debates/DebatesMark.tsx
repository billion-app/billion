/**
 * The Debates logo, a D built like the Billion mark: the gold foil, the paired
 * upright strokes, the slanted lines underneath and the four-point sparkle.
 */
import { useId } from "react";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

import { accent } from "~/design/accent";

const STROKES = [
  // The paired uprights, with the slab at the head of the first.
  "M7 3h7.500v2.500h-1.500V36l-4 1.400V5.500H7Z",
  "M16 3h2.600v32l-2.600.9Z",
  // The bowl of the D, heavy at the belly.
  "M20.500 3H26c10.500 0 17 6.600 17 15.500S36.500 34 26 34h-5.500v-2.800H24c7.500 0 12-5 12-12.700S31.500 5.800 24 5.800h-3.500Z",
  // The sparkle.
  "M27 11c.8 4.6 2.400 6.300 6.500 7.500-4.100 1.200-5.700 2.900-6.500 7.500-.8-4.600-2.400-6.300-6.500-7.500 4.100-1.200 5.7-2.900 6.5-7.500Z",
  // The slanted lines underneath.
  "M8 41.500 36 34.500v2.400L8 44.300Z",
  "M11 46.200 32 41v2L11 48.200Z",
];

export function DebatesMark({ size = 46 }: { size?: number }) {
  const foil = `debates-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 50 50">
      <Defs>
        <LinearGradient
          id={foil}
          gradientUnits="userSpaceOnUse"
          x1={4}
          y1={2}
          x2={46}
          y2={48}
        >
          <Stop offset="0" stopColor={accent.deep} />
          <Stop offset="0.3" stopColor={accent.main} />
          <Stop offset="0.5" stopColor={accent.pale} />
          <Stop offset="0.7" stopColor={accent.main} />
          <Stop offset="1" stopColor={accent.deep} />
        </LinearGradient>
      </Defs>
      {STROKES.map((d) => (
        <Path key={d} d={d} fill={`url(#${foil})`} />
      ))}
    </Svg>
  );
}
