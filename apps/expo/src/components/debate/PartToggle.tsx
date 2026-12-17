import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";

import { D, DebateSymbol, DURATION, PressScale, SYMBOL } from "./kit";
import { spoken } from "./model/format";

/** A line under a part, such as whether Billion found a quote on its page. */
export interface PartNote {
  text: string;
  symbol: Parameters<typeof DebateSymbol>[0]["name"];
  /** Green only for a quote Billion found; anything else stays neutral. */
  verified: boolean;
}

export function PartToggle({
  text,
  label,
  note,
  on,
  onPress,
  compact,
}: {
  text: string;
  label?: string | null;
  note?: PartNote | null;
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
      accessibilityLabel={spoken(text, label, note?.text)}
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
      <View style={styles.words}>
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
        {note ? (
          <View style={styles.note}>
            <DebateSymbol
              name={note.symbol}
              size={13}
              color={note.verified ? GREEN : D.muted}
              style={styles.noteSymbol}
            />
            <Text style={styles.noteText}>{note.text}</Text>
          </View>
        ) : null}
      </View>
    </PressScale>
  );
}

const GREEN = "#30D158";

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
  words: { flex: 1, gap: 6 },
  partText: { color: D.text, fontSize: 15, lineHeight: 21 },
  partTextCompact: { fontSize: 14, lineHeight: 20 },
  partTextOff: { color: D.muted },
  partLabel: { color: D.muted, fontSize: 13 },
  note: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  noteSymbol: { marginTop: 2 },
  noteText: { flex: 1, color: D.muted, fontSize: 13, lineHeight: 18 },
});
