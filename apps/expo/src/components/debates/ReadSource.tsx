/**
 * The way from a debate back to what is being debated. A labelled card, like a
 * link preview, so reading and arguing read as one place.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "../debate/glyphs";
import { D } from "../debate/kit";

export function ReadSource({
  name,
  onPress,
}: {
  /** "Prop 1" or a bill's number. */
  name: string;
  onPress: () => void;
}) {
  const { t } = useAppTranslation();
  const title = t("debatesTab.readSource", { name });
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.card, pressed && s.pressed]}
      accessibilityRole="link"
      accessibilityLabel={`${title}. ${t("debatesTab.read")}`}
      testID="debate-reader"
    >
      <Glyph name="read" size={24} color={D.text} />
      <View style={s.words}>
        <Text style={s.title} maxFontSizeMultiplier={1.4}>
          {title}
        </Text>
        <Text style={s.sub} maxFontSizeMultiplier={1.4}>
          {t("debatesTab.read")}
        </Text>
      </View>
      <Glyph name="go" size={16} color={D.muted} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#3A3A3D",
  },
  pressed: { opacity: 0.6 },
  words: { flex: 1 },
  title: { color: D.text, fontSize: 16, fontWeight: "700" },
  sub: { color: D.muted, fontSize: 14 },
});
