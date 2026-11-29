/**
 * The timing every drawn scene in the reader shares: it waits until it has
 * scrolled into view, arrives once, plays a few times and comes to rest, so
 * nothing keeps moving beside words someone is reading. With Reduce Motion it
 * holds its resting pose from the start.
 */
import type { View } from "react-native";
import { useEffect, useRef, useState } from "react";
import { useWindowDimensions } from "react-native";
import {
  cancelAnimation,
  Easing,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useIsFocused } from "expo-router";

/**
 * True from the first time the top of the view rises above `line`, a fraction
 * of the screen height.
 */
export function useSeenOnScreen(line = 0.72) {
  const ref = useRef<View>(null);
  const { height } = useWindowDimensions();
  const focused = useIsFocused();
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !focused) return;
    const timer = setInterval(() => {
      ref.current?.measureInWindow((_x, y) => {
        if (y > 0 && y < height * line) setSeen(true);
      });
    }, 180);
    return () => clearInterval(timer);
  }, [focused, height, line, seen]);
  return { ref, seen };
}

/** How many times a drawing moves before it settles. */
export const SCENE_TURNS = 3;

export function useScene({
  duration,
  stillAt,
}: {
  /** One full turn of the loop, in milliseconds. */
  duration: number;
  /** The telling pose: where in the loop the drawing comes to rest. */
  stillAt: number;
}) {
  const reduceMotion = useReducedMotion();
  // Small scenes begin as they appear, so none is met as an empty space.
  const { ref, seen } = useSeenOnScreen(0.94);
  const enter = useSharedValue(reduceMotion ? 1 : 0);
  const loop = useSharedValue(reduceMotion ? stillAt : 0);

  useEffect(() => {
    if (reduceMotion) {
      enter.value = 1;
      loop.value = stillAt;
      return;
    }
    if (!seen) return;
    enter.value = withSpring(1, { damping: 11, stiffness: 120 });
    loop.value = 0;
    const easing = Easing.linear;
    loop.value = withSequence(
      withRepeat(withTiming(1, { duration, easing }), SCENE_TURNS),
      // The end of a turn is also its start, so this jump cannot be seen.
      withTiming(0, { duration: 0 }),
      withTiming(stillAt, { duration: duration * stillAt, easing }),
    );
    return () => cancelAnimation(loop);
  }, [duration, enter, loop, reduceMotion, seen, stillAt]);

  return { ref, enter, loop };
}
