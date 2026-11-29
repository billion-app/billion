/**
 * The objects of the path to law, drawn by hand: struck gold medallions,
 * engraved empty sockets, the bill as a sheet of paper and an ink stamp.
 * Flat facets with one light, from the upper left.
 */
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import type { BillStageId } from "~/utils/bill-progress";
import { accent } from "~/design/accent";
import { DigestPalette as P, sf, stoppedColor } from "~/styles";

export const MEDAL = 76;

/** The emblem for each step, on a 40pt grid. */
function Emblem({ stage, color }: { stage: BillStageId; color: string }) {
  return (
    <G
      transform="translate(18 18)"
      fill="none"
      stroke={color}
      strokeWidth={2.3}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {stage === "committee" ? (
        // three members around a table
        <>
          <Circle cx={20} cy={9} r={4.2} />
          <Circle cx={7} cy={16} r={3.6} />
          <Circle cx={33} cy={16} r={3.6} />
          <Path d="M13 24c.8-6 3.4-8.5 7-8.500s6.2 2.500 7 8.500" />
          <Path d="M3 28c10-4.500 24-4.500 34 0M9 29.500V35M31 29.500V35" />
        </>
      ) : null}
      {stage === "house" ? (
        // the domed chamber
        <>
          <Path d="M20 3.500v4M11.500 17c.3-6 3.8-9.500 8.500-9.500s8.2 3.500 8.5 9.500z" />
          <Path d="M7 20.500c8.6-.4 17.4-.4 26 0M10 24v9M16.600 24v9M23.400 24v9M30 24v9M5 36.200c10-.5 20-.5 30 0" />
        </>
      ) : null}
      {stage === "senate" ? (
        // the pedimented hall
        <>
          <Path d="M4.500 15 20 4.500 35.500 15c-10.3.5-20.7.5-31 0z" />
          <Circle cx={20} cy={11.5} r={1.4} />
          <Path d="M9 19v13M16.300 19v13M23.700 19v13M31 19v13M6 35.500c9.3-.5 18.7-.5 28 0" />
        </>
      ) : null}
      {stage === "executive" ? (
        // a pen signing
        <>
          <Path d="M25.500 4.500 35 14 19.500 29.500 9 32.500l3-10.500z" />
          <Path d="M9 32.500 17 24.500" />
          <Circle cx={18.5} cy={23} r={2.2} />
          <Path d="M5 37.500c5-4 8 2 13-1.500s8 1.800 17-1" />
        </>
      ) : null}
    </G>
  );
}

/** Struck in gold: shadow, rim, face, a ring of beading and one highlight. */
export function GoldMedal({ stage }: { stage: BillStageId }) {
  return (
    <Svg width={MEDAL} height={MEDAL} viewBox="0 0 76 76" accessible={false}>
      <Ellipse cx={39} cy={42} rx={34} ry={33} fill="#5A4100" />
      <Circle cx={38} cy={37} r={35} fill={accent.deep} />
      <Circle cx={37.2} cy={36.2} r={32.5} fill={accent.bright} />
      <Circle cx={38} cy={37} r={30.5} fill={accent.main} />
      <Path
        d="M62 20a30 30 0 0 1-8 41.500A34 34 0 0 0 62 20z"
        fill={accent.mid}
      />
      <Circle
        cx={38}
        cy={37}
        r={27}
        fill="none"
        stroke={accent.deep}
        strokeWidth={1.7}
        strokeDasharray="0.1 5.2"
        strokeLinecap="round"
      />
      <Path
        d="M12.500 29c3-9.500 10.500-16 20.5-17.8"
        fill="none"
        stroke="#FFF7CC"
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      <Emblem stage={stage} color={accent.shade} />
    </Svg>
  );
}

