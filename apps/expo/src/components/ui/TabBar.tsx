import type { Tabs } from "expo-router";
import type { ComponentProps, PropsWithChildren } from "react";
import type { SharedValue } from "react-native-reanimated";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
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

import type { IconName } from "./Icon";
import { D } from "~/components/debate/kit";
import {
  expandTabBar,
  setTabBarMinimized,
  useTabBarMinimized,
} from "~/hooks/useTabBarMinimize";
import {
  DigestRadii,
  DigestSpace,
  DigestTabBar,
  DigestType,
  sf,
} from "~/styles";
import { Glass } from "./Glass";
import { Icon } from "./Icon";
import { getTabBarItemDisplay, isTabRouteHidden } from "./tab-bar-visibility";
import { tabTargets } from "./tab-targets";

const TAB_ICONS: Record<string, IconName> = {
  index: "feed",
  feed: "search",
  elections: "vote",
  debates: "debate",
  feedback: "message",
  settings: "settings",
};

const SIDE = 20;
const FULL = DigestSpace.tabBarInnerHeight;
/** The small bar: a circle holding the current tab, big enough to tap. */
const SMALL = 52;
const PAD = 5;
const GAP = 4;
const LABEL = 17;
const SPRING = { damping: 19, stiffness: 190, mass: 0.8 };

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

type TabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

function TabButton({
  label,
  focused,
  color,
  iconName,
  badge,
  accessibilityLabel,
  progress,
  onPress,
}: {
  label: string;
  badge?: number | string;
  accessibilityLabel?: string;
  focused: boolean;
  color: string;
  iconName: IconName;
  /** 0 for the whole bar, 1 for the small one. */
  progress: SharedValue<number>;
  onPress: () => void;
}) {
  const words = useAnimatedStyle(() => ({
    height: interpolate(
      progress.value,
      [0, 1],
      [LABEL, 0],
      Extrapolation.CLAMP,
    ),
    opacity: interpolate(progress.value, [0, 0.5], [1, 0], Extrapolation.CLAMP),
  }));
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (focused) {
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.12,
          duration: 90,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          useNativeDriver: true,
          friction: 5,
          tension: 220,
        }),
      ]).start();
    }
  }, [focused, scale]);

  const pressIn = () => {
    Animated.spring(scale, {
      toValue: 0.86,
      useNativeDriver: true,
      friction: 8,
      tension: 400,
    }).start();
  };

  const pressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      friction: 5,
      tension: 180,
    }).start();
  };

  return (
    <Pressable
      style={s.tab}
      onPress={onPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      accessibilityRole="button"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel ?? label}
    >
      <Animated.View style={[s.iconCol, { transform: [{ scale }] }]}>
        <Icon name={iconName} size={DigestTabBar.iconSize + 2} color={color} />
        {badge ? (
          <View style={s.badge}>
            <Text style={s.badgeText} maxFontSizeMultiplier={1.15}>
              {typeof badge === "number" && badge > 99 ? "99+" : badge}
            </Text>
          </View>
        ) : null}
      </Animated.View>
      {/* Tab labels keep their size, as in system tab bars. */}
      <Reanimated.View style={[s.words, words]}>
        <Text
          maxFontSizeMultiplier={1.15}
          style={[s.label, { color }, focused ? s.labelOn : null]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Reanimated.View>
    </Pressable>
  );
}

/** Places one tab in the whole bar, or in the circle the bar shrinks to. */
function Slot({
  name,
  index,
  width,
  focused,
  hidden,
  progress,
  children,
}: PropsWithChildren<{
  name: string;
  index: number;
  /** The tab's width in the whole bar. */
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
        ? interpolate(p, [0, 1], [FULL - PAD * 2, SMALL])
        : FULL - PAD * 2,
      opacity: focused
        ? 1
        : interpolate(p, [0, 0.45], [1, 0], Extrapolation.CLAMP),
    };
  });
  const pill = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.6], [1, 0], Extrapolation.CLAMP),
  }));
  return (
    <Reanimated.View
      ref={(node: View | null) => {
        tabTargets.set(name, node);
      }}
      style={[s.slot, style]}
      pointerEvents={hidden ? "none" : "auto"}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
    >
      {focused ? <Reanimated.View style={[s.pill, pill]} /> : null}
      {children}
    </Reanimated.View>
  );
}

