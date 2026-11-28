/**
 * The drawn line around each part of a court case. The words sit inside the
 * drawing, and its shape says what they are: a question is spoken, a ruling is
 * struck, an effect spreads from a point and an open matter never closes.
 */
import type { PropsWithChildren } from "react";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import { accent } from "~/design/accent";

export type CaseShape = "asked" | "did" | "who" | "open";

export const CASE_COLORS: Record<CaseShape, string> = {
  asked: accent.main,
  did: "#FF7A72",
  who: "#30D158",
  open: "#FF9F0A",
};

interface Size {
  width: number;
  height: number;
}

/** Height of the spreading point, level with the heading beside it. */
const DOT = 23;
/** How far the bubble's top sits down, so the question mark clears it. */
const LIFT = 28;
/** Depth of the speech bubble's tail below its box. */
const TAIL = 24;
const ROUND = 28;

/** A speech bubble, with the question mark breaking its top edge. */
function Bubble({ width, height }: Size) {
  const color = CASE_COLORS.asked;
  const l = 1.5;
  const r = width - 1.5;
  const t = LIFT;
  const b = height - TAIL;
  return (
    <>
      <Path
        d={`M${l + ROUND} ${t}H${r - ROUND}Q${r} ${t} ${r} ${t + ROUND}V${b - ROUND}Q${r} ${b} ${r - ROUND} ${b}H92Q76 ${b + 18} 46 ${height - 2}Q60 ${b + 10} 56 ${b}H${l + ROUND}Q${l} ${b} ${l} ${b - ROUND}V${t + ROUND}Q${l} ${t} ${l + ROUND} ${t}Z`}
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <G transform={`translate(${width - 76} 0)`}>
        <Rect x={-8} y={LIFT - 15} width={62} height={30} fill="#000000" />
        <Path
          d="M9 18C10 7 17 3 24 4c9 1 14 7 13 14-1.500 11-14 11-14.500 24"
          fill="none"
          stroke={color}
          strokeWidth={8}
          strokeLinecap="round"
        />
        <Circle cx={22} cy={57} r={5.5} fill={color} />
      </G>
    </>
  );
}

/** A gavel come to rest on the line the ruling hangs from. */
function Ruling({ width, height }: Size) {
  const color = CASE_COLORS.did;
  const bar = 60;
  return (
    <>
      <Rect x={0} y={bar} width={width} height={7} rx={3.5} fill={color} />
      <Rect
        x={0}
        y={height - 2}
        width={width}
        height={2}
        rx={1}
        fill={color}
        opacity={0.45}
      />
      <G transform={`translate(${width - 132} 0)`}>
        {/* the block under the head, then the head and its handle */}
        <Rect x={66} y={49} width={52} height={11} rx={4} fill={color} />
        <G transform="rotate(-14 92 34)">
          <Rect x={2} y={29} width={74} height={9} rx={4.5} fill="#FFFFFF" />
          <Rect x={74} y={13} width={36} height={39} rx={8} fill="#FFFFFF" />
          <Path d="M74 22h36M74 43h36" stroke={color} strokeWidth={5} />
        </G>
        <Path
          d="m121 42 10-6M122 54h10"
          stroke={color}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
      </G>
    </>
  );
}

/**
 * A point and what spreads from it. The line down the side is solid when a
 * court has ordered the effect and dashed while it is only possible.
 */
function Spread({ height, sure }: Size & { sure: boolean }) {
  const color = CASE_COLORS.who;
  return (
    <>
      <Circle cx={22} cy={DOT} r={7} fill={color} />
      <Circle
        cx={22}
        cy={DOT}
        r={14}
        fill="none"
        stroke={color}
        strokeWidth={2}
        opacity={0.65}
      />
      <Circle
        cx={22}
        cy={DOT}
        r={21}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        opacity={0.28}
      />
      <Path
        d={`M22 ${DOT + 29}V${height - 3}`}
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray={sure ? undefined : "8 9"}
      />
    </>
  );
}

/** A frame that starts firmly, thins to dashes and dots, and is left open. */
function Loose({ width, height }: Size) {
  const color = CASE_COLORS.open;
  const l = 1.5;
  const b = height - 9;
  const middle = Math.max(height * 0.55, ROUND * 2);
  const stop = width * 0.62;
  const line = {
    fill: "none",
    stroke: color,
    strokeWidth: 3,
    strokeLinecap: "round" as const,
  };
  return (
    <>
      <Path
        {...line}
        d={`M${width * 0.66} ${l}H${l + ROUND}Q${l} ${l} ${l} ${l + ROUND}V${middle}`}
      />
      <Path
        {...line}
        d={`M${width * 0.66 + 12} ${l}H${width - ROUND}Q${width - l} ${l} ${width - l} ${ROUND}`}
        strokeDasharray="8 10"
      />
      <Path
        {...line}
        d={`M${l} ${middle + 12}V${b - ROUND}Q${l} ${b} ${l + ROUND} ${b}`}
        strokeDasharray="8 10"
      />
      <Path
        {...line}
        d={`M${l + ROUND + 12} ${b}H${stop - 16}`}
        strokeDasharray="0.1 11"
        strokeWidth={4}
      />
      <Circle {...line} cx={stop} cy={b} r={7} />
    </>
  );
}

export function CaseFrame({
  shape,
  sure = false,
  children,
}: PropsWithChildren<{ shape: CaseShape; sure?: boolean }>) {
  const [size, setSize] = useState<Size | null>(null);
  return (
    <View
      style={s[shape]}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setSize({ width, height });
      }}
    >
      {size ? (
        <Svg
          width={size.width}
          height={size.height}
          style={s.drawing}
          pointerEvents="none"
          accessible={false}
        >
          {shape === "asked" ? <Bubble {...size} /> : null}
          {shape === "did" ? <Ruling {...size} /> : null}
          {shape === "who" ? <Spread {...size} sure={sure} /> : null}
          {shape === "open" ? <Loose {...size} /> : null}
        </Svg>
      ) : null}
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  drawing: { position: "absolute", top: 0, left: 0, overflow: "visible" },
  asked: {
    gap: 8,
    paddingTop: LIFT + 22,
    paddingHorizontal: 22,
    paddingBottom: TAIL + 18,
  },
  did: { gap: 8, paddingTop: 86, paddingBottom: 18 },
  who: { gap: 8, paddingTop: DOT - 15, paddingLeft: 48 },
  open: { gap: 8, paddingTop: 24, paddingHorizontal: 22, paddingBottom: 34 },
});
