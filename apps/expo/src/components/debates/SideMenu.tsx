/**
 * The drawer behind the two-line button, laid out as Threads lays out its own:
 * the screen slides aside and dims, showing suggested questions and the other
 * feeds underneath.
 */
import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { VisualKey } from "@acme/validators";

import type { GlyphName } from "../debate/glyphs";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "../debate/glyphs";
import { D, haptic } from "../debate/kit";
import { SubjectArt } from "../viz/SubjectArt";

export type Feed = "all" | "measure" | "bill" | "saved";

export interface MenuEntry {
  id: string;
  label: string;
  glyph: GlyphName;
  on?: boolean;
  onPress: () => void;
}

export interface MenuSuggestion {
  id: string;
  label: string;
  detail: string;
  subject: VisualKey;
  onPress: () => void;
}

export interface MenuProps {
  suggested: MenuSuggestion[];
  onSeeAll: () => void;
  feeds: MenuEntry[];
  /** Shown under the feeds once "See all" is pressed. */
  more: MenuEntry[];
}

export function Drawer({
  open,
  onClose,
  menu,
  children,
}: {
  open: boolean;
  onClose: () => void;
  menu: MenuProps;
  children: React.ReactNode;
}) {
  const { t } = useAppTranslation();
  const { width } = useWindowDimensions();
  const reach = Math.round(width * 0.8);
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, {
      duration: 260,
      easing: Easing.out(Easing.cubic),
    });
  }, [open, progress]);
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * reach }],
    borderRadius: progress.value * 40,
  }));
  const dim = useAnimatedStyle(() => ({ opacity: progress.value * 0.45 }));

  return (
    <View style={s.root}>
      <View
        style={[s.menu, { width: reach }]}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? "auto" : "no-hide-descendants"}
      >
        <Menu {...menu} onClose={onClose} />
      </View>
      <Animated.View style={[s.screen, slide]}>
        <View
          style={s.fill}
          accessibilityElementsHidden={open}
          importantForAccessibility={open ? "no-hide-descendants" : "auto"}
        >
          {children}
        </View>
        <Animated.View
          style={[s.dim, dim]}
          pointerEvents={open ? "auto" : "none"}
        >
          <Pressable
            style={s.fill}
            onPress={onClose}
            accessible={open}
            accessibilityRole="button"
            accessibilityLabel={t("debatesTab.cancel")}
            testID="debates-menu-close"
          />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

function Menu({
  suggested,
  onSeeAll,
  feeds,
  more,
  onClose,
}: MenuProps & { onClose: () => void }) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const [all, setAll] = useState(false);
  const choose = (then: () => void) => () => {
    haptic.tap();
    onClose();
    then();
  };
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 24,
        paddingHorizontal: 18,
      }}
    >
      <Text style={s.title} accessibilityRole="header">
        {t("debatesTab.questions")}
      </Text>
      {suggested.length ? (
        <>
          <Heading
            label={t("debatesTab.suggested")}
            action={t("debatesTab.seeAll")}
            onPress={choose(onSeeAll)}
          />
          {suggested.map((item) => (
            <Pressable
              key={item.id}
              onPress={choose(item.onPress)}
              style={({ pressed }) => [s.suggestion, pressed && s.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${item.label}. ${item.detail}`}
            >
              <SubjectArt subject={item.subject} seed={item.id} style={s.art} />
              <View style={s.words}>
                <Text style={s.label} numberOfLines={1}>
                  {item.label}
                </Text>
                <Text style={s.detail} numberOfLines={1}>
                  {item.detail}
                </Text>
              </View>
            </Pressable>
          ))}
        </>
      ) : null}
      <Heading
        label={t("debatesTab.otherFeeds")}
        action={t(all ? "debatesTab.showLess" : "debatesTab.seeAll")}
        onPress={() => {
          haptic.tap();
          setAll(!all);
        }}
      />
      {(all ? [...feeds, ...more] : feeds).map((entry) => (
        <Pressable
          key={entry.id}
          onPress={choose(entry.onPress)}
          style={({ pressed }) => [s.entry, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityState={{ selected: !!entry.on }}
          testID={`debates-menu-${entry.id}`}
        >
          <View style={s.symbol}>
            <Glyph name={entry.glyph} size={28} color={D.text} />
          </View>
          <Text style={[s.label, s.words]}>{entry.label}</Text>
          {entry.on ? <Glyph name="checked" size={18} color={D.text} /> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Heading({
  label,
  action,
  onPress,
}: {
  label: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <View style={s.heading}>
      <Text style={s.section}>{label}</Text>
      <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button">
        <Text style={s.section}>{action}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: D.bg },
  fill: { flex: 1 },
  menu: { position: "absolute", top: 0, bottom: 0, left: 0 },
  screen: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: D.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: D.line,
  },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: "#8E8E93" },
  title: { color: D.name, fontSize: 28, fontWeight: "800" },
  heading: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 28,
    marginBottom: 8,
  },
  section: { color: D.muted, fontSize: 15, fontWeight: "500" },
  suggestion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
  },
  art: { width: 30, height: 30, borderRadius: 8 },
  words: { flex: 1 },
  label: { color: D.name, fontSize: 17, fontWeight: "600", lineHeight: 22 },
  detail: { color: D.muted, fontSize: 15, lineHeight: 20 },
  entry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    minHeight: 62,
  },
  symbol: { width: 34, alignItems: "center" },
  pressed: { opacity: 0.6 },
});