export function TabBar({ state, descriptors, navigation }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const { width: screen } = useWindowDimensions();
  const routes = state.routes.filter((route) => {
    const options = descriptors[route.key]?.options;
    if (!options) return false;
    const itemStyle = StyleSheet.flatten(options.tabBarItemStyle);
    return !isTabRouteHidden({
      routeName: route.name,
      isDev: __DEV__,
      href: (options as { href?: unknown }).href,
      itemDisplay: getTabBarItemDisplay(itemStyle),
    });
  });
  const current = state.routes[state.index]?.key;
  const scrolledDown = useTabBarMinimized();
  const screenReader = useScreenReader();
  // With no current tab to keep, there is nothing to shrink to.
  const small =
    scrolledDown &&
    !screenReader &&
    routes.some((route) => route.key === current);

  // A new tab starts with the whole bar.
  useEffect(() => setTabBarMinimized(false), [state.index]);

  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withSpring(small ? 1 : 0, SPRING);
  }, [progress, small]);

  const full = screen - SIDE * 2;
  const tabWidth =
    (full - PAD * 2 - GAP * (routes.length - 1)) / Math.max(routes.length, 1);
  const shape = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [full, SMALL]),
    height: interpolate(progress.value, [0, 1], [FULL, SMALL]),
  }));

  return (
    <View
      pointerEvents="box-none"
      style={[s.bar, { paddingBottom: Math.max(insets.bottom - 8, 12) }]}
    >
      {/* The page fades under the bar, so it never competes with the words. */}
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.78)", "rgba(0,0,0,0.92)"]}
        style={s.edge}
        pointerEvents="none"
      />
      <Reanimated.View style={shape}>
        <Glass style={s.inner}>
          {routes.map((route, index) => {
            const descriptor = descriptors[route.key];
            if (!descriptor) return null;
            const { options } = descriptor;
            const label =
              typeof options.tabBarLabel === "string"
                ? options.tabBarLabel
                : (options.title ?? route.name);
            const focused = route.key === current;
            const onPress = () => {
              // Touching the small bar brings the whole one back.
              if (small) {
                expandTabBar();
                return;
              }
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };
            const color = focused ? DigestTabBar.active : DigestTabBar.inactive;
            const iconName = TAB_ICONS[route.name] ?? "layers";
            return (
              <Slot
                key={route.key}
                name={route.name}
                index={index}
                width={tabWidth}
                focused={focused}
                hidden={small && !focused}
                progress={progress}
              >
                <TabButton
                  label={label}
                  focused={focused}
                  color={color}
                  iconName={iconName}
                  badge={options.tabBarBadge}
                  accessibilityLabel={options.tabBarAccessibilityLabel}
                  progress={progress}
                  onPress={onPress}
                />
              </Slot>
            );
          })}
        </Glass>
      </Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({
  // Floats over the scene so content scrolls under the glass. Screens clear it
  // with TAB_BAR_CLEARANCE.
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: SIDE,
    // The small bar rests at the leading edge.
    alignItems: "flex-start",
  },
  inner: { flex: 1, borderRadius: FULL / 2, overflow: "hidden" },
  edge: { position: "absolute", left: 0, right: 0, bottom: 0, top: -28 },
  slot: { position: "absolute" },
  pill: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: DigestRadii.tabActivePill,
    backgroundColor: DigestTabBar.activePillBg,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  words: { alignSelf: "stretch", alignItems: "center", overflow: "hidden" },
  iconCol: {
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -2,
    left: 18,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.owed,
  },
  badgeText: { ...sf.heavy, fontSize: 11, color: "#000000" },
  label: {
    ...DigestType.tabLabel,
  },
  labelOn: {
    ...sf.bold,
  },
});
