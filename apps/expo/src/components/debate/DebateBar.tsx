/**
 * The debate's bottom bar, built to the home tab bar's measures and colours:
 * the same glass pill and highlight, with the way back and writing each in a
 * circle of the same glass beside it.
 */
import type { PropsWithChildren, ReactNode } from "react";
import type { SharedValue } from "react-native-reanimated";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Reanimated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";

import type { GlyphName } from "./glyphs";
import { Glass } from "~/components/ui/Glass";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { expandTabBar, useTabBarMinimized } from "~/hooks/useTabBarMinimize";
import {
  DigestRadii,
  DigestSpace,
  DigestTabBar,
  DigestType,
  sf,
} from "~/styles";
import { Glyph } from "./glyphs";
import { barInset } from "./store";

// The home tab bar's own numbers, so the two bars match.
const HEIGHT = DigestSpace.tabBarInnerHeight;
const SIDE = 20;
const PAD = 5;
const ICON = DigestTabBar.iconSize + 2;
const GAP = 4;
const SPRING = { damping: 19, stiffness: 190, mass: 0.8 };
/** The small bar: a circle holding the current tab, big enough to tap. */
const SMALL = 52;
const LABEL = 17;

/** Room a page leaves under its last line so the bar never covers it. */
export const DEBATE_BAR_CLEARANCE = HEIGHT + 56;

/** VoiceOver and TalkBack keep every tab in reach, so the bar stays whole. */
function useScreenReader() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setOn);
    const watch = AccessibilityInfo.addEventListener(
      "screenReaderChanged",
      setOn,
    );
    return () => watch.remove();
  }, []);
  return on;
}

/**
 * The home bar's habit: reading down shrinks the bar, reading up or touching
 * it brings it back. `progress` runs from 0, whole, to 1, small.
 */
function useShrink() {
  const scrolledDown = useTabBarMinimized();
  const screenReader = useScreenReader();
  const small = scrolledDown && !screenReader;
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withSpring(small ? 1 : 0, SPRING);
  }, [progress, small]);
  return { small, progress };
}

export function BarCircle({
  glyph,
  label,
  onPress,
  testID,
}: {
  glyph: GlyphName;
  label: string;
  onPress: () => void;
  testID: string;
}) {
  const { progress } = useShrink();
  const shape = useAnimatedStyle(() => {
    const size = interpolate(progress.value, [0, 1], [HEIGHT, SMALL]);
    return { width: size, height: size };
  });
  return (
    <Reanimated.View style={shape}>
      <Glass style={s.circle}>
        <Pressable
          style={({ pressed }) => [s.fill, pressed && s.pressed]}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={label}
          testID={testID}
        >
          <Glyph name={glyph} size={ICON} color={DigestTabBar.inactive} />
        </Pressable>
      </Glass>
    </Reanimated.View>
  );
}

/** One tab, in its place in the whole bar or alone in the small circle. */
function Slot({
  index,
  width,
  focused,
  hidden,
  progress,
  children,
}: PropsWithChildren<{
  index: number;
  width: number;
  focused: boolean;
  hidden: boolean;
  progress: SharedValue<number>;
}>) {
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    const left = PAD + index * (width + GAP);
    return {
      left: focused ? interpolate(p, [0, 1], [left, 0]) : left,
      width: focused ? interpolate(p, [0, 1], [width, SMALL]) : width,
      top: focused ? interpolate(p, [0, 1], [PAD, 0]) : PAD,
      height: focused
        ? interpolate(p, [0, 1], [HEIGHT - PAD * 2, SMALL])
        : HEIGHT - PAD * 2,
      opacity: focused
        ? 1
        : interpolate(p, [0, 0.45], [1, 0], Extrapolation.CLAMP),
    };
  });
  return (
    <Reanimated.View
      style={[s.slot, style]}
      pointerEvents={hidden ? "none" : "auto"}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
    >
      {children}
    </Reanimated.View>
  );
}

