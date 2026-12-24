/**
 * The inside of a question, laid out as a thread: a title bar, what each vote
 * does and the way back to the reader page.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "./glyphs";
import { D, haptic } from "./kit";

export function ThreadTop({
  title,
  detail,
  end,
}: {
  title: string;
  detail?: string | null;
  end?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.top, { paddingTop: insets.top }]}>
      <View style={s.topRow}>
        <View style={s.topSide} />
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

/** From the argument back to the plain-words page about the same thing. */
export function ReaderLink({ onPress }: { onPress: () => void }) {
  const { t } = useAppTranslation();
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [s.reader, pressed && { opacity: 0.6 }]}
      hitSlop={6}
      accessibilityRole="link"
      testID="debate-reader"
    >
      <Glyph name="read" size={17} color={D.yes} />
      <Text style={s.readerText} maxFontSizeMultiplier={1.4}>
        {t("debatesTab.read")}
      </Text>
    </Pressable>
  );
}

/** What each vote does, one short row each. */
export function VoteMeanings({
  yes,
  no,
}: {
  yes: string | undefined;
  no: string | undefined;
}) {
  const { t } = useAppTranslation();
  return (
    <View style={s.votes}>
      {(["yes", "no"] as const).map((side) => (
        <View key={side} style={s.voteRow} accessible>
          <Text
            style={[s.vote, { color: side === "yes" ? D.yes : D.no }]}
            maxFontSizeMultiplier={1.4}
          >
            {t(`debate.tab.${side}`)}
          </Text>
          <Text style={s.meaning} maxFontSizeMultiplier={1.4}>
            {side === "yes" ? yes : no}
          </Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  top: {
    backgroundColor: D.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  topRow: { flexDirection: "row", alignItems: "center", minHeight: 48 },
  topSide: { width: 56, height: 44, justifyContent: "center" },
  topEnd: { alignItems: "flex-end", paddingRight: 16 },
  topMiddle: { flex: 1, alignItems: "center" },
  title: { color: D.name, fontSize: 16, fontWeight: "700" },
  detail: { color: D.muted, fontSize: 13 },
  reader: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    minHeight: 36,
    marginTop: 4,
  },
  readerText: { color: D.yes, fontSize: 15 },
  votes: { marginTop: 8, gap: 8 },
  voteRow: { flexDirection: "row", gap: 10 },
  vote: { minWidth: 30, fontSize: 14, lineHeight: 19, fontWeight: "700" },
  meaning: { flex: 1, color: D.soft, fontSize: 14, lineHeight: 19 },
});
