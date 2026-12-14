/** One person's "changed my mind": who, when, the parts that did it, and why. */
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useRouter } from "expo-router";

import type { RouterOutputs } from "~/utils/api";
import { ShareMindButton } from "~/components/share/ShareMindButton";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D, enterRow, PressScale } from "../kit";
import { Age, Initials } from "./parts";

type MindChange = RouterOutputs["debate"]["why"]["mindChanges"][number];

export function MindChangeRow({
  change,
  postId,
}: {
  change: MindChange;
  postId: string;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const { author } = change;
  const name =
    author.kind === "person"
      ? author.isYou
        ? t("karma.you")
        : author.name
      : t("karma.deleted");
  const openProfile =
    author.kind === "person"
      ? () =>
          router.push({
            pathname: "/debate/profile/[userId]",
            params: { userId: author.id },
          })
      : undefined;

  return (
    <Animated.View entering={enterRow} style={styles.row}>
      <PressScale
        onPress={openProfile}
        disabled={!openProfile}
        accessibilityRole="link"
        accessibilityLabel={name}
        accessibilityHint={
          openProfile ? t("karma.why.openProfile", { name }) : undefined
        }
        hitSlop={6}
      >
        <Initials name={author.kind === "person" ? author.name : null} />
      </PressScale>
      <View style={styles.body}>
        <View style={styles.head}>
          <Text
            style={styles.name}
            onPress={openProfile}
            accessibilityRole={openProfile ? "link" : "text"}
            numberOfLines={1}
          >
            {name}
          </Text>
          <Age date={change.createdAt} />
        </View>
        {change.note ? <Text style={styles.note}>{change.note}</Text> : null}
        {change.parts.length > 0 ? (
          <View style={styles.parts}>
            <Text style={styles.partsLabel}>
              {t("karma.why.parts", { count: change.parts.length })}
            </Text>
            {change.parts.map((part, i) => (
              <View key={i} style={styles.part}>
                <Text style={styles.partText}>“{part.text}”</Text>
                {part.type === "source" ? (
                  <Text style={styles.partSource}>
                    {t("karma.why.fromSource")}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
        {author.kind === "person" && author.isYou ? (
          <ShareMindButton postId={postId} />
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, paddingVertical: 12 },
  body: { flex: 1, gap: 6 },
  head: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  name: { flex: 1, color: D.text, fontSize: 16, fontWeight: "600" },
  note: { color: D.text, fontSize: 16, lineHeight: 22 },
  parts: { gap: 6, marginTop: 2 },
  partsLabel: { color: D.muted, fontSize: 13, fontWeight: "600" },
  part: {
    borderLeftWidth: 2,
    borderLeftColor: D.faint,
    paddingLeft: 10,
    gap: 2,
  },
  partText: { color: D.muted, fontSize: 15, lineHeight: 21 },
  partSource: { color: D.faint, fontSize: 13 },
});
