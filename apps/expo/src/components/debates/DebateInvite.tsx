/**
 * The way from a proposition's reader page into its debate. Shown only where
 * the question has one to open.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { Glyph } from "../debate/glyphs";
import { D, haptic } from "../debate/kit";
import { Mascot } from "../debate/Mascot";
import { openTopic } from "./TopicRow";

const FACE = 32;

export function DebateInvite({
  number,
  inline,
}: {
  number: string | undefined;
  /** Inside the page's text, not pinned to the bottom of the screen. */
  inline?: boolean;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topics = useQuery(trpc.debate.topics.queryOptions());
  const topic = topics.data?.find(
    (entry) =>
      entry.source.kind === "measure" && entry.source.number === number,
  );
  if (!topic || !number) return null;
  const title = t("debatesTab.invite", { number });
  return (
    <View
      style={
        inline ? null : [s.bar, { paddingBottom: Math.max(insets.bottom, 12) }]
      }
    >
      <Pressable
        onPress={() => {
          haptic.tap();
          openTopic(router, topic);
        }}
        style={({ pressed }) => [s.button, pressed && s.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${t("debatesTab.inviteAsk")}`}
        testID={inline ? "proposition-debate-inline" : "proposition-debate"}
      >
        <View style={s.faces}>
          <Mascot name="yes" mascot="heart" size={FACE} />
          <View style={s.second}>
            <Mascot name="no" mascot="moon" size={FACE} />
          </View>
        </View>
        <View style={s.words}>
          <Text style={s.title} maxFontSizeMultiplier={1.4}>
            {title}
          </Text>
          <Text style={s.ask} maxFontSizeMultiplier={1.4}>
            {t("debatesTab.inviteAsk")}
          </Text>
        </View>
        <Glyph name="go" size={16} color="#000000" />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: "#000000",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.line,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.985 }] },
  faces: { flexDirection: "row" },
  second: { marginLeft: -10 },
  words: { flex: 1 },
  title: { color: "#000000", fontSize: 16, fontWeight: "700" },
  ask: { color: "#3A3A3C", fontSize: 14 },
});
