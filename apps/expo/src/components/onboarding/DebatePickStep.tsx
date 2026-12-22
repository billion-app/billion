import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import type { RouterOutputs } from "~/utils/api";
import { D } from "~/components/debate/kit";
import { FRAMEWORK_NAME } from "~/components/debate/ui";
import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { choiceA11y } from "~/utils/choice-a11y";
import { step } from "./type";

type Starter = RouterOutputs["debate"]["starters"][number];

export function DebatePickStep({
  debates,
  selected,
  onPick,
  onRetry,
}: {
  debates: readonly Starter[] | "loading" | "failed";
  selected: string | undefined;
  onPick: (id: string) => void;
  onRetry: () => void;
}) {
  const { t } = useAppTranslation();
  const loaded = typeof debates === "string" ? null : debates;
  const dek = [
    loaded?.some((debate) => debate.measure) && t("onboarding.pickDek"),
    loaded?.some((debate) => debate.bill) && t("onboarding.pickDekBill"),
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <ScrollView
      contentContainerStyle={[step.page, s.page]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[step.headline, s.headline]} accessibilityRole="header">
        {t("onboarding.pickTitle")}
      </Text>
      {dek ? <Text style={step.dek}>{dek}</Text> : null}

      <View style={s.list}>
        {loaded ? (
          loaded.map((debate) => (
            <Debate
              key={debate.id}
              debate={debate}
              selected={debate.id === selected}
              onPress={() => onPick(debate.id)}
            />
          ))
        ) : debates === "loading" ? (
          <ActivityIndicator color={D.muted} style={s.wait} />
        ) : (
          <View style={s.failed}>
            <Text style={s.note}>{t("onboarding.pickError")}</Text>
            <TouchableOpacity
              style={s.retry}
              onPress={onRetry}
              accessibilityRole="button"
            >
              <Text style={s.retryText}>{t("common.retry")}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <Text style={s.note}>{t("onboarding.pickAccount")}</Text>
    </ScrollView>
  );
}

function Debate({
  debate,
  selected,
  onPress,
}: {
  debate: Starter;
  selected: boolean;
  onPress: () => void;
}) {
  const { t } = useAppTranslation();
  const { measure, bill, framework } = debate;
  const question = bill ? t("debate.bill.question") : debate.question;
  const context = measure
    ? `${t("debate.question.measureTitle", { number: measure.number })} · ${
        measure.displayTitle ?? measure.title
      }`
    : bill
      ? `${bill.number} · ${bill.title}`
      : framework
        ? t(FRAMEWORK_NAME[framework])
        : null;
  const count = t("debate.compose.steps.args", { count: debate.argumentCount });
  return (
    <TouchableOpacity
      style={[s.card, selected && s.cardOn]}
      activeOpacity={0.7}
      onPress={onPress}
      {...choiceA11y("radio", selected)}
      accessibilityLabel={[context, question, count].filter(Boolean).join(". ")}
      testID={`onboarding-debate-${debate.id}`}
    >
      <View style={s.copy}>
        {context ? (
          <Text style={s.context} numberOfLines={2}>
            {context}
          </Text>
        ) : null}
        <Text style={s.question}>{question}</Text>
        <Text style={s.count}>{count}</Text>
      </View>
      <View style={[s.box, selected && s.boxOn]}>
        {selected ? <Icon name="check" size={14} color="#000000" /> : null}
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  page: { paddingBottom: 4 },
  headline: { fontSize: 31, lineHeight: 36 },
  list: { flexGrow: 1, justifyContent: "center", gap: 8, paddingVertical: 14 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "transparent",
    backgroundColor: D.card,
  },
  cardOn: { borderColor: P.spark },
  copy: { flex: 1, gap: 4 },
  context: { ...sf.semibold, fontSize: 13, color: D.soft },
  question: { ...sf.bold, fontSize: 16, lineHeight: 21, color: D.text },
  count: { ...sf.regular, fontSize: 13, color: D.muted },
  box: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.32)",
  },
  boxOn: { backgroundColor: P.spark, borderColor: P.spark },
  wait: { minHeight: 120 },
  failed: { alignItems: "center", gap: 8 },
  retry: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16 },
  retryText: { ...sf.bold, fontSize: 16, color: P.spark },
  note: {
    ...sf.regular,
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
    color: "#AEAEB2",
  },
});
