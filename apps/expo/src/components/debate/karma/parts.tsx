/** Small pieces the karma, review and profile screens share. */
import type { StyleProp, TextStyle } from "react-native";
import { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useNetworkState } from "expo-network";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  D,
  DebateSymbol,
  DURATION,
  EASE_OUT,
  fadeIn,
  haptic,
  PressScale,
  SkeletonBlock,
  SYMBOL,
} from "../kit";
import { age } from "./profile-view";

/** Initials in a grey circle: "Priya S." → "PS". */
export function Initials({
  name,
  size = 36,
}: {
  name: string | null;
  size?: number;
}) {
  const letters = (name ?? "")
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}]/gu, "").charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <View
      style={[
        styles.initials,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {letters ? (
        <Text
          style={[styles.initialsText, { fontSize: size * 0.36 }]}
          allowFontScaling={false}
        >
          {letters}
        </Text>
      ) : (
        <DebateSymbol name="person.fill" color={D.muted} size={size * 0.45} />
      )}
    </View>
  );
}

/** "3d", read aloud as "3 days ago". */
export function Age({
  date,
  style,
}: {
  date: Date;
  style?: StyleProp<TextStyle>;
}) {
  const { t } = useAppTranslation();
  const { unit, count } = age(date, new Date());
  return (
    <Text
      style={[styles.age, style]}
      maxFontSizeMultiplier={1.6}
      accessibilityLabel={t(`karma.ageSpoken.${unit}`, { count })}
    >
      {t(`karma.age.${unit}`, { count })}
    </Text>
  );
}

function useOffline() {
  const network = useNetworkState();
  return network.isConnected === false || network.isInternetReachable === false;
}

/**
 * A failed load: says whether the phone is offline, offers Retry, and
 * retries by itself when the connection comes back.
 */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useAppTranslation();
  const offline = useOffline();
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline) onRetry();
    wasOffline.current = offline;
  }, [offline, onRetry]);
  return (
    <Animated.View
      entering={fadeIn}
      style={styles.failed}
      accessibilityLiveRegion="polite"
    >
      <DebateSymbol
        name={offline ? SYMBOL.offline : SYMBOL.error}
        color={D.muted}
        size={28}
      />
      <Text style={styles.failedText}>
        {offline ? t("karma.offline") : t("karma.error")}
      </Text>
      <PressScale
        style={styles.retry}
        onPress={() => {
          haptic.tap();
          onRetry();
        }}
        accessibilityRole="button"
        accessibilityLabel={t("karma.retry")}
        hitSlop={8}
      >
        <Text style={styles.retryText}>{t("karma.retry")}</Text>
      </PressScale>
    </Animated.View>
  );
}

/** A post-shaped placeholder: avatar, name line, two lines of text. */
export function PostSkeleton() {
  return (
    <View style={styles.skeletonRow}>
      <SkeletonBlock width={36} height={36} radius={18} />
      <View style={styles.skeletonLines}>
        <SkeletonBlock width="40%" />
        <SkeletonBlock width="95%" />
        <SkeletonBlock width="70%" />
      </View>
    </View>
  );
}

const TRACK = { width: 51, height: 31 } as const;
const KNOB = 27;
const TRAVEL = TRACK.width - KNOB - 4;

/**
 * An on/off switch with a white track when on (the debate look keeps
 * toggles white, not green). The native switch draws its white knob on
 * that track with no edge, so this one gives the knob a rim and a shadow.
 */
export function Toggle({
  value,
  onValueChange,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel: string;
}) {
  const on = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    on.value = withTiming(value ? 1 : 0, {
      duration: DURATION.small,
      easing: EASE_OUT,
      reduceMotion: ReduceMotion.System,
    });
  }, [value, on]);
  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], [D.button, D.text]),
  }));
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: on.value * TRAVEL }],
  }));
  return (
    <PressScale
      onPress={() => {
        haptic.tap();
        onValueChange(!value);
      }}
      scaleTo={0.96}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
    >
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={[styles.knob, knob]} />
      </Animated.View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK.width,
    height: TRACK.height,
    borderRadius: TRACK.height / 2,
    padding: 2,
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: "#FFFFFF",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(0,0,0,0.25)",
    shadowColor: "#000000",
    shadowOpacity: 0.35,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1.5 },
  },
  initials: {
    backgroundColor: "#48484A",
    alignItems: "center",
    justifyContent: "center",
  },
  initialsText: { color: D.text, fontWeight: "700", letterSpacing: 0.3 },
  age: { color: D.muted, fontSize: 15 },
  failed: {
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 32,
    paddingVertical: 48,
  },
  failedText: {
    color: D.muted,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
  },
  retry: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    backgroundColor: D.button,
    alignItems: "center",
    justifyContent: "center",
  },
  retryText: { color: D.text, fontSize: 16, fontWeight: "600" },
  skeletonRow: { flexDirection: "row", gap: 12, paddingVertical: 14 },
  skeletonLines: { flex: 1, gap: 10, paddingTop: 2 },
});
