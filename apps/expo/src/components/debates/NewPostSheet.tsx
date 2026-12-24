/**
 * Starting a post, shaped like Threads' "New thread". An argument always
 * answers a question, so the sheet asks which one; the debate then opens with
 * its composer.
 */
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import type { Me } from "./kit";
import type { DebateTopic } from "./TopicRow";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D } from "../debate/kit";
import { MyFace } from "./kit";

export function NewPostSheet({
  me,
  topics,
  onPick,
  onClose,
}: {
  me: Me | null;
  topics: readonly DebateTopic[];
  onPick: (topic: DebateTopic) => void;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={s.sheet}>
        <View style={s.header}>
          <Pressable
            onPress={onClose}
            style={s.side}
            accessibilityRole="button"
            testID="debates-new-cancel"
          >
            <Text style={s.cancel}>{t("debatesTab.cancel")}</Text>
          </Pressable>
          <Text style={s.title} accessibilityRole="header">
            {t("debatesTab.newPost")}
          </Text>
          <View style={s.side} />
        </View>
        <ScrollView>
          <View style={s.author}>
            <MyFace me={me} size={36} />
            <View style={s.main}>
              <Text style={s.name}>{me?.name ?? t("debatesTab.guest")}</Text>
              <Text style={s.grey}>{t("debatesTab.pick")}</Text>
            </View>
          </View>
          {topics.map((topic) => (
            <Pressable
              key={topic.key}
              onPress={() => onPick(topic)}
              style={({ pressed }) => [s.topic, pressed && s.pressed]}
              accessibilityRole="button"
              testID="debates-new-topic"
            >
              <Text style={s.question}>{topic.question}</Text>
              <Text style={s.grey}>
                {topic.source.kind === "measure"
                  ? t("debatesTab.prop", { number: topic.source.number })
                  : topic.source.number}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: D.sheet },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  side: { width: 72, minHeight: 44, justifyContent: "center" },
  cancel: { color: D.text, fontSize: 16 },
  title: {
    flex: 1,
    textAlign: "center",
    color: D.text,
    fontSize: 16,
    fontWeight: "700",
  },
  author: { flexDirection: "row", gap: 12, padding: 16 },
  main: { flex: 1 },
  name: { color: D.name, fontSize: 15, fontWeight: "600", lineHeight: 21 },
  grey: { color: D.muted, fontSize: 15, lineHeight: 21 },
  topic: {
    marginLeft: 64,
    paddingRight: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  question: { color: D.text, fontSize: 15, lineHeight: 21 },
  pressed: { opacity: 0.6 },
});
