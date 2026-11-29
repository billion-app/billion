/**
 * What happens at each step from idea to law, drawn to sit inside the ring:
 * a thought on paper, a small table, the two chambers with every seat, and a
 * signature under a seal.
 */
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, G, Path, Rect, Text as SvgText } from "react-native-svg";

import { accent } from "~/design/accent";
import { hemicycle } from "~/utils/hemicycle";

const BOX = "0 0 200 200";
const GOLD = accent.main;

function Paper({ x, y, tilt }: { x: number; y: number; tilt: number }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <Path
        d="M-34-44h50l18 18v70q0 4-4 4h-64q-4 0-4-4v-84q0-4 4-4z"
        fill="#FBF6E9"
      />
      <Path d="M16-44v14q0 4 4 4h14z" fill="#D8CDAF" />
      <Rect x={-26} y={-30} width={32} height={6} rx={3} fill="#3A3325" />
      <G fill="#BDB295">
        {[-14, -4, 6, 16].map((line, index) => (
          <Rect
            key={line}
            x={-26}
            y={line}
            width={index === 3 ? 30 : 50}
            height={4}
            rx={2}
          />
        ))}
      </G>
    </G>
  );
}

/** A thought, written down. */
function Idea() {
  return (
    <Svg width="100%" height="100%" viewBox={BOX}>
      <Circle cx={100} cy={100} r={100} fill="#3B2B14" />
      <Circle cx={128} cy={62} r={40} fill={GOLD} opacity={0.16} />
      <Circle cx={128} cy={62} r={29} fill={GOLD} opacity={0.2} />
      <Paper x={82} y={126} tilt={-8} />
      {/* the bulb */}
      <Path
        d="M128 40c-12 0-20 9-20 19 0 8 5 11 8 17h24c3-6 8-9 8-17 0-10-8-19-20-19z"
        fill={accent.bright}
      />
      <Path
        d="M128 40c12 0 20 9 20 19 0 8-5 11-8 17h-8c8-12 9-27-4-36z"
        fill={GOLD}
      />
      <G fill="#D3D0CA">
        <Rect x={117} y={78} width={22} height={5} rx={2} />
        <Rect x={120} y={85} width={16} height={5} rx={2.5} />
      </G>
      <Path
        d="M122 62q6 10 6 14 0-4 6-14"
        fill="none"
        stroke={accent.deep}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M128 24v8M96 38l7 6M160 38l-7 6M90 62h9M166 62h-9"
        stroke={GOLD}
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      {/* the pencil */}
      <G transform="translate(136 140) rotate(38)">
        <Rect x={-6} y={-38} width={12} height={56} fill={accent.partner} />
        <Rect x={0} y={-38} width={6} height={56} fill={accent.partnerDeep} />
        <Rect x={-6} y={-46} width={12} height={9} rx={3} fill="#FF7A8A" />
        <Path d="M-6 18h12L0 32z" fill="#F0C9A0" />
        <Path d="M-2 27h4l-2 5z" fill="#3A3325" />
      </G>
    </Svg>
  );
}

const CHAIRS = 9;

/** A few people round one table. */
function Committee() {
  return (
    <Svg width="100%" height="100%" viewBox={BOX}>
      <Circle cx={100} cy={100} r={100} fill="#43241A" />
      <Circle cx={100} cy={102} r={60} fill="#7A5232" />
      <Circle cx={100} cy={100} r={56} fill="#A97245" />
      <Circle
        cx={100}
        cy={100}
        r={43}
        fill="none"
        stroke="#BF8856"
        strokeWidth={3}
      />
      <Paper x={101} y={102} tilt={7} />
      {Array.from({ length: CHAIRS }, (_, index) => {
        const turn = (index / CHAIRS) * Math.PI * 2 - Math.PI / 2;
        const x = 100 + 77 * Math.cos(turn);
        const y = 100 + 77 * Math.sin(turn);
        const shirt = ["#FF7A72", "#30D158", accent.partner][index % 3];
        return (
          <G
            key={index}
            transform={`translate(${x} ${y}) rotate(${(turn * 180) / Math.PI + 90})`}
          >
            {/* shoulders and head, seen from above */}
            <Rect x={-15} y={-9} width={30} height={20} rx={10} fill={shirt} />
            <Circle cx={0} cy={3} r={8.5} fill="#F0D2B0" />
            <Path
              d="M-8.500 3a8.500 8.500 0 0 1 17 0q-8-5-17 0z"
              fill="#4A3328"
            />
          </G>
        );
      })}
    </Svg>
  );
}

const WEDGES = 8;

