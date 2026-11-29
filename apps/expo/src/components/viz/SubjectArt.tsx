/**
 * The ready-made drawings for records without a picture of their own, one per
 * subject in the shared visual library. Flat shapes on a 100-point grid, one
 * light from the left, warm colours and no blue.
 *
 * The record's id picks one of three backdrops, so two records on the same
 * subject do not look like the same card.
 */
import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import type { VisualKey } from "@acme/validators";

import { accent } from "~/design/accent";

const CREAM = "#F3ECDA";
const SHADE = "#D6CBAE";
const GOLD = accent.main;
const ORANGE = accent.partner;
const RUST = "#D2553F";
const DEEP = "#A83F2D";
const LEAF = "#5E9E3A";
const MOSS = "#3F7528";
const PINK = "#F49AC1";
const WOOD = "#9A6B43";
const BARK = "#6E4A2C";
const COAL = "#26231F";
const STONE = "#B9B4AA";

const BACKDROPS: Record<VisualKey, readonly [string, string, string]> = {
  health: ["#3A1F1C", "#4A2A1E", "#33241C"],
  housing: ["#2F3A22", "#3C2E1D", "#28331F"],
  wildfire: ["#3B2416", "#44201A", "#33291A"],
  water: ["#1F3A2E", "#25392A", "#1D332F"],
  energy: ["#39311A", "#2E3820", "#3F2C18"],
  transport: ["#332B22", "#3A2A1A", "#2C3022"],
  schools: ["#3F2A1A", "#372F19", "#40231C"],
  work: ["#3A2E16", "#40261A", "#322E23"],
  money: ["#233522", "#30361B", "#37301A"],
  courts: ["#34282E", "#3B2C20", "#2F2B26"],
  safety: ["#40221C", "#382A1A", "#30262A"],
  prisons: ["#2E2B27", "#36302A", "#28261F"],
  technology: ["#3A2233", "#2C2E24", "#3B2A24"],
  nature: ["#1F3828", "#2B3A1F", "#213430"],
  farming: ["#3A341A", "#2F3A1E", "#42301A"],
  voting: ["#3D2A20", "#33301E", "#38222A"],
  borders: ["#2B3326", "#3B2B1E", "#332932"],
  military: ["#2E331C", "#3A2C1C", "#342424"],
  families: ["#42222A", "#40291C", "#33261F"],
  town: ["#2C3523", "#38301F", "#33292A"],
};

const ground = <Path d="M8 82q42-6 84 0v4q-42 5-84 0z" fill="#00000055" />;

