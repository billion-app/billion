/**
 * Which question a new post answers: a tag beside the writer's name with the
 * question under it, and the sheet the tag opens to choose another.
 */
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import type { DebateTopic } from "../debates/TopicRow";
import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "./glyphs";
import { D, DebateSymbol, SYMBOL } from "./kit";
import { BottomSheet } from "./ReplySheet";
import { measureSubject, useMeasureRecord } from "./useMeasureSubject";

export interface PickedQuestion {
  question: string;
  /** "43" for a measure. */
  measure?: string;
  /** "H.R. 1234" for a bill. */
  bill?: string;
  /** Picks the colour behind the drawing. */
  seed: string;
}

export const questionOfTopic = (topic: DebateTopic): PickedQuestion => ({
  question: topic.question,
  seed: topic.key,
  ...(topic.source.kind === "measure"
    ? { measure: topic.source.number }
    : { bill: topic.source.number }),
});

/** One question in the sheet: its drawing, what it is, and the words. */
function QuestionLine({ item }: { item: PickedQuestion }) {
  const { t } = useAppTranslation();
  const record = useMeasureRecord(item.measure);
  const name = item.measure
    ? t("debatesTab.prop", { number: item.measure })
    : item.bill;
  return (
    <>
      {item.measure ? (
        <SubjectArt
          subject={measureSubject(record, item.question)}
          seed={item.seed}
          style={s.tile}
        />
      ) : (
        <View style={[s.tile, s.plain]}>
          <DebateSymbol
            name={item.bill ? "doc.text" : "scalemass"}
            size={18}
            color={D.text}
          />
        </View>
      )}
      <View style={s.words}>
        {name ? (
          <Text style={s.name} maxFontSizeMultiplier={1.6}>
            {name}
          </Text>
        ) : null}
        <Text style={s.question} maxFontSizeMultiplier={1.6}>
          {item.question}
        </Text>
      </View>
    </>
  );
}

export function QuestionHeading({
  writer,
  item,
  onPress,
}: {
  writer: string;
  /** Null until the writer has chosen one. */
  item: PickedQuestion | null;
  /** Absent when the post was started from a question, which stays put. */
  onPress?: () => void;
}) {
  const { t } = useAppTranslation();
  const record = useMeasureRecord(item?.measure);
  const tag = !item
    ? t("debatesTab.pickQuestion")
    : item.measure
      ? t("debatesTab.prop", { number: item.measure })
      : item.bill;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={8}
      style={({ pressed }) => pressed && s.pressed}
      accessibilityRole={onPress ? "button" : "text"}
      testID="compose-question"
    >
      <View style={s.head}>
        <Text style={s.writer} numberOfLines={1}>
          {writer}
        </Text>
        <Glyph name="go" size={11} color={D.soft} />
        {item?.measure ? (
          <SubjectArt
            subject={measureSubject(record, item.question)}
            seed={item.seed}
            style={s.dot}
          />
        ) : null}
        {tag ? <Text style={s.tag}>{tag}</Text> : null}
        {onPress ? (
          <DebateSymbol name="chevron.down" size={10} color={D.soft} />
        ) : null}
      </View>
      {item ? <Text style={s.asked}>{item.question}</Text> : null}
    </Pressable>
  );
}

export function QuestionSheet({
  topics,
  current,
  onPick,
  onClose,
}: {
  /** Undefined while they load. */
  topics: readonly DebateTopic[] | undefined;
  current: string | undefined;
  onPick: (topic: DebateTopic) => void;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const { height } = useWindowDimensions();
  return (
    <BottomSheet onClose={onClose}>
      <Text style={s.title} accessibilityRole="header">
        {t("debatesTab.pickQuestion")}
      </Text>
      <ScrollView style={{ maxHeight: height * 0.62 }}>
        {topics ? (
          topics.map((topic, i) => (
            <Pressable
              key={topic.key}
              onPress={() => onPick(topic)}
              style={({ pressed }) => [
                s.row,
                i > 0 && s.ruled,
                pressed && s.pressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: topic.key === current }}
            >
              <QuestionLine item={questionOfTopic(topic)} />
              {topic.key === current ? (
                <DebateSymbol name={SYMBOL.check} size={16} color={D.text} />
              ) : null}
            </Pressable>
          ))
        ) : (
          <ActivityIndicator style={s.loading} color={D.soft} />
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 6 },
  writer: {
    flexShrink: 1,
    color: D.name,
    fontSize: 15,
    fontWeight: "600",
  },
  dot: { width: 18, height: 18, borderRadius: 9 },
  tag: { color: D.name, fontSize: 15, fontWeight: "600" },
  asked: { color: D.soft, fontSize: 14, lineHeight: 19, marginTop: 3 },
  pressed: { opacity: 0.55 },
  tile: { width: 44, height: 44, borderRadius: 12 },
  plain: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.line,
  },
  words: { flex: 1, gap: 2 },
  name: { color: D.soft, fontSize: 13, fontWeight: "600" },
  question: { color: D.text, fontSize: 15, lineHeight: 20, fontWeight: "600" },
  title: {
    color: D.name,
    fontSize: 20,
    fontWeight: "700",
    paddingBottom: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
  },
  ruled: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.line,
  },
  loading: { paddingVertical: 32 },
});
