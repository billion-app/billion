/**
 * The inside of a question, laid out as a thread: a title bar and what a Yes
 * vote does.
 */
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D } from "./kit";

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

/** What a Yes vote does, in one sentence. No is its opposite. */
export function YesMeaning({ text }: { text: string | undefined }) {
  const { t } = useAppTranslation();
  if (!text) return null;
  return (
    <Text style={s.meaning} maxFontSizeMultiplier={1.4}>
      <Text style={s.vote}>{t("debate.tab.yes")} </Text>
      {text}
    </Text>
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
  meaning: { color: D.soft, fontSize: 15, lineHeight: 21, marginTop: 8 },
  vote: { color: D.yes, fontWeight: "700" },
});
