/** A recent post or mind change on a profile; opens its thread. */
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import type { Activity } from "./profile-view";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D, PressScale, VERB } from "../kit";
import { Age, Initials } from "./parts";

export function ActivityRow({ item, name }: { item: Activity; name: string }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const postId = item.type === "post" ? item.id : item.postId;
  const verb =
    item.type === "post"
      ? // The same past-tense verb a thread shows: "challenged".
        t(`debate.verb.${item.kind}.past`)
      : t("karma.mindChanged");
  const text =
    item.type === "post"
      ? item.excerpt
      : item.note?.trim()
        ? item.note
        : t("karma.profile.changedOn", { excerpt: item.excerpt });

  return (
    <PressScale
      style={styles.row}
      scaleTo={0.985}
      onPress={() =>
        router.push({
          pathname: "/debate/post/[postId]",
          params: { postId },
        })
      }
      accessibilityRole="link"
      accessibilityLabel={`${name} ${verb}. ${item.debateQuestion}. ${text}`}
      accessibilityHint={t("karma.profile.openPost")}
    >
      <Initials name={name} />
      <View style={styles.body}>
        <View style={styles.head}>
          <Text style={styles.headText}>
            <Text style={styles.name}>{name}</Text>
            {"  "}
            <Text
              style={{
                color: item.type === "post" ? VERB[item.kind].color : D.text,
              }}
            >
              {verb}
            </Text>
          </Text>
          <Age date={item.createdAt} />
        </View>
        <Text style={styles.question} numberOfLines={2}>
          {item.debateQuestion}
        </Text>
        <Text style={styles.text}>{text}</Text>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.hair,
  },
  body: { flex: 1, gap: 4 },
  head: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  headText: { flex: 1, fontSize: 16 },
  name: { color: D.text, fontWeight: "600" },
  question: { color: D.muted, fontSize: 15, lineHeight: 20 },
  text: { color: D.text, fontSize: 16, lineHeight: 22 },
});
