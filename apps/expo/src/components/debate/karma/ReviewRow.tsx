/** One review row: a check and its ✓ and ✗. Choosing fills the button white. */
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import type { ReviewCheck } from "@acme/validators";

import type { ReviewChoice } from "./review-choices";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  D,
  DebateSymbol,
  DURATION,
  EASE_OUT,
  haptic,
  PressScale,
  SPRING,
  SYMBOL,
} from "../kit";

export function ReviewRow({
  check,
  choice,
  onChoose,
  divider,
  disabled,
}: {
  check: ReviewCheck;
  choice: ReviewChoice | undefined;
  onChoose: (choice: ReviewChoice) => void;
  divider: boolean;
  disabled: boolean;
}) {
  const { t } = useAppTranslation();
  const label = t(`karma.check.${check}`);
  return (
    <View style={[styles.row, divider && styles.divider]}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.buttons}>
        <ChoiceButton
          symbol={SYMBOL.check}
          selected={choice === "tick"}
          label={t("karma.review.tick", { label })}
          disabled={disabled}
          onPress={() => onChoose("tick")}
        />
        <ChoiceButton
          symbol={SYMBOL.cross}
          selected={choice === "cross"}
          label={t("karma.review.cross", { label })}
          disabled={disabled}
          onPress={() => onChoose("cross")}
        />
      </View>
    </View>
  );
}

function ChoiceButton({
  symbol,
  selected,
  label,
  disabled,
  onPress,
}: {
  symbol: typeof SYMBOL.check | typeof SYMBOL.cross;
  selected: boolean;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const fill = useSharedValue(selected ? 1 : 0);
  const pop = useSharedValue(1);
  useEffect(() => {
    fill.value = withTiming(selected ? 1 : 0, {
      duration: DURATION.small,
      easing: EASE_OUT,
    });
    if (selected)
      pop.value = withSequence(
        withTiming(1.08, { duration: DURATION.press, easing: EASE_OUT }),
        withSpring(1, SPRING),
      );
  }, [selected, fill, pop]);
  const filled = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scale: pop.value }],
  }));

  return (
    <PressScale
      style={styles.button}
      scaleTo={0.92}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
    >
      <DebateSymbol name={symbol} color={D.text} size={18} weight="semibold" />
      <Animated.View style={[styles.filled, filled]} pointerEvents="none">
        <DebateSymbol
          name={symbol}
          color={D.onAccent}
          size={18}
          weight="semibold"
        />
      </Animated.View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingLeft: 16,
    paddingRight: 10,
    paddingVertical: 10,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: D.hair },
  label: { flex: 1, color: D.text, fontSize: 16, lineHeight: 21 },
  buttons: { flexDirection: "row", gap: 6 },
  button: {
    width: 52,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#48484A",
    alignItems: "center",
    justifyContent: "center",
  },
  filled: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    margin: -1.5,
    borderRadius: 12,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
});
