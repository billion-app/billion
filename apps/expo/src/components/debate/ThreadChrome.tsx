/**
 * The inside of a question, laid out as a thread: a top bar, the two votes as
 * cards to swipe between, a sort line and a bar to reply from.
 */
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import type { Side, VisualKey } from "@acme/validators";

import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "./glyphs";
import { D, haptic } from "./kit";
import { barInset } from "./store";

export function ThreadTop({
  title,
  detail,
  end,
}: {
  title: string;
  detail?: string | null;
  end?: React.ReactNode;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.top, { paddingTop: insets.top }]}>
      <View style={s.topRow}>
        <Pressable
          onPress={() => router.back()}
          style={s.topSide}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("common.goBack")}
          testID="debate-back"
        >
          <Glyph name="back" size={26} color={D.text} />
        </Pressable>
        <View style={s.topMiddle} accessibilityRole="header">
          <Text style={s.title} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {title}
          </Text>
          {detail ? (
            <Text
              style={s.detail}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
            >
              {detail}
            </Text>
          ) : null}
        </View>
        <View style={[s.topSide, s.topEnd]}>{end}</View>
      </View>
    </View>
  );
}

/** What each vote does, on two cards wide enough that the second peeks in. */
export function SideCards({
  subject,
  seed,
  yes,
  no,
}: {
  subject: VisualKey;
  seed: string;
  yes: string | undefined;
  no: string | undefined;
}) {
  const { t } = useAppTranslation();
  const { width } = useWindowDimensions();
  const card = Math.round(width * 0.74);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={card + GAP}
      style={s.strip}
      contentContainerStyle={s.cards}
    >
      {(["yes", "no"] as const).map((side) => {
        const color = side === "yes" ? D.yes : D.no;
        return (
          <View key={side} style={[s.card, { width: card }]} accessible>
            <SubjectArt
              subject={subject}
              seed={`${seed}-${side}`}
              style={s.art}
            />
            <View style={[s.words, { backgroundColor: `${color}1F` }]}>
              <Text style={[s.vote, { color }]} maxFontSizeMultiplier={1.4}>
                {t(`debatesTab.means.${side}`)}
              </Text>
              <Text style={s.meaning} maxFontSizeMultiplier={1.4}>
                {side === "yes" ? yes : no}
              </Text>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

export type Sort = "all" | Side;
const SORTS = ["all", "yes", "no"] as const;

/** "All ⌄" on the left, what you owe an answer to on the right. */
export function SortLine({
  sort,
  onSort,
  owed,
  onActivity,
}: {
  sort: Sort;
  onSort: (next: Sort) => void;
  owed: number;
  onActivity: () => void;
}) {
  const { t } = useAppTranslation();
  const [open, setOpen] = useState(false);
  return (
    <View style={s.sort}>
      <View style={s.sortRow}>
        <Pressable
          onPress={() => {
            haptic.tap();
            setOpen(!open);
          }}
          style={s.sortButton}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          testID="debate-sort"
        >
          <Text style={s.sortText} maxFontSizeMultiplier={1.4}>
            {t(`debate.tab.${sort}`)}
          </Text>
          <Glyph name={open ? "up" : "down"} size={16} color={D.text} />
        </Pressable>
        <Pressable
          onPress={onActivity}
          style={s.sortButton}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={
            owed
              ? t("debate.inboxCount", { count: owed })
              : t("debate.inbox.title")
          }
          testID="debate-inbox"
        >
          <Text style={s.activity} maxFontSizeMultiplier={1.4}>
            {t("debate.inbox.title")}
            {owed ? ` · ${owed > 99 ? "99+" : owed}` : ""}
          </Text>
          <Glyph name="go" size={14} color={D.muted} />
        </Pressable>
      </View>
      {open
        ? SORTS.map((id) => (
            <Pressable
              key={id}
              onPress={() => {
                haptic.tap();
                setOpen(false);
                onSort(id);
              }}
              style={s.option}
              accessibilityRole="button"
              accessibilityState={{ selected: id === sort }}
              testID={`debate-sort-${id}`}
            >
              <Text style={s.optionText} maxFontSizeMultiplier={1.4}>
                {t(`debate.tab.${id}`)}
              </Text>
              {id === sort ? (
                <Glyph name="checked" size={18} color={D.text} />
              ) : null}
            </Pressable>
          ))
        : null}
    </View>
  );
}

/** Room the reply bar takes at the bottom of the list. */
export const REPLY_CLEARANCE = 96;

export function ReplyBar({
  face,
  onPress,
}: {
  face: React.ReactNode;
  onPress: () => void;
}) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const [bar] = useState(() => Symbol("reply-bar"));
  return (
    <View
      style={[s.replyWrap, { paddingBottom: Math.max(insets.bottom - 8, 12) }]}
      // Toasts rest above whatever bar is on screen.
      onLayout={(event) => barInset.set(bar, event.nativeEvent.layout.height)}
      ref={(node) => (node ? undefined : barInset.set(bar, null))}
    >
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [s.reply, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        accessibilityLabel={t("debate.addArgument.a11y")}
        testID="debate-write"
      >
        {face}
        <Text style={s.replyText} maxFontSizeMultiplier={1.3}>
          {t("debatesTab.addReply")}
        </Text>
      </Pressable>
    </View>
  );
}

const GAP = 10;

const s = StyleSheet.create({
  top: {
    backgroundColor: D.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  topRow: { flexDirection: "row", alignItems: "center", minHeight: 58 },
  topSide: {
    width: 76,
    height: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  topEnd: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  topMiddle: { flex: 1, alignItems: "center" },
  title: { color: D.name, fontSize: 17, fontWeight: "700" },
  detail: { color: D.muted, fontSize: 13, marginTop: 1 },
  strip: { marginTop: 20, marginHorizontal: -16 },
  cards: { paddingHorizontal: 16, gap: GAP },
  card: { borderRadius: 18, overflow: "hidden" },
  art: { width: "100%", aspectRatio: 1.35 },
  words: { flex: 1, padding: 18, gap: 8 },
  vote: { fontSize: 15, fontWeight: "700" },
  meaning: { color: D.text, fontSize: 16, lineHeight: 23 },
  sort: {
    marginHorizontal: -16,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.line,
  },
  sortRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 56,
  },
  sortButton: { flexDirection: "row", alignItems: "center", gap: 6 },
  sortText: { color: D.name, fontSize: 16, fontWeight: "700" },
  activity: { color: D.muted, fontSize: 15 },
  option: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 44,
  },
  optionText: { color: D.text, fontSize: 16 },
  replyWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: D.bg,
  },
  reply: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 52,
    borderRadius: 26,
    paddingHorizontal: 12,
    backgroundColor: "#222222",
  },
  replyText: { color: D.muted, fontSize: 16 },
});