/** A step not yet taken: a hollow pressed into the page. */
export function Socket({ stage, next }: { stage: BillStageId; next: boolean }) {
  return (
    <Svg width={MEDAL} height={MEDAL} viewBox="0 0 76 76" accessible={false}>
      <Circle cx={38} cy={37} r={35} fill="#2A2A2E" />
      <Circle cx={38} cy={38.6} r={33.4} fill="#050505" />
      <Circle
        cx={38}
        cy={38}
        r={29}
        fill="#101012"
        stroke={next ? P.spark : "#4A4A4A"}
        strokeWidth={1.8}
        strokeDasharray="3.5 5"
        strokeLinecap="round"
      />
      <Emblem stage={stage} color={next ? "#F4F4F6" : "#787878"} />
    </Svg>
  );
}

/** Where a veto ended it. */
export function StopMedal({ stage }: { stage: BillStageId }) {
  return (
    <Svg width={MEDAL} height={MEDAL} viewBox="0 0 76 76" accessible={false}>
      <Ellipse cx={39} cy={42} rx={34} ry={33} fill="#4A0D09" />
      <Circle cx={38} cy={37} r={35} fill="#A8231B" />
      <Circle cx={38} cy={37} r={30.5} fill={stoppedColor} />
      <Path
        d="M12.500 29c3-9.500 10.500-16 20.5-17.8"
        fill="none"
        stroke="#FFB5B0"
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      <Emblem stage={stage} color="#2B0503" />
    </Svg>
  );
}

export const PAPER = { width: 50, height: 62 } as const;

/** The bill itself: a ruled sheet with a turned corner and a ribbon seal. */
export function BillPaper({ label, faded }: { label: string; faded: boolean }) {
  return (
    <View>
      <Svg
        width={PAPER.width}
        height={PAPER.height}
        viewBox="0 0 50 62"
        accessible={false}
      >
        <Path
          d="M8 6h28l11 11v40a3 3 0 0 1-3 3H8z"
          fill="#000000"
          opacity={0.55}
        />
        <Path
          d="M4 4a3 3 0 0 1 3-3h27l11 11v40a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"
          fill={faded ? "#AEAAA0" : "#FBF6E9"}
        />
        <Path
          d="M34 1v8a3 3 0 0 0 3 3h8z"
          fill={faded ? "#8C877A" : "#D8CDAF"}
        />
        <G fill="#A89E85">
          <Rect x={10} y={19} width={29} height={2.2} rx={1.1} />
          <Rect x={10} y={25} width={24} height={2.2} rx={1.1} />
          <Rect x={10} y={31} width={28} height={2.2} rx={1.1} />
          <Rect x={10} y={37} width={15} height={2.2} rx={1.1} />
        </G>
        <Path d="m30 46-3.500 13 4.500-3 3 4.500 2-13z" fill="#B3261E" />
        <Path d="m36 46 4 12.500 1.500-4.5 4.500 1.500-5-12z" fill="#D9362C" />
        <Circle cx={35} cy={44} r={7.5} fill={accent.main} />
        <Circle
          cx={35}
          cy={44}
          r={4.6}
          fill="none"
          stroke={accent.deep}
          strokeWidth={1.3}
          strokeDasharray="0.1 2.9"
          strokeLinecap="round"
        />
      </Svg>
      <Text style={s.paperName} allowFontScaling={false} numberOfLines={1}>
        {label.toLocaleUpperCase()}
      </Text>
    </View>
  );
}

/** A rubber stamp, inked slightly off square. */
export function InkStamp({ label, color }: { label: string; color: string }) {
  return (
    <View style={[s.stamp, { borderColor: color }]}>
      <View style={[s.stampInner, { borderColor: color }]}>
        <Text style={[s.stampText, { color }]} maxFontSizeMultiplier={1.1}>
          {label.toLocaleUpperCase()}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  paperName: {
    ...sf.heavy,
    position: "absolute",
    top: 6,
    left: 8,
    maxWidth: 28,
    fontSize: 11,
    letterSpacing: 0.4,
    color: "#2A2418",
  },
  stamp: {
    padding: 3,
    borderWidth: 2.5,
    borderRadius: 8,
    backgroundColor: "#000000",
    transform: [{ rotate: "-9deg" }],
  },
  stampInner: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderRadius: 4,
  },
  stampText: { ...sf.heavy, fontSize: 15, letterSpacing: 1.8 },
});