export function BarTabs<T extends string>({
  tabs,
  current,
  onChange,
}: {
  tabs: readonly { id: T; label: string; glyph: GlyphName }[];
  current: T;
  onChange: (id: T) => void;
}) {
  const { small, progress } = useShrink();
  const [full, setFull] = useState(0);
  const each = full
    ? (full - PAD * 2 - GAP * (tabs.length - 1)) / tabs.length
    : 0;
  const index = tabs.findIndex((tab) => tab.id === current);
  const at = useSharedValue(index);
  useEffect(() => {
    // Reanimated skips the travel when the system asks for less motion.
    at.value = withSpring(index, SPRING);
  }, [at, index]);
  const shape = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [full, SMALL]),
    height: interpolate(progress.value, [0, 1], [HEIGHT, SMALL]),
  }));
  const pill = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.6], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateX: at.value * (each + GAP) }],
  }));
  const words = useAnimatedStyle(() => ({
    height: interpolate(
      progress.value,
      [0, 1],
      [LABEL, 0],
      Extrapolation.CLAMP,
    ),
    opacity: interpolate(progress.value, [0, 0.5], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View
      style={s.room}
      pointerEvents="box-none"
      onLayout={(event) => setFull(event.nativeEvent.layout.width)}
    >
      {full ? (
        <Reanimated.View style={shape}>
          <Glass style={s.fillGlass}>
            <Reanimated.View
              style={[s.pill, { width: each }, pill]}
              pointerEvents="none"
            />
            {tabs.map((tab, position) => {
              const on = tab.id === current;
              const color = on ? DigestTabBar.active : DigestTabBar.inactive;
              return (
                <Slot
                  key={tab.id}
                  index={position}
                  width={each}
                  focused={on}
                  hidden={small && !on}
                  progress={progress}
                >
                  <Pressable
                    style={({ pressed }) => [s.tab, pressed && s.pressed]}
                    // Touching the small bar brings the whole one back.
                    onPress={() => (small ? expandTabBar() : onChange(tab.id))}
                    accessibilityRole="tab"
                    aria-selected={on}
                    accessibilityLabel={tab.label}
                    testID={`debate-tab-${tab.id}`}
                  >
                    <Glyph name={tab.glyph} size={ICON} color={color} />
                    <Reanimated.View style={[s.words, words]}>
                      <Text
                        maxFontSizeMultiplier={1.15}
                        style={[s.label, { color }, on && sf.bold]}
                        numberOfLines={1}
                      >
                        {tab.label}
                      </Text>
                    </Reanimated.View>
                  </Pressable>
                </Slot>
              );
            })}
          </Glass>
        </Reanimated.View>
      ) : null}
    </View>
  );
}

export function DebateBar({
  children,
  end,
}: PropsWithChildren<{ end?: ReactNode }>) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [bar] = useState(() => Symbol("debate-bar"));
  useEffect(() => () => barInset.set(bar, null), [bar]);
  return (
    <View
      pointerEvents="box-none"
      style={[s.bar, { paddingBottom: Math.max(insets.bottom - 8, 12) }]}
      onLayout={(event) => barInset.set(bar, event.nativeEvent.layout.height)}
    >
      {/* The page fades under the bar, so it never competes with the words. */}
      <LinearGradient
        colors={[
          "rgba(16,16,16,0)",
          "rgba(16,16,16,0.78)",
          "rgba(16,16,16,0.92)",
        ]}
        style={s.edge}
        pointerEvents="none"
      />
      <BarCircle
        glyph="back"
        label={t("common.goBack")}
        onPress={() => router.back()}
        testID="debate-back"
      />
      <View style={s.middle} pointerEvents="box-none">
        {children}
      </View>
      {end}
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    // The small circles rest on the same bottom line.
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: SIDE,
  },
  edge: { position: "absolute", left: 0, right: 0, bottom: 0, top: -28 },
  middle: { flex: 1, height: HEIGHT },
  circle: { flex: 1, borderRadius: HEIGHT / 2, overflow: "hidden" },
  fill: { flex: 1, alignItems: "center", justifyContent: "center" },
  room: { flex: 1, justifyContent: "flex-end", alignItems: "flex-start" },
  fillGlass: { flex: 1, borderRadius: HEIGHT / 2, overflow: "hidden" },
  slot: { position: "absolute" },
  pill: {
    position: "absolute",
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: DigestRadii.tabActivePill,
    backgroundColor: DigestTabBar.activePillBg,
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "center" },
  words: { alignSelf: "stretch", alignItems: "center", overflow: "hidden" },
  pressed: { transform: [{ scale: 0.9 }] },
  label: { ...DigestType.tabLabel, marginTop: 2 },
});
