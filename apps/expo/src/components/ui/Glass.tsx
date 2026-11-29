import type { PropsWithChildren } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";

const liquid = Platform.OS === "ios" && isLiquidGlassAvailable();

/** Enough shade under text for it to stay readable on a bright photograph. */
const PANEL_TINT = "rgba(0,0,0,0.42)";

/**
 * The material: Liquid Glass where iOS has it, a system blur everywhere else.
 * Use `panel` for glass that carries words over a photograph. Never fade a
 * parent of this view; the glass effect stops rendering under opacity.
 */
export function Glass({
  children,
  style,
  panel = false,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle>; panel?: boolean }>) {
  if (liquid) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme="dark"
        tintColor={panel ? PANEL_TINT : undefined}
        style={style}
      >
        {children}
      </GlassView>
    );
  }
  return (
    <View style={[s.clip, style]}>
      <BlurView
        intensity={panel ? 90 : 70}
        tint="systemChromeMaterialDark"
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  clip: {
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.18)",
  },
});
