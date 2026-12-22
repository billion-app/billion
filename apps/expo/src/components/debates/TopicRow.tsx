import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import type { AppTranslate } from "~/i18n/app-strings";
import type { RouterOutputs } from "~/utils/api";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D, PressScale } from "../debate/kit";
import { Mascot } from "../debate/Mascot";

export type DebateTopic = RouterOutputs["debate"]["topics"][number];

const SOURCE_LABEL: Record<
  DebateTopic["source"]["kind"],
  (source: DebateTopic["source"], t: AppTranslate) => string
> = {
  measure: (source, t) => t("debatesTab.measure", { number: source.number }),
  bill: (source, t) => `${source.number} · ${t("debate.bill.question")}`,
};

const FACE = 24;

export function TopicRow({ topic }: { topic: DebateTopic }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const source = SOURCE_LABEL[topic.source.kind](topic.source, t);
  const counts = [
    t("debatesTab.arguments", { count: topic.argumentCount }),
    topic.replyCount
      ? t("debatesTab.replies", { count: topic.replyCount })
      : t("debatesTab.noReplies"),
  ].join(" · ");

  const open = () => {
    const to = topic.open;
    if (to.kind === "debate")
      router.push({ pathname: "/debate/[id]", params: { id: to.id } });
    else
      router.push({
        pathname: "/debate/measure/[number]/[cruxId]",
        params: {
          number: to.number,
          cruxId: to.cruxId,
          electionDate: to.electionDate,
        },
      });
  };

  return (
    <PressScale
      onPress={open}
      style={s.row}
      accessibilityRole="button"
      accessibilityLabel={[topic.question, source, counts].join(". ")}
      testID="debate-topic"
    >
      <Text style={s.source} maxFontSizeMultiplier={1.6}>
        {source}
      </Text>
      <Text style={s.question} maxFontSizeMultiplier={1.6}>
        {topic.question}
      </Text>
      <View style={s.meta}>
        {topic.people.length ? (
          <View style={s.faces}>
            {topic.people.map((person, index) => (
              <View key={person.id} style={[s.face, index > 0 && s.overlapped]}>
                <Mascot name={person.name} mascot={person.mascot} size={FACE} />
              </View>
            ))}
          </View>
        ) : null}
        <Text style={s.counts} maxFontSizeMultiplier={1.6}>
          {counts}
        </Text>
      </View>
    </PressScale>
  );
}

const s = StyleSheet.create({
  row: {
    paddingVertical: 16,
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  source: { color: D.muted, fontSize: 13, fontWeight: "600" },
  question: { color: D.text, fontSize: 19, lineHeight: 25, fontWeight: "700" },
  meta: { flexDirection: "row", alignItems: "center", gap: 8 },
  faces: { flexDirection: "row" },
  face: {
    borderRadius: FACE * 0.3,
    borderWidth: 1.5,
    borderColor: D.bg,
  },
  overlapped: { marginLeft: -8 },
  counts: { color: D.muted, fontSize: 14, flexShrink: 1 },
});
