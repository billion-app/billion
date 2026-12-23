/**
 * "Challenge a friend": sends one argument as a link that opens on it, so the
 * person who gets it can answer. The message quotes nothing, because one
 * side's words never travel without the other's.
 */
import { Pressable, StyleSheet, Text } from "react-native";
import { useQuery } from "@tanstack/react-query";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { appShareUrl, shareLink } from "~/utils/share";
import { Glyph } from "../debate/glyphs";
import { D, haptic } from "../debate/kit";

export function ChallengeButton({
  debateId,
  postId,
  question,
  mine,
}: {
  debateId: string;
  postId: string;
  question: string;
  mine: boolean;
}) {
  const { t, language } = useAppTranslation();
  const viewer = useQuery(trpc.debate.viewer.queryOptions()).data;
  const send = () => {
    haptic.tap();
    const url = appShareUrl(
      {
        kind: "challenge",
        debateId,
        postId,
        from: viewer?.signedIn ? viewer.name : undefined,
      },
      "challenge",
      language,
    );
    if (!url) return;
    void shareLink(
      url,
      t(
        mine
          ? "shareDebate.message.challengeMine"
          : "shareDebate.message.challenge",
        { question },
      ),
      { content_id: postId, content_type: "argument", surface: "challenge" },
    );
  };
  // On their own argument the row is empty, so there is room to say it all.
  // Elsewhere it sits beside the thumbs, and "Challenge" alone would read as
  // challenging the argument, which is a kind of reply.
  return (
    <Pressable
      onPress={send}
      accessibilityRole="button"
      accessibilityLabel={t("shareDebate.challenge")}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [styles.move, pressed && styles.pressed]}
    >
      <Glyph name="toss" size={18} color={D.text} />
      <Text style={styles.text} maxFontSizeMultiplier={1.6}>
        {t(mine ? "shareDebate.challenge" : "shareDebate.send")}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  move: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 8,
  },
  pressed: { opacity: 0.4 },
  text: { color: D.text, fontSize: 13, fontWeight: "600" },
});
