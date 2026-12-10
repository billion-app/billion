/**
 * The puzzle's motion. Small on purpose: the skills-check pass is the app's one
 * big celebration, so a solved puzzle only gives a soft pop. The win moves more
 * and lasts longer than the wrong-try shake, so winning feels better than
 * losing.
 */
import { useEffect, useRef } from "react";
import {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";

const SHAKE_OFFSETS = [-4, 3, -2, 1, 0] as const;
const SHAKE_STEP_MS = 50;
const POP_UP_MS = 180;
const POP_SETTLE_MS = 360;

/**
 * Runs `play` each time `trigger` changes after the first render, so a day
 * restored from storage doesn't replay what already happened. Does nothing
 * under Reduce Motion; the caller shows its colour and text change instead.
 */
function useOnChange(trigger: number, play: () => void) {
  const first = useRef(true);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!reduce) play();
    // `play` only drives shared values, which are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger, reduce]);
}

/** Shakes sideways once per change of `wrongCount`. */
export function useShake(wrongCount: number) {
  const x = useSharedValue(0);
  useOnChange(wrongCount, () => {
    x.value = withSequence(
      ...SHAKE_OFFSETS.map((offset) =>
        withTiming(offset, {
          duration: SHAKE_STEP_MS,
          easing: Easing.out(Easing.quad),
        }),
      ),
    );
  });
  return useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
}

/** Swells a little and settles once per change of `solvedCount`. */
export function usePop(solvedCount: number) {
  const scale = useSharedValue(1);
  useOnChange(solvedCount, () => {
    scale.value = withSequence(
      withTiming(1.05, {
        duration: POP_UP_MS,
        easing: Easing.out(Easing.cubic),
      }),
      withTiming(1, {
        duration: POP_SETTLE_MS,
        easing: Easing.out(Easing.quad),
      }),
    );
  });
  return useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
}
