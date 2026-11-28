/**
 * The one masthead every tab opens with: the name in heavy type, a second line
 * in the same size and a quieter ink, and the screen's controls on the right.
 * Home's greeting bar settles into the same first row.
 */
import type { ReactNode } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DigestSpace, DigestPalette as P, sf } from "~/styles";
import { Icon } from "./Icon";
import {
  MASTHEAD_ROW,
  MASTHEAD_SECOND,
  MASTHEAD_TYPE,
  mastheadTop,
} from "./masthead-metrics";

export function Masthead({
  title,
  subtitle,
  onSubtitlePress,
  subtitleLabel,
  subtitleTestID,
  actions,
}: {
  title: string;
  subtitle?: string;
  /** Makes the second line a picker, marked with a chevron. */
  onSubtitlePress?: () => void;
  subtitleLabel?: string;
  subtitleTestID?: string;
  actions?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const second = subtitle ? (
    <>
      <Text style={s.subtitle} maxFontSizeMultiplier={1.1} numberOfLines={1}>
        {subtitle}
      </Text>
      {onSubtitlePress ? <Icon name="chevD" size={18} color={P.quiet} /> : null}
    </>
  ) : null;

  return (
    <View style={[s.wrap, { paddingTop: mastheadTop(insets.top) }]}>
      <View style={s.row}>
        <Text
          style={s.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.2}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {title}
        </Text>
        <View style={s.actions}>{actions}</View>
      </View>
      {second ? (
        onSubtitlePress ? (
          <TouchableOpacity
            style={s.second}
            onPress={onSubtitlePress}
            activeOpacity={0.7}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={subtitleLabel ?? subtitle}
            testID={subtitleTestID}
          >
            {second}
          </TouchableOpacity>
        ) : (
          <View style={s.second}>{second}</View>
        )
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    paddingHorizontal: DigestSpace.screenPadX,
    paddingBottom: 6,
    backgroundColor: P.canvas,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: MASTHEAD_ROW,
    gap: 12,
  },
  title: { ...MASTHEAD_TYPE, ...sf.heavy, flex: 1, color: P.inkOnNight },
  actions: { flexDirection: "row", alignItems: "center", gap: 12 },
  second: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    minHeight: MASTHEAD_SECOND,
    marginTop: -4,
    maxWidth: "100%",
  },
  subtitle: { ...MASTHEAD_TYPE, ...sf.heavy, flexShrink: 1, color: P.quiet },
});
