/**
 * One pencil dot per card, and a gold pen stroke that follows the swipe. The
 * cards say their own place to screen readers, so this is hidden from them.
 */
import type { SharedValue } from "react-native-reanimated";
import { View } from "react-native";
import Animated, {
  useAnimatedProps,
  useDerivedValue,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { DigestPalette as P } from "~/styles";
import { inkBlob, inkNoise } from "~/utils/ink";
import { penMark, penUndone } from "~/utils/pen-mark";

const GAP = 24;
const LEAD = 14;
const MIDDLE = 13;
const HEIGHT = 26;

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function InkMarks({
  count,
  offset,
  step,
}: {
  count: number;
  /** How far the row has been swiped. */
  offset: SharedValue<number>;
  /** The swipe from one card to the next. */
  step: number;
}) {
  const place = useDerivedValue(() =>
    Math.max(0, Math.min(count - 1, offset.value / step)),
  );
  const stroke = useAnimatedProps(() => ({
    d: penMark(place.value, GAP, LEAD, MIDDLE),
  }));
  // The circled dot fills gold, and empties as the loop leaves it.
  const filled = useAnimatedProps(() => ({
    cx: LEAD + Math.round(place.value) * GAP,
    r: 3.6 * (1 - penUndone(place.value)),
  }));

  if (count < 2) return null;
  return (
    <View
      style={{ alignItems: "center" }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={LEAD * 2 + (count - 1) * GAP} height={HEIGHT}>
        {Array.from({ length: count }, (_, index) => (
          <Path
            key={index}
            d={inkBlob(
              { x: LEAD + index * GAP, y: MIDDLE },
              2.8,
              inkNoise(`mark-${index}`),
            )}
            fill="rgba(255,255,255,0.36)"
          />
        ))}
        <AnimatedCircle cy={MIDDLE} fill={P.spark} animatedProps={filled} />
        <AnimatedPath
          animatedProps={stroke}
          stroke={P.spark}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    </View>
  );
}
