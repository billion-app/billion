/**
 * Which question a new post answers: a card in the composer that shows it in
 * full, and the sheet it opens to choose another.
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

/** The drawing and the words, the same on the card and in the sheet. */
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

export function QuestionCard({
  item,
  onPress,
}: {
  /** Null until the writer has chosen one. */
  item: PickedQuestion | null;
  /** Absent when the post was started from a question, which stays put. */
  onPress?: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [s.card, pressed && s.pressed]}
      accessibilityRole={onPress ? "button" : "text"}
      testID="compose-question"
    >
      {item ? (
        <QuestionLine item={item} />
      ) : (
        <>
          <View style={[s.tile, s.plain]}>
            <Glyph name="plus" size={20} color={D.text} />
          </View>
          <Text style={[s.words, s.question]}>
            {t("debatesTab.pickQuestion")}
          </Text>
        </>
      )}
      {onPress ? (
        <DebateSymbol name="chevron.up.chevron.down" size={13} color={D.soft} />
      ) : null}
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
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
    backgroundColor: D.card,
  },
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
