/**
 * The inside of a question, laid out as a thread: a title bar, the two votes as
 * cards to swipe between and the way back to the reader page.
 */
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { VisualKey } from "@acme/validators";

import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "./glyphs";
import { D, haptic } from "./kit";

export function ThreadTop({
  title,
  detail,
}: {
  title: string;
  detail?: string | null;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.top, { paddingTop: insets.top }]}>
      <View style={s.topRow}>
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
      style={({ pressed }) => [s.reader, pressed && { opacity: 0.7 }]}
      accessibilityRole="link"
      testID="debate-reader"
    >
      <Glyph name="read" size={20} color={D.text} />
      <Text style={s.readerText} maxFontSizeMultiplier={1.4}>
        {t("debatesTab.read")}
      </Text>
      <Glyph name="go" size={16} color={D.muted} />
    </Pressable>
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

const GAP = 10;

const s = StyleSheet.create({
  top: {
    backgroundColor: D.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  topRow: { flexDirection: "row", alignItems: "center", minHeight: 58 },
  topMiddle: { flex: 1, alignItems: "center" },
  title: { color: D.name, fontSize: 17, fontWeight: "700" },
  detail: { color: D.muted, fontSize: 13, marginTop: 1 },
  reader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    borderRadius: 14,
    paddingHorizontal: 16,
    marginTop: 18,
    backgroundColor: "#1C1C1C",
  },
  readerText: { flex: 1, color: D.name, fontSize: 16, fontWeight: "600" },
  strip: { marginTop: 20, marginHorizontal: -16 },
  cards: { paddingHorizontal: 16, gap: GAP },
  card: { borderRadius: 18, overflow: "hidden" },
  art: { width: "100%", aspectRatio: 1.35 },
  words: { flex: 1, padding: 18, gap: 8 },
  vote: { fontSize: 15, fontWeight: "700" },
  meaning: { color: D.text, fontSize: 16, lineHeight: 23 },
});
