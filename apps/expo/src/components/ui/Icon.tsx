/**
 * Icon — Apple's SF Symbols behind the design-language names ("chevR",
 * "scale", "vote"). Where SF Symbols do not exist (web, Android) the set in
 * ./icon-glyphs draws the same names. Brand marks come from a font, because a
 * company's logo is not ours to redraw.
 */
import type { StyleProp, ViewStyle } from "react-native";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SymbolView } from "expo-symbols";
import { FontAwesome } from "@expo/vector-icons";

import type { DrawnIconName, Stroke } from "./icon-glyphs";
import { colors } from "~/styles";
import { GLYPHS } from "./icon-glyphs";
import { BADGE_COLORS, BADGE_SYMBOLS, SYMBOLS } from "./icon-symbols";

const BRANDS = ["apple", "google", "instagram"] as const;
type BrandName = (typeof BRANDS)[number];
type IconName = DrawnIconName | BrandName;

function Drawn({
  name,
  size,
  color,
}: {
  name: DrawnIconName;
  size: number;
  color: string;
}) {
  const strokes: Stroke[] = GLYPHS[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      {strokes.map((stroke, index) => (
        <Path
          key={index}
          d={stroke.d}
          fill={stroke.fill ? color : "none"}
          stroke={color}
          strokeOpacity={stroke.faint ? 0.55 : 1}
          strokeWidth={(stroke.fill ? 0.9 : 1.9) * (stroke.weight ?? 1)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

export function Icon({
  name,
  size = 22,
  color = colors.white,
  style,
}: IconProps) {
  return (
    <View
      style={style}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {(BRANDS as readonly string[]).includes(name) ? (
        <FontAwesome name={name as BrandName} size={size} color={color} />
      ) : (
        <SymbolView
          name={SYMBOLS[name as DrawnIconName]}
          size={size}
          tintColor={color}
          weight="semibold"
          resizeMode="scaleAspectFit"
          fallback={
            <Drawn name={name as DrawnIconName} size={size} color={color} />
          }
        />
      )}
    </View>
  );
}

/** A white symbol on a disc of its own colour, for rows that name a thing. */
export function IconBadge({
  name,
  size = 36,
  color,
}: {
  name: DrawnIconName;
  size?: number;
  color?: string;
}) {
  const glyph = Math.round(size * 0.54);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: color ?? BADGE_COLORS[name] ?? "#666666",
      }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <SymbolView
        name={BADGE_SYMBOLS[name] ?? SYMBOLS[name]}
        size={glyph}
        tintColor="#FFFFFF"
        weight="bold"
        resizeMode="scaleAspectFit"
        fallback={<Drawn name={name} size={glyph} color="#FFFFFF" />}
      />
    </View>
  );
}

export type { IconName, DrawnIconName as SymbolIconName };
