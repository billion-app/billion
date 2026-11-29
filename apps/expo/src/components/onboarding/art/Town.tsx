/**
 * The town the onboarding is told through. The dome on the hill is where
 * decisions are made; everything below is a part of life they reach. A reader's
 * topics decide which parts are standing.
 *
 * Drawn flat with one light from the left, on a 360 by 300 grid. Each part is
 * its own layer so it can rise into place from its own footing.
 */
import type { ReactNode } from "react";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import type { Sector } from "~/utils/onboarding-store";
import { accent } from "~/design/accent";

export const TOWN = { width: 360, height: 300 } as const;

/** Turns a drawing's colours into one pale silhouette while it is unpicked. */
type Paint = (color: string) => string;

const GOLD = accent.main;
const LIT = accent.bright;

interface LayerProps {
  /** The footing the part grows from, in grid units. */
  origin: [number, number];
  state?: "on" | "ghost" | "off";
  /** Rises into place when it appears. */
  rises?: boolean;
  children: (paint: Paint) => ReactNode;
}

/**
 * Each state is drawn as a fresh view: changing a live animated layer's
 * opacity left it blank on iOS.
 */
function Layer(props: LayerProps) {
  return <Part key={props.state} {...props} />;
}

function Part({ origin, state = "on", rises, children }: LayerProps) {
  const reduce = useReducedMotion();
  const pops = !!rises && state === "on" && !reduce;
  const rise = useSharedValue(pops ? 0.55 : 1);
  useEffect(() => {
    if (pops) rise.value = withSpring(1, { damping: 8, stiffness: 160 });
  }, [pops, rise]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: rise.value }],
  }));
  if (state === "off") return null;
  const ghost = state === "ghost";
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          transformOrigin: `${Math.round((origin[0] / TOWN.width) * 100)}% ${Math.round((origin[1] / TOWN.height) * 100)}%`,
          opacity: ghost ? 0.13 : 1,
        },
        style,
      ]}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${TOWN.width} ${TOWN.height}`}
      >
        {children(ghost ? () => "#FFFFFF" : (color) => color)}
      </Svg>
    </Animated.View>
  );
}

function Sheet({ children }: { children: ReactNode }) {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      viewBox={`0 0 ${TOWN.width} ${TOWN.height}`}
    >
      {children}
    </Svg>
  );
}

const STARS = [
  [22, 24],
  [70, 44],
  [112, 16],
  [252, 28],
  [292, 14],
  [338, 40],
  [226, 62],
  [128, 66],
] as const;

/** Where each dotted line from the dome ends. */
const REACHES = [
  "M158 86Q96 66 58 82",
  "M202 86Q258 62 306 66",
  "M150 112Q86 116 64 150",
  "M210 112Q296 118 328 168",
  "M180 134Q214 150 184 170",
] as const;

function Reach({ d, index }: { d: string; index: number }) {
  const reduce = useReducedMotion();
  const shown = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    shown.value = withDelay(
      500 + index * 260,
      withTiming(1, { duration: 420 }),
    );
  }, [index, reduce, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));
  const end = /([\d.]+) ([\d.]+)$/u.exec(d);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Sheet>
        <Path
          d={d}
          fill="none"
          stroke={GOLD}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray="0.5 8"
        />
        <Circle cx={end?.[1]} cy={end?.[2]} r={5} fill={GOLD} />
        <Circle
          cx={end?.[1]}
          cy={end?.[2]}
          r={9}
          fill="none"
          stroke={GOLD}
          strokeWidth={1.5}
          opacity={0.45}
        />
      </Sheet>
    </Animated.View>
  );
}

export function Town({
  width,
  picks,
  others = "off",
  linked = false,
}: {
  width: number;
  /** The parts of life that are standing; all of them when left out. */
  picks?: readonly Sector[];
  /** How the parts not picked appear. */
  others?: "ghost" | "off";
  /** Draws a line from the dome to each part it reaches. */
  linked?: boolean;
}) {
  const rises = others === "ghost";
  const is = (sector: Sector) =>
    !picks || picks.includes(sector) ? "on" : others;
  return (
    <View
      style={{ width, height: (width * TOWN.height) / TOWN.width }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Sheet>
        <Circle cx={180} cy={92} r={74} fill={GOLD} opacity={0.1} />
        <Circle cx={180} cy={92} r={58} fill={GOLD} opacity={0.12} />
        {STARS.map(([x, y], index) => (
          <Circle
            key={x}
            cx={x}
            cy={y}
            r={index % 3 === 0 ? 2.2 : 1.4}
            fill={accent.pale}
            opacity={0.8}
          />
        ))}
        {/* the far hill */}
        <Path
          d="M0 164C40 134 84 140 120 130c36-12 84-12 122 2 38 12 82 0 118 8v70H0z"
          fill="#22301A"
        />
      </Sheet>

      {/* the dome where decisions are made */}
      <Sheet>
        <Path d="M178.500 36h3v9h-3z" fill={accent.mid} />
        <Circle cx={180} cy={35} r={3} fill={accent.mid} />
        <Path d="M172 56c0-8 4-11 8-11s8 3 8 11z" fill={accent.mid} />
        <Path d="M173 56h14v10h-14z" fill="#EDE5D2" />
        <Path d="M156 96c0-22 9-32 24-32s24 10 24 32z" fill="#EDE5D2" />
        <Path
          d="M180 64c15 0 24 10 24 32h-12c0-18-4-28-12-32z"
          fill="#D5C9AD"
        />
        <Path d="M153 95h54v5h-54z" fill="#FBF7EE" />
        <Path d="M157 100h46v14h-46z" fill="#E5DCC6" />
        <G fill={LIT}>
          {[161, 170, 179, 188, 197].map((x) => (
            <Rect key={x} x={x - 1} y={103} width={4} height={9} rx={2} />
          ))}
        </G>
        <Path d="M122 116h116v22H122z" fill="#EDE5D2" />
        <Path d="M214 116h24v22h-24z" fill="#D5C9AD" />
        <Path d="M119 112h122v5H119z" fill="#FBF7EE" />
        <G fill={LIT}>
          {[128, 139, 150, 207, 218, 228].map((x) => (
            <Rect key={x} x={x} y={122} width={5} height={10} rx={2.5} />
          ))}
        </G>
        <Path d="M160 117l20-9 20 9z" fill="#FBF7EE" />
        <Path d="M162 117h36v21h-36z" fill="#9C8E6D" />
        <G fill="#FBF7EE">
          {[164, 172, 180, 188, 193].map((x) => (
            <Rect key={x} x={x} y={118} width={3.5} height={20} />
          ))}
        </G>
        <Path d="M116 137h128v5H116z" fill="#BCAE8E" />
      </Sheet>

      {/* energy */}
      <Layer origin={[56, 156]} state={is("energy")} rises={rises}>
        {(p) => (
          <>
            <Path d="M54.500 80h3l3 74h-9z" fill={p("#EDEBE7")} />
            <Path
              d="M56 80 51 44q6-3 8 1zM56 80l32 17q-1 6-6 5zM56 80 26 99q-4-4-1-8z"
              fill={p("#FFFFFF")}
            />
            <Circle cx={56} cy={80} r={4.5} fill={p(accent.main)} />
            <Path d="M95 106h2.400l2 44h-6.400z" fill={p("#D3D0CA")} />
            <Path
              d="M96 106 93 84q4-2 5 1zM96 106l19 10q-1 4-4 3zM96 106l-18 12q-3-3-1-5z"
              fill={p("#EDEBE7")}
            />
            <Circle cx={96} cy={106} r={3} fill={p(accent.main)} />
          </>
        )}
      </Layer>

      {/* technology */}
      <Layer origin={[308, 150]} state={is("technology")} rises={rises}>
        {(p) => (
          <>
            <Path
              d="m306 66-18 84h5l15-68 15 68h5l-18-84z"
              fill={p("#D3D0CA")}
            />
            <Path
              d="M299 105h18M294 128h28M300 105l16 23M316 105l-16 23"
              stroke={p("#D3D0CA")}
              strokeWidth={2.5}
            />
            <Circle cx={308} cy={64} r={6} fill={p("#FF7A72")} />
            <Path
              d="M294 50q-9 14 0 28M322 50q9 14 0 28M284 42q-15 22 0 44M332 42q15 22 0 44"
              fill="none"
              stroke={p("#FF9AB8")}
              strokeWidth={3.5}
              strokeLinecap="round"
            />
          </>
        )}
      </Layer>

      <Sheet>
        {/* the near ground */}
        <Path
          d="M0 188c46-22 96-12 140-6 52 8 98-14 148-12 30 1 52 8 72 12v98q-176 36-360 0z"
          fill="#2F5527"
        />
        <Path
          d="M0 214c60-12 130 4 190 2 70-3 120-20 170-8v72q-176 36-360 0z"
          fill="#25461F"
        />
      </Sheet>

      {/* health */}
      <Layer origin={[62, 226]} state={is("healthcare")} rises={rises}>
        {(p) => (
          <>
            <Rect
              x={24}
              y={170}
              width={78}
              height={56}
              rx={3}
              fill={p("#F4F6F8")}
            />
            <Rect x={82} y={170} width={20} height={56} fill={p("#DDDAD4")} />
            <Rect
              x={40}
              y={154}
              width={44}
              height={20}
              rx={3}
              fill={p("#F4F6F8")}
            />
            <Path d="M58 157h8v5h5v8h-5v5h-8v-5h-5v-8h5z" fill={p("#FF5A52")} />
            <G fill={p(LIT)}>
              {[32, 46, 70, 86].map((x) => (
                <Rect key={x} x={x} y={182} width={9} height={11} rx={1.5} />
              ))}
              {[32, 86].map((x) => (
                <Rect key={x} x={x} y={202} width={9} height={11} rx={1.5} />
              ))}
            </G>
            <Path d="M52 226v-20q0-4 4-4h12q4 0 4 4v20z" fill={p("#FF7A72")} />
            <Rect
              x={47}
              y={198}
              width={30}
              height={5}
              rx={2}
              fill={p("#FF5A52")}
            />
          </>
        )}
      </Layer>

      {/* safety and defense */}
      <Layer origin={[180, 222]} state={is("defense")} rises={rises}>
        {(p) => (
          <>
            <Path d="M214 140h2.500v52H214z" fill={p("#D3D0CA")} />
            <Path
              d="M216.500 142q9-4 15 0t12 1v16q-6 3-12-1t-15 1z"
              fill={p("#FF7A72")}
            />
            <Rect
              x={146}
              y={184}
              width={68}
              height={38}
              rx={2}
              fill={p("#D2553F")}
            />
            <Rect x={196} y={184} width={18} height={38} fill={p("#B0422F")} />
            <Path d="M141 186l39-20 39 20z" fill={p("#EDE5D2")} />
            <Path d="M180 171l8 3q0 9-8 13-8-4-8-13z" fill={p(GOLD)} />
            <Path d="M164 222v-22q0-3 3-3h26q3 0 3 3v22z" fill={p("#F4F6F8")} />
            <Path
              d="M164 204h32M164 211h32"
              stroke={p("#CBC8C2")}
              strokeWidth={2}
            />
            <G fill={p(LIT)}>
              <Rect x={151} y={196} width={8} height={11} rx={1.5} />
              <Rect x={201} y={196} width={8} height={11} rx={1.5} />
            </G>
          </>
        )}
      </Layer>

      {/* jobs and money */}
      <Layer origin={[296, 226]} state={is("fiscal")} rises={rises}>
        {(p) => (
          <>
            <Rect
              x={256}
              y={176}
              width={82}
              height={50}
              rx={3}
              fill={p("#EDE5D2")}
            />
            <Rect x={318} y={176} width={20} height={50} fill={p("#D5C9AD")} />
            <Rect
              x={270}
              y={163}
              width={54}
              height={16}
              rx={3}
              fill={p("#C4551F")}
            />
            <Circle cx={297} cy={163} r={11} fill={p(GOLD)} />
            <Path
              d="M300 159q-7-3-7 1t4 4 4 4-8 1M297 156v14"
              fill="none"
              stroke={p(accent.deep)}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
            <Path
              d="M254 188h86l-3 10q-5 6-11 0-5 6-11 0-5 6-11 0-5 6-11 0-5 6-11 0-5 6-11 0-5 6-11 0-4 5-8-2z"
              fill={p(accent.partner)}
            />
            <G fill={p("#FFFFFF")} opacity={0.75}>
              {[268, 290, 312].map((x) => (
                <Path key={x} d={`M${x} 188h11v10q-5 4-11 0z`} />
              ))}
            </G>
            <Rect x={264} y={204} width={30} height={18} rx={2} fill={p(LIT)} />
            <Path d="M302 226v-22h20v22z" fill={p("#8C3A12")} />
          </>
        )}
      </Layer>

      {/* roads and transit */}
      <Layer origin={[180, 262]} state={is("infrastructure")} rises={rises}>
        {(p) => (
          <>
            <Path
              d="M0 244c70-12 140 8 210 4 62-4 108-18 150-12v26c-48-6-90 10-152 14-72 4-138-16-208-4z"
              fill={p("#47433E")}
            />
            <Path
              d="M4 258c66-10 136 8 206 5 62-3 106-17 146-13"
              fill="none"
              stroke={p(GOLD)}
              strokeWidth={2.5}
              strokeDasharray="12 10"
            />
            <Rect
              x={96}
              y={226}
              width={76}
              height={34}
              rx={9}
              fill={p(accent.partner)}
            />
            <Path
              d="M96 247h76v4q0 9-9 9h-58q-9 0-9-9z"
              fill={p(accent.partnerDeep)}
            />
            <G fill={p(accent.pale)}>
              {[103, 118, 133].map((x) => (
                <Rect key={x} x={x} y={232} width={12} height={12} rx={2.5} />
              ))}
              <Path d="M150 232h14q3 0 4 4l2 8h-20z" />
            </G>
            <G fill={p("#181715")}>
              <Circle cx={114} cy={261} r={7.5} />
              <Circle cx={154} cy={261} r={7.5} />
            </G>
            <G fill={p("#D3D0CA")}>
              <Circle cx={114} cy={261} r={3} />
              <Circle cx={154} cy={261} r={3} />
            </G>
          </>
        )}
      </Layer>

      <Sheet>
        {[
          [18, 232, 1],
          [44, 272, 1.1],
          [232, 272, 1],
          [336, 264, 1.2],
          [126, 192, 0.7],
          [236, 190, 0.8],
        ].map(([x = 0, y = 0, size = 1]) => (
          <G key={x} transform={`translate(${x} ${y}) scale(${size})`}>
            <Rect
              x={-1.5}
              y={4}
              width={3}
              height={14}
              rx={1.5}
              fill="#7A5A3C"
            />
            <Circle cx={0} cy={0} r={11} fill="#5E9E3A" />
            <Path d="M0-11a11 11 0 0 1 0 22c6-5 8-16 0-22z" fill="#477C2A" />
          </G>
        ))}
      </Sheet>

      {linked
        ? REACHES.map((d, index) => <Reach key={d} d={d} index={index} />)
        : null}
    </View>
  );
}
