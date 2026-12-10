/**
 * One square per try. A spent try is a filled square with a mark, so the row
 * reads without colour: a cross for a miss, a tick for the find. A try still to
 * come is an empty outline.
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

import { D, DebateSymbol, EASE_OUT, SYMBOL } from "../debate/kit";

export type TryMark = "solved" | "wrong" | "unused";

const FILL_MS = 260;
const FILL_START_MS = 200;
const FILL_STEP_MS = 140;

export function TryMarks({
  marks,
  size = 26,
  filledFrom,
}: {
  marks: readonly TryMark[];
  size?: number;
  /**
   * Squares from this index on fill in one after another when they mount, so
   * the result lands as the tries are counted. Omit to show them at rest.
   */
  filledFrom?: number;
}) {
  return (
    <View style={s.row} accessibilityElementsHidden>
      {marks.map((mark, index) => (
        <Square
          key={index}
          mark={mark}
          size={size}
          fillOrder={
            filledFrom !== undefined && index >= filledFrom
              ? index - filledFrom
              : null
          }
        />
      ))}
    </View>
  );
}

function Square({
  mark,
  size,
  fillOrder,
}: {
  mark: TryMark;
  size: number;
  fillOrder: number | null;
}) {
  const reduce = useReducedMotion();
  const animated = fillOrder !== null && !reduce;
  const fill = useSharedValue(animated ? 0 : 1);
  useEffect(() => {
    if (!animated) return;
    fill.value = withDelay(
      FILL_START_MS + fillOrder * FILL_STEP_MS,
      withTiming(1, { duration: FILL_MS, easing: EASE_OUT }),
    );
  }, [animated, fillOrder, fill]);
  const filled = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scale: 0.7 + 0.3 * fill.value }],
  }));
  const radius = Math.round(size * 0.27);
  const solved = mark === "solved";
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={[StyleSheet.absoluteFill, s.outline, { borderRadius: radius }]}
      />
      {mark === "unused" ? null : (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            s.filled,
            {
              borderRadius: radius,
              backgroundColor: solved ? D.accent : D.secondary,
            },
            filled,
          ]}
        >
          <DebateSymbol
            name={solved ? SYMBOL.check : SYMBOL.cross}
            size={Math.round(size * 0.5)}
            weight="bold"
            color={D.onAccent}
          />
        </Animated.View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", gap: 6 },
  outline: { borderWidth: 2, borderColor: D.faint },
  filled: { alignItems: "center", justifyContent: "center" },
});