const ART: Record<VisualKey, ReactNode> = {
  health: (
    <>
      {ground}
      <Rect x={22} y={42} width={56} height={40} rx={2} fill={CREAM} />
      <Rect x={62} y={42} width={16} height={40} fill={SHADE} />
      <Rect x={34} y={24} width={32} height={22} rx={3} fill={CREAM} />
      <Path d="M46 27h8v5h5v8h-5v5h-8v-5h-5v-8h5z" fill="#FF5A52" />
      <Rect x={43} y={62} width={14} height={20} rx={2} fill={RUST} />
      <G fill={GOLD}>
        <Rect x={28} y={52} width={9} height={9} rx={1.5} />
        <Rect x={63} y={52} width={9} height={9} rx={1.5} />
      </G>
    </>
  ),
  housing: (
    <>
      {ground}
      <Path d="M14 52 34 34l20 18v30H14z" fill={CREAM} />
      <Path d="M10 53 34 31l24 22-4 4-20-18-20 18z" fill={RUST} />
      <Rect x={28} y={62} width={12} height={20} rx={1.5} fill={WOOD} />
      <Path d="M52 62 68 48l18 14v20H52z" fill={SHADE} />
      <Path d="M48 63 68 45l22 18-4 4-18-15-16 15z" fill={DEEP} />
      <Rect x={61} y={64} width={10} height={9} rx={1.5} fill={GOLD} />
      <Circle cx={70} cy={22} r={8} fill="none" stroke={GOLD} strokeWidth={4} />
      <Path
        d="M64 27 52 39m2-2 5 5m-1-9 5 5"
        stroke={GOLD}
        strokeWidth={4}
        strokeLinecap="round"
      />
    </>
  ),
  wildfire: (
    <>
      <Path d="M0 72q26-20 50-8t50-6v42H0z" fill={MOSS} />
      <G fill={BARK}>
        <Path d="M18 66 12 78h12zM18 56l-6 14h12zM82 62l-6 14h12zM82 52l-6 14h12z" />
      </G>
      <Path
        d="M50 14c2 16 20 20 20 40a20 20 0 0 1-40 0c0-10 6-14 8-22 6 4 8 8 8 12 4-8 6-18 4-30z"
        fill={RUST}
      />
      <Path
        d="M52 38c0 10 11 12 11 24a13 13 0 0 1-26 0c0-8 6-10 7-16 3 2 5 5 5 8 3-4 4-9 3-16z"
        fill={ORANGE}
      />
      <Path d="M50 56c1 6 7 8 7 14a7 7 0 0 1-14 0c0-5 4-7 7-14z" fill={GOLD} />
      <Path d="M0 86q30-8 52-2t48-4v20H0z" fill="#2C4F1E" />
    </>
  ),
  water: (
    <>
      <Path d="M24 22h28q14 0 14 14v8H54v-6q0-4-4-4H24z" fill={STONE} />
      <Rect x={18} y={18} width={10} height={22} rx={3} fill={CREAM} />
      <Path
        d="M34 22v-8m-9 0h18"
        stroke={GOLD}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <Path
        d="M60 49c5 8 9 12 9 17a9 9 0 0 1-18 0c0-5 4-9 9-17z"
        fill="#8FD6B4"
      />
      <Path d="M0 78q12-8 25 0t25 0 25 0 25 0v22H0z" fill="#3F8F74" />
      <Path d="M0 88q12-7 25 0t25 0 25 0 25 0v12H0z" fill="#2C6E58" />
    </>
  ),
  energy: (
    <>
      {ground}
      <Path d="M31 40h4l4 42H27z" fill={CREAM} />
      <Path
        d="M33 40 29 12q5-3 8 1zM33 40l25 13q-1 5-5 4zM33 40 9 55q-4-3-1-7z"
        fill="#FFFFFF"
      />
      <Circle cx={33} cy={40} r={4} fill={ORANGE} />
      <Path
        d="m70 34-12 48h4l10-36 10 36h4l-12-48zM63 46h18M66 62h14"
        stroke={STONE}
        strokeWidth={3}
        fill="none"
      />
      <Path d="M74 8 62 28h9l-5 16 18-24h-10l6-12z" fill={GOLD} />
    </>
  ),
  transport: (
    <>
      <Path d="M0 74q50-8 100 0v18q-50-6-100 0z" fill="#4A443C" />
      <Path
        d="M4 84q46-6 92 0"
        stroke={GOLD}
        strokeWidth={2.5}
        strokeDasharray="9 8"
        fill="none"
      />
      <Rect x={16} y={34} width={68} height={38} rx={10} fill={ORANGE} />
      <Path d="M16 56h68v8q0 8-8 8H24q-8 0-8-8z" fill={accent.partnerDeep} />
      <G fill={accent.pale}>
        <Rect x={23} y={41} width={13} height={13} rx={3} />
        <Rect x={40} y={41} width={13} height={13} rx={3} />
        <Path d="M58 41h14q4 0 5 4l2 9H58z" />
      </G>
      <G fill={COAL}>
        <Circle cx={32} cy={73} r={8} />
        <Circle cx={69} cy={73} r={8} />
      </G>
      <G fill={STONE}>
        <Circle cx={32} cy={73} r={3} />
        <Circle cx={69} cy={73} r={3} />
      </G>
    </>
  ),
  schools: (
    <>
      {ground}
      <Rect x={18} y={46} width={64} height={36} rx={2} fill={RUST} />
      <Rect x={64} y={46} width={18} height={36} fill={DEEP} />
      <Path d="M30 47 50 28l20 19z" fill={CREAM} />
      <Rect x={42} y={16} width={16} height={18} rx={2} fill={CREAM} />
      <Path d="M40 17 50 8l10 9z" fill={DEEP} />
      <Path d="M46 28c0-6 8-6 8 0l2 2H44z" fill={GOLD} />
      <Circle cx={50} cy={42} r={5} fill={GOLD} />
      <Rect x={43} y={62} width={14} height={20} rx={7} fill={CREAM} />
      <G fill={GOLD}>
        <Rect x={24} y={56} width={11} height={10} rx={1.5} />
        <Rect x={66} y={56} width={11} height={10} rx={1.5} />
      </G>
    </>
  ),
  work: (
    <>
      {ground}
      <Path d="M20 62c0-20 13-32 30-32s30 12 30 32z" fill={GOLD} />
      <Path d="M50 30c17 0 30 12 30 32H66c0-18-6-28-16-32z" fill={ORANGE} />
      <Rect x={42} y={24} width={16} height={22} rx={5} fill={GOLD} />
      <Rect x={12} y={60} width={76} height={10} rx={5} fill={CREAM} />
      <Path
        d="M28 76 58 92M70 76 42 92"
        stroke={STONE}
        strokeWidth={6}
        strokeLinecap="round"
      />
      <Circle
        cx={27}
        cy={76}
        r={6}
        fill="none"
        stroke={STONE}
        strokeWidth={4}
      />
      <Rect
        x={65}
        y={70}
        width={15}
        height={9}
        rx={2}
        fill={WOOD}
        transform="rotate(32 72 74)"
      />
    </>
  ),
  money: (
    <>
      {ground}
      <Rect
        x={14}
        y={26}
        width={60}
        height={34}
        rx={4}
        fill="#8FBF6A"
        transform="rotate(-8 44 43)"
      />
      <Circle cx={44} cy={43} r={9} fill={MOSS} />
      <G fill={ORANGE}>
        <Ellipse cx={34} cy={77} rx={15} ry={5} />
        <Ellipse cx={34} cy={71} rx={15} ry={5} />
        <Ellipse cx={68} cy={78} rx={16} ry={5} />
        <Ellipse cx={68} cy={72} rx={16} ry={5} />
        <Ellipse cx={68} cy={66} rx={16} ry={5} />
      </G>
      <G fill={GOLD}>
        <Ellipse cx={34} cy={68} rx={15} ry={5} />
        <Ellipse cx={68} cy={62} rx={16} ry={5} />
      </G>
      <Circle cx={72} cy={34} r={13} fill={GOLD} />
      <Path
        d="M76 29q-8-4-8 1t4 4 4 5-9 1M72 25v18"
        stroke={accent.deep}
        strokeWidth={2.5}
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  courts: (
    <>
      {ground}
      <Path d="M14 38 50 14l36 24z" fill={CREAM} />
      <Rect x={16} y={38} width={68} height={7} fill={SHADE} />
      <G fill={CREAM}>
        <Rect x={22} y={45} width={8} height={30} />
        <Rect x={38} y={45} width={8} height={30} />
        <Rect x={54} y={45} width={8} height={30} />
        <Rect x={70} y={45} width={8} height={30} />
      </G>
      <Rect x={14} y={75} width={72} height={8} rx={1.5} fill={SHADE} />
      <Path
        d="M50 21v14M40 25h20M40 25l-5 8M40 25l5 8M60 25l-5 8M60 25l5 8"
        stroke={accent.deep}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  safety: (
    <>
      {ground}
      <Rect x={18} y={48} width={64} height={34} rx={2} fill={RUST} />
      <Rect x={64} y={48} width={18} height={34} fill={DEEP} />
      <Path d="M12 50 50 30l38 20z" fill={CREAM} />
      <Rect x={36} y={58} width={28} height={24} rx={2} fill={CREAM} />
      <Path d="M36 66h28M36 74h28" stroke={STONE} strokeWidth={2} />
      <Path d="M50 8 66 14v10q0 14-16 20-16-6-16-20V14z" fill={GOLD} />
      <Path d="M50 8 66 14v10q0 14-16 20z" fill={ORANGE} />
      <Path
        d="m43 25 5 5 9-10"
        stroke={COAL}
        strokeWidth={3.5}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  prisons: (
    <>
      <Rect x={16} y={14} width={68} height={72} rx={8} fill={STONE} />
      <Rect x={24} y={22} width={52} height={56} rx={4} fill={accent.bright} />
      <Circle cx={60} cy={38} r={9} fill={GOLD} />
      <Path d="M24 66q14-12 28-4t24-4v16q0 4-4 4H28q-4 0-4-4z" fill={LEAF} />
      <Path d="M37 22v56M50 22v56M63 22v56" stroke={COAL} strokeWidth={4} />
      <Rect x={12} y={80} width={76} height={8} rx={3} fill={SHADE} />
    </>
  ),
  technology: (
    <>
      <G stroke={PINK} strokeWidth={4} strokeLinecap="round">
        <Path d="M36 16v14M50 16v14M64 16v14M36 70v14M50 70v14M64 70v14M16 36h14M16 50h14M16 64h14M70 36h14M70 50h14M70 64h14" />
      </G>
      <Rect x={28} y={28} width={44} height={44} rx={8} fill={CREAM} />
      <Rect x={37} y={37} width={26} height={26} rx={5} fill={COAL} />
      <Circle cx={50} cy={50} r={6.5} fill={GOLD} />
    </>
  ),
  nature: (
    <>
      <Circle cx={72} cy={26} r={11} fill={GOLD} />
      <Path d="M0 62q30-14 58-4t42-2v44H0z" fill={LEAF} />
      <Rect x={27} y={42} width={5} height={28} rx={2} fill={BARK} />
      <Circle cx={30} cy={36} r={17} fill={LEAF} />
      <Path d="M30 19a17 17 0 0 1 0 34c9-8 12-24 0-34z" fill={MOSS} />
      <Path d="M0 76q14-8 28 0t28 0 28 0 16 0v24H0z" fill="#3F8F74" />
      <Path d="M54 66q8-8 16 0-8 8-16 0zm16 0 7-5v10z" fill={ORANGE} />
    </>
  ),
  farming: (
    <>
      <Circle cx={22} cy={22} r={10} fill={GOLD} />
      <Path d="M0 66q30-10 55-2t45-4v40H0z" fill={accent.mid} />
      <Path d="M44 46 62 30l18 16v28H44z" fill={RUST} />
      <Path d="M40 47 62 27l22 20-4 4-18-16-18 16z" fill={CREAM} />
      <Path
        d="M55 74V57h14v17M55 57l14 17m0-17L55 74"
        stroke={CREAM}
        strokeWidth={2.5}
        fill="none"
      />
      <Path
        d="M18 88V56m0 6q-8-1-9-9 8 0 9 9zm0 0q8-1 9-9-8 0-9 9zm0 12q-8-1-9-9 8 0 9 9zm0 0q8-1 9-9-8 0-9 9z"
        stroke={LEAF}
        strokeWidth={3}
        fill={LEAF}
      />
    </>
  ),
  voting: (
    <>
      {ground}
      <Rect
        x={38}
        y={12}
        width={26}
        height={38}
        rx={2.5}
        fill={CREAM}
        transform="rotate(8 51 31)"
      />
      <Path
        d="m44 28 5 5 10-11"
        stroke={RUST}
        strokeWidth={4}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M20 48h60v30q0 5-5 5H25q-5 0-5-5z" fill={ORANGE} />
      <Path d="M64 49h16v29q0 4-4 4H64z" fill={accent.partnerDeep} />
      <Rect x={14} y={39} width={72} height={13} rx={5} fill={GOLD} />
      <Rect x={32} y={43} width={36} height={5} rx={2.5} fill={COAL} />
    </>
  ),
  borders: (
    <>
      {ground}
      <Circle cx={65} cy={40} r={24} fill="#6FB08A" />
      <Path
        d="M65 16c-12 12-12 36 0 48 12-12 12-36 0-48zM41 40h48M46 27h38M46 53h38"
        stroke={CREAM}
        strokeWidth={2}
        fill="none"
      />
      <Rect
        x={16}
        y={36}
        width={36}
        height={48}
        rx={4}
        fill={RUST}
        transform="rotate(-7 34 60)"
      />
      <Circle cx={33} cy={56} r={9} fill="none" stroke={GOLD} strokeWidth={3} />
      <Path d="M25 73h18" stroke={GOLD} strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  military: (
    <>
      <Path d="M32 8h14l10 34H42zM68 8H54L44 42h14z" fill={RUST} />
      <Path d="M54 8h14L58 42H46z" fill={DEEP} />
      <Circle cx={50} cy={62} r={26} fill={GOLD} />
      <Path d="M50 36a26 26 0 0 1 0 52c14-12 16-40 0-52z" fill={ORANGE} />
      <Path
        d="m50 46 4.5 10.500 11.500 1-8.700 7.600 2.600 11.200L50 70.400l-9.900 5.900 2.600-11.200-8.700-7.600 11.500-1z"
        fill={CREAM}
      />
    </>
  ),
  families: (
    <>
      <Path
        d="M50 40C42 22 18 28 22 46c3 12 18 20 28 28 10-8 25-16 28-28 4-18-20-24-28-6z"
        fill="#FF6B7D"
      />
      <Path d="M8 70q14-6 22 6l12 6q4 4-2 6l-18-2L8 92z" fill="#E7B98F" />
      <Path d="M92 72q-10-4-16 5l-9 5q-3 3 1 5l13-1 11 5z" fill="#F0CBA5" />
      <Path
        d="M36 36q6-6 11 0"
        stroke="#FFFFFF"
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
        opacity={0.7}
      />
    </>
  ),
  town: (
    <>
      {ground}
      <Rect x={28} y={46} width={44} height={36} rx={2} fill={CREAM} />
      <Rect x={58} y={46} width={14} height={36} fill={SHADE} />
      <Rect x={42} y={26} width={16} height={22} fill={CREAM} />
      <Path d="M40 27 50 14l10 13z" fill={RUST} />
      <Circle cx={50} cy={36} r={5} fill={GOLD} />
      <Path d="M24 47h52l-4-6H28z" fill={RUST} />
      <Rect x={44} y={64} width={12} height={18} rx={6} fill={WOOD} />
      <G fill={GOLD}>
        <Rect x={32} y={54} width={8} height={10} rx={1.5} />
        <Rect x={60} y={54} width={8} height={10} rx={1.5} />
      </G>
      <G fill={LEAF}>
        <Circle cx={15} cy={68} r={10} />
        <Circle cx={86} cy={70} r={9} />
      </G>
      <Path d="M15 74v9M86 75v8" stroke={BARK} strokeWidth={3} />
    </>
  ),
};

/** A steady number from a record's id, to pick its backdrop. */
function turnOf(seed: string) {
  let sum = 0;
  for (const char of seed) sum += char.charCodeAt(0);
  return sum;
}

export function SubjectArt({
  subject,
  seed = "",
  style,
}: {
  subject: VisualKey;
  /** The record's id. */
  seed?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const turn = turnOf(seed) % 3;
  const backdrop = BACKDROPS[subject][turn] ?? BACKDROPS[subject][0];
  return (
    <View
      style={[{ backgroundColor: backdrop, overflow: "hidden" }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        <Circle
          cx={turn === 1 ? 24 : 76}
          cy={20}
          r={30}
          fill="#FFFFFF"
          opacity={0.05}
        />
        {ART[subject]}
      </Svg>
    </View>
  );
}
