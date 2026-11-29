/**
 * Shared screen layout: kicker, card, search field, tab scaffold.
 */
import type { ReactNode, RefObject } from "react";
import type {
  StyleProp,
  TextInputProps,
  TextStyle,
  ViewStyle,
} from "react-native";
import { useRef } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useScrollToTop } from "expo-router";

import { LanguageButton } from "~/components/LanguageButton";
import { useTabBarScroll } from "~/hooks/useTabBarMinimize";
import { DigestPalette, DigestSpace, sf } from "~/styles";
import { Icon } from "./Icon";
import { Masthead } from "./Masthead";

export function Kicker({
  children,
  style,
}: {
  children: string;
  style?: StyleProp<TextStyle>;
}) {
  return <Text style={[l.kicker, style]}>{children}</Text>;
}

export function Card({
  children,
  style,
  flush,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** flush = no padding, clipped corners (for grouped rows). */
  flush?: boolean;
}) {
  return (
    <View style={[l.card, flush ? l.cardFlush : l.cardPad, style]}>
      {children}
    </View>
  );
}

export function SearchInput({
  style,
  ...props
}: Omit<TextInputProps, "style"> & { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[l.searchWrap, style]}>
      <View style={l.searchIcon} aria-hidden>
        <Icon name="search" size={22} color={DigestPalette.quiet} />
      </View>
      <TextInput
        selectionColor={DigestPalette.spark}
        style={l.search}
        placeholderTextColor={DigestPalette.quiet}
        {...props}
      />
    </View>
  );
}

export function TabScreen({
  title,
  subtitle,
  profile,
  headerExtra,
  action,
  children,
  contentStyle,
  scrollRef,
}: {
  title?: string;
  subtitle?: string;
  /** The account control, on tabs that offer it. */
  profile?: ReactNode;
  headerExtra?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /** Optional navigation anchor for inline disclosures. */
  scrollRef?: RefObject<ScrollView | null>;
}) {
  const insets = useSafeAreaInsets();
  const tabBarScroll = useTabBarScroll();
  const own = useRef<ScrollView>(null);
  useScrollToTop(scrollRef ?? own);
  // Tab bar chrome (~72) + home indicator + breath — last rows must clear fold.
  const tabClearance = 88 + Math.max(insets.bottom, 12) + 48;
  return (
    <View style={[l.screen, { backgroundColor: DigestPalette.canvas }]}>
      {/* Pinned outside the ScrollView so nothing can scroll over it. */}
      {title || action ? (
        <Masthead
          title={title ?? ""}
          subtitle={subtitle}
          actions={
            <>
              {action}
              <LanguageButton compact />
              {profile}
            </>
          }
        />
      ) : null}
      {headerExtra ? <View style={l.headerPad}>{headerExtra}</View> : null}
      <ScrollView
        ref={scrollRef ?? own}
        style={l.scroll}
        onScroll={tabBarScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          {
            paddingTop: title || headerExtra ? 8 : insets.top + 4,
            paddingBottom: tabClearance,
          },
          contentStyle,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // Avoid iOS UIRefreshControl "Refreshing…" chrome on tab screens.
        bounces={false}
        overScrollMode="never"
      >
        {children}
      </ScrollView>
    </View>
  );
}

export const l = StyleSheet.create({
  screen: { flex: 1, backgroundColor: DigestPalette.canvas },
  scroll: { flex: 1 },
  headerPad: { paddingHorizontal: DigestSpace.screenPadX },
  kicker: {
    ...sf.heavy,
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.4,
    color: DigestPalette.inkOnNight,
    marginBottom: 8,
  },
  card: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.16)",
  },
  cardPad: {
    paddingVertical: 20,
  },
  cardFlush: {
    overflow: "hidden",
  },
  searchWrap: { position: "relative" },
  searchIcon: {
    position: "absolute",
    left: 0,
    top: 14,
    zIndex: 1,
  },
  search: {
    height: 48,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.28)",
    paddingLeft: 32,
    color: DigestPalette.inkOnNight,
    ...sf.medium,
    fontSize: 17,
  },
});
