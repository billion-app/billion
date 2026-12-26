/**
 * The drawer behind the two-line button, laid out as Threads lays out its own:
 * the screen slides aside and dims. Underneath, a reader can search every
 * question, see what is waiting on them, keep questions and switch feeds.
 */
import { useEffect, useState } from "react";
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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

import type { DebateMascot, VisualKey } from "@acme/validators";

import type { GlyphName } from "../debate/glyphs";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "../debate/glyphs";
import { Face } from "../debate/karma/parts";
import { D, haptic } from "../debate/kit";
import { SubjectArt } from "../viz/SubjectArt";
import { YourArguments } from "./YourArguments";

export type Feed = "all" | "measure" | "bill" | "saved";

export interface MenuEntry {
  id: string;
  label: string;
  glyph: GlyphName;
  on?: boolean;
  /** How many questions the feed holds. */
  count?: number;
  onPress: () => void;
}

export interface MenuQuestion {
  id: string;
  /** "Prop 3". */
  label: string;
  /** What it is about, in the measure's own plain title. */
  detail: string;
  subject: VisualKey;
  /** Takes on it and who wrote them; absent until a person has written. */
  takes?: {
    label: string;
    people: { id: string; name: string; mascot: DebateMascot | null }[];
  };
  saved: boolean;
  onSave: () => void;
  onPress: () => void;
}

export interface MenuProps {
  /** Every question, best suggestion first. */
  questions: MenuQuestion[];
  /** Answers the reader owes, when there are any. */
  waiting?: { label: string; onPress: () => void };
  feeds: MenuEntry[];
  /** Shown under the feeds once "See all" is pressed. */
  more: MenuEntry[];
}

/** How many suggestions show before "See all". */
const SUGGESTED = 4;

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
        <Menu {...menu} open={open} onClose={onClose} />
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
  questions,
  waiting,
  feeds,
  more,
  open,
  onClose,
}: MenuProps & { open: boolean; onClose: () => void }) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const [all, setAll] = useState(false);
  const [everyFeed, setEveryFeed] = useState(false);
  const [query, setQuery] = useState("");
  // A closed drawer forgets the search, so it opens clean next time.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setQuery("");
      setAll(false);
    }
  }
  useEffect(() => {
    if (!open) Keyboard.dismiss();
  }, [open]);

  const choose = (then: () => void) => () => {
    haptic.tap();
    onClose();
    then();
  };
  const needle = query.trim().toLocaleLowerCase();
  const found = questions.filter((q) =>
    `${q.label} ${q.detail}`.toLocaleLowerCase().includes(needle),
  );
  const saved = questions.filter((q) => q.saved);
  const rest = questions.filter((q) => !q.saved);
  const row = (item: MenuQuestion) => (
    <Question key={item.id} item={item} onPress={choose(item.onPress)} />
  );

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 24,
        paddingHorizontal: 18,
      }}
    >
      <Text style={s.title} accessibilityRole="header">
        {t("debatesTab.questions")}
      </Text>
      <View style={s.search}>
        <Glyph name="search" size={17} color={D.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t("debatesTab.search")}
          placeholderTextColor={D.muted}
          style={s.input}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
          accessibilityLabel={t("debatesTab.search")}
          testID="debates-menu-search"
        />
      </View>

      {needle ? (
        found.length ? (
          <View style={s.found}>{found.map(row)}</View>
        ) : (
          <Text style={[s.section, s.found]}>{t("debatesTab.noResults")}</Text>
        )
      ) : (
        <>
          {waiting ? (
            <Pressable
              onPress={choose(waiting.onPress)}
              style={({ pressed }) => [s.waiting, pressed && s.pressed]}
              accessibilityRole="button"
              testID="debates-menu-waiting"
            >
              <Glyph name="heart" size={22} color={D.no} />
              <Text style={[s.label, s.words]}>{waiting.label}</Text>
              <Glyph name="go" size={14} color={D.muted} />
            </Pressable>
          ) : null}
          <YourArguments open={open} onLeave={onClose} />
          {saved.length ? (
            <>
              <Heading label={t("debatesTab.saved")} />
              {saved.map(row)}
            </>
          ) : null}
          {rest.length ? (
            <>
              <Heading
                label={t("debatesTab.suggested")}
                action={
                  rest.length > SUGGESTED
                    ? t(all ? "debatesTab.showLess" : "debatesTab.seeAll")
                    : undefined
                }
                onPress={() => {
                  haptic.tap();
                  setAll(!all);
                }}
              />
              {(all ? rest : rest.slice(0, SUGGESTED)).map(row)}
            </>
          ) : null}
          <Heading
            label={t("debatesTab.otherFeeds")}
            action={t(everyFeed ? "debatesTab.showLess" : "debatesTab.seeAll")}
            onPress={() => {
              haptic.tap();
              setEveryFeed(!everyFeed);
            }}
          />
          {(everyFeed ? [...feeds, ...more] : feeds).map((entry) => (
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
              {entry.on ? (
                <Glyph name="checked" size={18} color={D.text} />
              ) : entry.count ? (
                <Text style={s.section}>{entry.count}</Text>
              ) : null}
            </Pressable>
          ))}
        </>
      )}
    </ScrollView>
  );
}

function Question({
  item,
  onPress,
}: {
  item: MenuQuestion;
  onPress: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    <View style={s.question}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [s.open, pressed && s.pressed]}
        accessibilityRole="button"
        accessibilityLabel={[item.label, item.detail, item.takes?.label]
          .filter(Boolean)
          .join(". ")}
      >
        <SubjectArt subject={item.subject} seed={item.id} style={s.art} />
        <View style={s.words}>
          <Text style={s.label} numberOfLines={1}>
            {item.label}
          </Text>
          <Text style={s.detail} numberOfLines={3}>
            {item.detail}
          </Text>
          {item.takes ? (
            <View style={s.takes}>
              {item.takes.people.map((person) => (
                <Face
                  key={person.id}
                  name={person.name}
                  mascot={person.mascot}
                  size={18}
                />
              ))}
              <Text style={s.takesLabel}>{item.takes.label}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        onPress={item.onSave}
        hitSlop={8}
        style={s.save}
        accessibilityRole="button"
        accessibilityLabel={t("debatesTab.save")}
        accessibilityState={{ selected: item.saved }}
      >
        <Glyph
          name="bookmark"
          size={20}
          color={item.saved ? D.accent : D.muted}
        />
      </Pressable>
    </View>
  );
}

function Heading({
  label,
  action,
  onPress,
}: {
  label: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <View style={s.heading}>
      <Text style={s.section}>{label}</Text>
      {action ? (
        <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button">
          <Text style={s.section}>{action}</Text>
        </Pressable>
      ) : null}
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
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 40,
    marginTop: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: D.card,
  },
  input: { flex: 1, color: D.text, fontSize: 16, padding: 0 },
  found: { marginTop: 14 },
  waiting: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 52,
    marginTop: 14,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: D.card,
  },
  question: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  open: { flex: 1, flexDirection: "row", gap: 12, paddingVertical: 10 },
  art: { width: 36, height: 36, borderRadius: 10, marginTop: 3 },
  takes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 5,
  },
  takesLabel: { color: D.text, fontSize: 13, fontWeight: "600" },
  save: { width: 28, paddingTop: 12, alignItems: "flex-end" },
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
