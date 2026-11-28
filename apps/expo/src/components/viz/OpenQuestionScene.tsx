/**
 * A page with holes in it, and a magnifying glass going from one to the next:
 * the places where the bill's text leaves something unsaid. One hole for each
 * open question, up to three.
 */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import { accent } from "~/design/accent";
import { useScene } from "~/hooks/useScene";
import { DigestPalette as P } from "~/styles";

const PAGE = { width: 210, height: 226 } as const;
const LENS = { x: 48, y: 48 } as const;
const HOLES = [
  { x: 34, y: 62, width: 92 },
  { x: 86, y: 118, width: 96 },
  { x: 30, y: 172, width: 108 },
] as const;
const RULES = [44, 92, 104, 148, 160, 200];

function Page({ holes }: { holes: number }) {
  return (
    <Svg width={PAGE.width} height={PAGE.height}>
      <Path
        d="M16 12h160l30 30v178a6 6 0 0 1-6 6H16z"
        fill="#000000"
        opacity={0.6}
      />
      <Path
        d="M6 8a6 6 0 0 1 6-6h160l30 30v178a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6z"
        fill="#FBF6E9"
      />
      <Path d="M172 2v24a6 6 0 0 0 6 6h24z" fill="#D8CDAF" />
      <Rect x={24} y={20} width={92} height={9} rx={4.5} fill="#2F2A20" />
      <G fill="#BDB295">
        {RULES.map((y, index) => (
          <Rect
            key={y}
            x={24}
            y={y}
            width={index % 2 ? 128 : 160}
            height={5}
            rx={2.5}
          />
        ))}
      </G>
      {HOLES.map((hole, index) => (
        <Rect
          key={hole.y}
          x={hole.x}
          y={hole.y - 11}
          width={hole.width}
          height={22}
          rx={7}
          fill={index < holes ? "#1A1813" : "none"}
          opacity={index < holes ? 0.9 : 0}
          stroke={P.spark}
          strokeWidth={2}
          strokeDasharray="5 5"
        />
      ))}
    </Svg>
  );
}

function Glass() {
  return (
    <Svg width={132} height={142} viewBox="0 0 132 142">
      <G rotation={-45} origin="48, 48">
        <Rect x={41} y={84} width={14} height={16} rx={3} fill={accent.mid} />
        <Rect x={39} y={97} width={18} height={52} rx={9} fill="#8A5A33" />
        <Rect x={48} y={99} width={9} height={48} rx={4.5} fill="#673F20" />
        <Rect x={42} y={104} width={3} height={34} rx={1.5} fill="#C08C60" />
      </G>
      <Circle cx={48} cy={48} r={40} fill="#FFFFFF" opacity={0.16} />
      <Circle
        cx={48}
        cy={48}
        r={41}
        fill="none"
        stroke={accent.deep}
        strokeWidth={10}
      />
      <Circle
        cx={47}
        cy={47}
        r={41}
        fill="none"
        stroke={accent.main}
        strokeWidth={6}
      />
      <Path
        d="M20 36c4-12 13-19 24-21"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={5}
        strokeLinecap="round"
        opacity={0.8}
      />
    </Svg>
  );
}

export function OpenQuestionScene({ count }: { count: number }) {
  const holes = Math.max(1, Math.min(count, HOLES.length));
  const [width, setWidth] = useState(0);
  const { ref, enter, loop } = useScene({
    duration: holes * 2100,
    stillAt: 0.7 / holes,
  });
  const left = (width - PAGE.width) / 2;

  // Travel to each hole, then rest on it. The loop starts at the last one.
  const times: number[] = [0];
  const xs: number[] = [];
  const ys: number[] = [];
  const place = (index: number) => {
    const hole = HOLES[index] ?? HOLES[0];
    return {
      x: left + hole.x + hole.width / 2 - LENS.x,
      y: hole.y - LENS.y,
    };
  };
  const last = place(holes - 1);
  xs.push(last.x);
  ys.push(last.y);
  for (let index = 0; index < holes; index++) {
    const here = place(index);
    times.push((index + 0.34) / holes, (index + 1) / holes);
    xs.push(here.x, here.x);
    ys.push(here.y, here.y);
  }

  const glass = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(loop.value, times, xs) },
      { translateY: interpolate(loop.value, times, ys) },
    ],
  }));
  const found = useAnimatedStyle(() => {
    const within = (loop.value * holes) % 1;
    return {
      transform: [
        {
          scale: interpolate(
            within,
            [0, 0.3, 0.44, 0.54, 0.9, 1],
            [0, 0, 1.25, 1, 1, 0],
          ),
        },
      ],
    };
  });
  const arrive = useAnimatedStyle(() => ({
    opacity: Math.min(enter.value * 1.6, 1),
    transform: [
      { translateY: (1 - enter.value) * 40 },
      { rotate: `${-4 - (1 - enter.value) * 14}deg` },
    ],
  }));

  return (
    <View
      ref={ref}
      collapsable={false}
      style={s.scene}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {width > 0 ? (
        <>
          <Animated.View style={[s.page, { left }, arrive]}>
            <Page holes={holes} />
          </Animated.View>
          <Animated.View style={[s.glass, glass]}>
            <Glass />
            <Animated.View style={[s.found, found]}>
              <Svg width={40} height={52} viewBox="0 0 40 52">
                <Path
                  d="M8 15C9 6 15 3 21 4c8 1 13 6 12 13-1 10-13 9-13 20"
                  fill="none"
                  stroke={accent.main}
                  strokeWidth={8}
                  strokeLinecap="round"
                />
                <Circle cx={20} cy={47} r={5} fill={accent.main} />
              </Svg>
            </Animated.View>
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  scene: { height: PAGE.height + 24, marginBottom: 8 },
  page: { position: "absolute", top: 4 },
  glass: { position: "absolute", top: 4, left: 0 },
  found: {
    position: "absolute",
    left: LENS.x - 20,
    top: LENS.y - 26,
  },
});
