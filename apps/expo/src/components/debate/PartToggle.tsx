/**
 * One sentence (or a quoted source) you can tick or untick: the rows of the
 * Changed my mind sheet and of a screenshot's read text.
 */
import { StyleSheet, Text } from "react-native";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";

import { D, DebateSymbol, DURATION, PressScale, SYMBOL } from "./kit";
import { spoken } from "./model/format";

export function PartToggle({
  text,
  label,
  on,
  onPress,
  compact,
}: {
  text: string;
  label?: string | null;
  on: boolean;
  onPress: () => void;
  compact?: boolean;
}) {
  const ring = useAnimatedStyle(() => ({
    backgroundColor: withTiming(on ? D.accent : "transparent", {
      duration: DURATION.press,
    }),
    borderColor: withTiming(on ? D.accent : "#636366", {
      duration: DURATION.press,
    }),
  }));
  return (
    <PressScale
      onPress={onPress}
      scaleTo={0.98}
      style={[styles.part, compact && styles.partCompact]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={spoken(text, label)}
    >
      <Animated.View style={[styles.check, ring]}>
        {on ? (
          <DebateSymbol
            name={SYMBOL.check}
            size={12}
            color="#000"
            weight="bold"
          />
        ) : null}
      </Animated.View>
      <Text
        style={[
          styles.partText,
          compact && styles.partTextCompact,
          !on && compact && styles.partTextOff,
        ]}
      >
        {label ? `“${text}” ` : text}
        {label ? <Text style={styles.partLabel}>{label}</Text> : null}
      </Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  part: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    padding: 12,
    marginTop: 8,
    borderRadius: 12,
    backgroundColor: D.card,
  },
  partCompact: { paddingVertical: 10, marginTop: 6, gap: 10 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  partText: { flex: 1, color: D.text, fontSize: 15, lineHeight: 21 },
  partTextCompact: { fontSize: 14, lineHeight: 20 },
  partTextOff: { color: D.muted },
  partLabel: { color: D.muted, fontSize: 13 },
});
