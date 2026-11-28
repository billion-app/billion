/**
 * Marks drawn for Billion's reader. One pen throughout: a 1.8pt round-capped
 * line on a 32pt grid, ink for the subject and a single gold stroke for the
 * thing that matters. Curves are drawn slightly loose on purpose, so they read
 * as drawn rather than stamped from an icon set.
 */
import type { ReactNode } from "react";
import Svg, { Circle, G, Path } from "react-native-svg";

import type { BillBriefData } from "./BillBrief";
import { DigestPalette as P } from "~/styles";

const INK = P.inkOnNight;
const GOLD = P.spark;

function Pen({
  size,
  box = 32,
  children,
}: {
  size: number;
  box?: number;
  children: ReactNode;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${box} ${box}`}
      accessible={false}
    >
      <G
        fill="none"
        stroke={INK}
        strokeWidth={box === 32 ? 1.8 : 1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </G>
    </Svg>
  );
}

type Kind = BillBriefData["changes"][number]["kind"];

/** What a provision mechanically does, one drawing per verb. */
export function ChangeMark({ kind, size = 32 }: { kind: Kind; size?: number }) {
  const art: Record<Kind, ReactNode> = {
    // a new shoot
    creates: (
      <>
        <Path d="M6 27.5c6.5-.6 13.6-.7 20 0" />
        <Path d="M16 27c-.4-5 .1-9 .6-12.500" />
        <Path
          d="M16.600 15c-1-5.500-5.200-8-10.100-7.300.2 5 4.300 8.300 10.100 7.300z"
          stroke={GOLD}
        />
        <Path d="M16.800 18c.8-4.400 4.100-6.500 8.700-6.100-.3 4.300-3.800 6.900-8.7 6.100z" />
      </>
    ),
    // a line struck out
    repeals: (
      <>
        <Path d="M8 6.500h12.500L25 11v14.500H8z" />
        <Path d="M12 12.500h6M12 21h9" />
        <Path d="M3.500 18.800c8.500-2.300 17-3.400 25-3" stroke={GOLD} />
      </>
    ),
    expands: (
      <>
        <Path d="M12.500 12.700h7v7h-7z" />
        <Path
          d="M9 9 4.500 4.500M4.300 10V4.300H10M23 23l4.500 4.500M27.700 22v5.700H22M23 9l4.500-4.500M22 4.300h5.700V10M9 23l-4.500 4.500M10 27.700H4.300V22"
          stroke={GOLD}
        />
      </>
    ),
    // a barrier arm
    restricts: (
      <>
        <Path d="M7.500 28V13M4 28.300h8" />
        <Path d="M7.500 14.500 28 10.200l.9 4.800-20.600 4.300" stroke={GOLD} />
        <Path d="m13.500 13.400 3 4.200m3.300-5.500 3 4.200" stroke={GOLD} />
        <Circle cx={7.5} cy={10} r={2.4} />
      </>
    ),
    requires: (
      <>
        <Path d="M20 6H7.500c-.8 0-1.500.7-1.500 1.500v17c0 .8.700 1.500 1.500 1.500h17c.8 0 1.500-.7 1.500-1.500V17" />
        <Path
          d="m11 15.500 5 5.300c3.200-6 7.200-10.700 12.500-14.300"
          stroke={GOLD}
        />
      </>
    ),
    // an open loop back around
    waives: (
      <>
        <Path d="M9 12.500c6.500-.8 17-1.700 17.500 6.500.4 7.5-8.500 8.300-14 7.200" />
        <Path d="M13.500 7 7.800 12.600l5.9 5" stroke={GOLD} />
      </>
    ),
    funds: (
      <>
        <Path d="M5.500 21.500c0 1.9 3.4 3.4 7.500 3.4s7.500-1.500 7.500-3.400M5.500 21.500v4c0 1.9 3.4 3.4 7.500 3.4s7.5-1.5 7.500-3.4v-4M5.500 21.500c0-1.9 3.400-3.400 7.500-3.400 1 0 2 .1 2.8.3" />
        <Circle cx={21} cy={11} r={7.5} stroke={GOLD} />
        <Path
          d="M23.300 8.600c-1.4-1.3-4.500-1-4.4.7.2 1.9 4.4 1.3 4.5 3.3.1 1.8-3 2.200-4.700.8M21 6.300v1.500m0 6.600v1.400"
          stroke={GOLD}
        />
      </>
    ),
    transfers: (
      <>
        <Path d="M5 11.500c7-.9 14-1 21.500-.4M21.500 6l5.500 5.100-5.2 5.3" />
        <Path
          d="M27 21.500c-7 .9-14 1-21.500.4M10.500 27 5 21.900l5.200-5.300"
          stroke={GOLD}
        />
      </>
    ),
  };
  return <Pen size={size}>{art[kind]}</Pen>;
}

/**
 * A single loose marker stroke, drawn under the one heading on a page that the
 * reader should not miss.
 */
export function Swash({ width = 132 }: { width?: number }) {
  return (
    <Svg width={width} height={10} viewBox="0 0 132 10" accessible={false}>
      <Path
        d="M2 6.800C24 3.200 55 1.800 84 2.600c18 .5 33 1.500 45 3.200-20-.9-41-.8-62 .2-17 .8-33 1.900-47 3"
        fill={GOLD}
      />
    </Svg>
  );
}