function dots(seats: { x: number; y: number }[], radius: number) {
  return seats
    .map(
      ({ x, y }) =>
        `M${(x - radius).toFixed(2)} ${y.toFixed(2)}a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0z`,
    )
    .join("");
}

function Wedge({ path, index }: { path: string; index: number }) {
  const reduce = useReducedMotion();
  const lit = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    lit.value = withDelay(220 + index * 110, withTiming(1, { duration: 260 }));
  }, [index, lit, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: lit.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox={BOX}>
        <Path d={path} fill={GOLD} />
      </Svg>
    </Animated.View>
  );
}

/** One chamber with every seat in it, lighting up across the room. */
function Chamber({
  seats,
  rows,
  dot,
  back,
}: {
  seats: number;
  rows: number;
  dot: number;
  back: string;
}) {
  const all = hemicycle({
    seats,
    rows,
    inner: seats > 200 ? 36 : 44,
    outer: 86,
    centre: { x: 100, y: 124 },
  });
  const each = Math.ceil(all.length / WEDGES);
  return (
    <>
      <Svg width="100%" height="100%" viewBox={BOX}>
        <Circle cx={100} cy={100} r={100} fill={back} />
        <Path d={dots(all, dot)} fill="#FFFFFF" opacity={0.2} />
        <SvgText
          x={100}
          y={126}
          fontSize={30}
          fontWeight="900"
          textAnchor="middle"
          fill="#FFFFFF"
        >
          {seats}
        </SvgText>
        {/* the desk the room faces */}
        <Rect x={66} y={142} width={68} height={9} rx={3} fill="#B07B4C" />
        <Rect x={74} y={151} width={52} height={22} rx={3} fill="#8A5A33" />
        <Circle cx={100} cy={162} r={6} fill={GOLD} />
      </Svg>
      {Array.from({ length: WEDGES }, (_, index) => (
        <Wedge
          key={index}
          index={index}
          path={dots(all.slice(index * each, (index + 1) * each), dot)}
        />
      ))}
    </>
  );
}

/** A name signed under a seal. */
function Signed() {
  return (
    <Svg width="100%" height="100%" viewBox={BOX}>
      <Circle cx={100} cy={100} r={100} fill="#303030" />
      <Circle cx={100} cy={92} r={74} fill={GOLD} opacity={0.1} />
      <Path
        d="M48 32q0-6 6-6h92q6 0 6 6v138q0 6-6 6H54q-6 0-6-6z"
        fill="#FBF6E9"
      />
      <Rect x={70} y={40} width={60} height={9} rx={4.5} fill="#3A3325" />
      <G fill="#BDB295">
        {[62, 74, 86, 98].map((y, index) => (
          <Rect
            key={y}
            x={62}
            y={y}
            width={index === 3 ? 48 : 76}
            height={5}
            rx={2.5}
          />
        ))}
      </G>
      <Path
        d="M62 140q8-24 14-8t4 10q6-26 14-8t12-2q4-6 8 2t14-6"
        fill="none"
        stroke="#2B241C"
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      <Rect x={62} y={149} width={62} height={2} rx={1} fill="#8F846A" />
      {/* the seal and its ribbons */}
      <Path d="M130 132l-10 42 11-7 8 11 5-40z" fill="#E5493F" />
      <Path d="M150 132l12 40-12-5-7 12-6-42z" fill="#C23A31" />
      <Path
        d="M141 104l7 6 9-2 3 9 9 4-3 9 5 8-8 5v10l-10 1-5 8-8-5-9 4-5-8-10-1 1-10-7-6 6-8-3-9 9-4 2-9 9 2z"
        fill={GOLD}
      />
      <Circle cx={142} cy={130} r={15} fill={accent.mid} />
      <Path
        d="m134 130 6 6 11-12"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* the pen */}
      <G transform="translate(56 128) rotate(-34)">
        <Path d="M-6-60q6-8 12 0v50H-6z" fill="#262626" />
        <Rect x={-6} y={-14} width={12} height={6} fill={GOLD} />
        <Path d="M-5-8h10L0 12z" fill={accent.mid} />
      </G>
    </Svg>
  );
}

export function LawScene({ stage, size }: { stage: number; size: number }) {
  return (
    <View style={{ width: size, height: size }}>
      {stage === 0 ? <Idea /> : null}
      {stage === 1 ? <Committee /> : null}
      {stage === 2 ? (
        <Chamber key="house" seats={435} rows={11} dot={1.9} back="#22401F" />
      ) : null}
      {stage === 3 ? (
        <Chamber key="senate" seats={100} rows={4} dot={3.9} back="#4E1F1C" />
      ) : null}
      {stage === 4 ? <Signed /> : null}
    </View>
  );
}
