/**
 * The debate's one toast. It rises from the bottom, above the home indicator,
 * follows the finger, and leaves the way it came when swiped down, timed out
 * or answered. It never covers the nav bar.
 */
import { useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Toast } from "./store";
import { D, DURATION, EASE_IN_OUT, SPRING } from "./kit";
import { toast, toastInset, useToast } from "./store";

export function ToastHost() {
  const current = useToast();
  return current ? <ToastCard key={current.id} toast={current} /> : null;
}

const HIDDEN = 160;

function ToastCard({ toast: shown }: { toast: Toast }) {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 12) + 8;
  const reduce = useReducedMotion();
  const y = useSharedValue(reduce ? 0 : HIDDEN);
  const opacity = useSharedValue(reduce ? 0 : 1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settled = useRef(false);
  const mounted = useRef(true);

  const finish = (acted: boolean) => {
    if (settled.current) return;
    settled.current = true;
    toastInset.set(0);
    if (timer.current) clearTimeout(timer.current);
    toast.settle(shown.id, acted);
  };

  const leave = (acted: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    const done = () => finish(acted);
    if (reduce) {
      opacity.value = withTiming(0, { duration: DURATION.small }, (ok) => {
        if (ok) runOnJS(done)();
      });
    } else {
      // Eased at both ends: a strong ease-out covered the whole way down in
      // one frame and read as a cut.
      y.value = withTiming(
        HIDDEN,
        { duration: DURATION.screen, easing: EASE_IN_OUT },
        (ok) => {
          if (ok) runOnJS(done)();
        },
      );
    }
  };

  const startTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => leave(false), shown.durationMs);
  };

  useEffect(() => {
    mounted.current = true;
    if (reduce) opacity.value = withTiming(1, { duration: DURATION.small });
    else y.value = withSpring(0, SPRING);
    AccessibilityInfo.announceForAccessibility(shown.message);
    startTimer();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      // Leaving the debate ends the Undo window: what was waiting goes now.
      // Checked a tick later so a development remount doesn't count.
      mounted.current = false;
      toastInset.set(0);
      setTimeout(() => {
        if (!mounted.current && !settled.current) toast.settle(shown.id, false);
      }, 0);
    };
    // The toast is keyed by id, so this runs once per toast.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pauseTimer = () => {
    if (timer.current) clearTimeout(timer.current);
  };

  // Tracks from the first couple of points of travel, on the UI thread, so
  // the card is under the finger from the start of a swipe.
  const pan = Gesture.Pan()
    .minDistance(2)
    .onBegin(() => {
      runOnJS(pauseTimer)();
    })
    .onUpdate((event) => {
      y.value =
        event.translationY > 0 ? event.translationY : event.translationY * 0.15;
    })
    .onEnd((event) => {
      if (event.translationY > 24 || event.velocityY > 400) {
        y.value = withSpring(
          HIDDEN,
          { ...SPRING, velocity: event.velocityY },
          (ok) => {
            if (ok) runOnJS(finish)(false);
          },
        );
      } else {
        y.value = withSpring(0, SPRING);
        runOnJS(startTimer)();
      }
    })
    .onFinalize((_event, activated) => {
      // A touch that never became a swipe (a tap on Undo, or a rest) gives
      // the timer back.
      if (!activated) runOnJS(startTimer)();
    });

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: y.value }],
  }));

  return (
    <View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, styles.host, { paddingBottom: bottom }]}
    >
      <GestureDetector gesture={pan}>
        <Animated.View
          onLayout={(event) =>
            toastInset.set(event.nativeEvent.layout.height + bottom + 8)
          }
          style={[styles.card, style]}
          accessibilityLiveRegion="polite"
        >
          <Text style={styles.message} maxFontSizeMultiplier={1.6}>
            {shown.message}
          </Text>
          {shown.action ? (
            <Pressable
              onPress={() => {
                shown.action?.run();
                leave(true);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={shown.action.label}
            >
              <Text style={styles.action} maxFontSizeMultiplier={1.6}>
                {shown.action.label}
              </Text>
            </Pressable>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { justifyContent: "flex-end" },
  card: {
    marginHorizontal: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 16,
    backgroundColor: "#2C2C2E",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
  message: { flex: 1, color: D.text, fontSize: 15 },
  action: { color: D.accent, fontSize: 15, fontWeight: "600" },
});
