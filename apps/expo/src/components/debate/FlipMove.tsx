/**
 * The score on an argument: how many readers it changed the mind of. Tapping
 * it says this one changed yours.
 */
import { Pressable, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useParticipate } from "./actions";
import { Glyph } from "./glyphs";
import { D, haptic } from "./kit";

export function FlipMove({ postId, count }: { postId: string; count: number }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const participate = useParticipate();
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        participate(t("debate.signIn.mind"), () =>
          router.push({ pathname: "/debate/mind", params: { postId } }),
        );
      }}
      style={s.move}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${t("debate.mind.button")}, ${count}`}
      testID={`debate-flip-${postId}`}
    >
      <Glyph name="flip" size={20} color={D.text} />
      <Text style={s.count} maxFontSizeMultiplier={1.4}>
        {count || t("debatesTab.flip")}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  move: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 36,
    paddingHorizontal: 8,
  },
  count: { color: D.muted, fontSize: 13 },
});
