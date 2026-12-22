/**
 * How debate works here, shown as one made-up exchange in the debate screen's
 * own look: a claim, and a reply that points at its exact words.
 */
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { D, VERB } from "~/components/debate/kit";
import { Mascot } from "~/components/debate/Mascot";
import { QuoteBar } from "~/components/debate/Post";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { step } from "./type";

const WORDS = "\u0001";

export function DebateRulesStep() {
  const { t } = useAppTranslation();
  const [first = "", second = ""] = t("onboarding.debateExampleNames").split(
    "|",
  );
  const [before, after] = t("onboarding.debateExampleClaim", {
    words: WORDS,
  }).split(WORDS);
  const words = t("onboarding.debateExampleWords");

  return (
    <ScrollView
      contentContainerStyle={[step.page, s.page]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={step.headline} accessibilityRole="header">
        {t("onboarding.debateTitle")}
      </Text>

      <View style={s.example}>
        <Text style={s.label}>{t("onboarding.debateExample")}</Text>
        <Post name={first}>
          <Text style={s.body}>
            {before}
            <Text style={s.marked}>{words}</Text>
            {after}
          </Text>
        </Post>
        <View style={s.line} />
        <Post name={second} verb={t("debate.verb.challenge.past")}>
          <QuoteBar text={words} />
          <Text style={s.body}>{t("onboarding.debateExampleReply")}</Text>
        </Post>
      </View>

      <Text style={s.rule}>{t("onboarding.debateNoCounts")}</Text>
      <Text style={s.rule}>{t("onboarding.debateFlags")}</Text>
    </ScrollView>
  );
}

function Post({
  name,
  verb,
  children,
}: {
  name: string;
  verb?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={s.post}>
      <View
        style={s.face}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Mascot name={name} mascot={null} size={36} />
      </View>
      <View style={s.copy}>
        <Text style={s.name}>
          {name}
          {verb ? <Text style={s.verb}> {verb}</Text> : null}
        </Text>
        {children}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { gap: 18 },
  example: {
    marginTop: 6,
    padding: 16,
    gap: 12,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: D.line,
    backgroundColor: D.sheet,
  },
  label: { ...sf.bold, fontSize: 13, color: D.soft },
  post: { flexDirection: "row", gap: 12 },
  face: { width: 36, height: 36, borderRadius: 10, overflow: "hidden" },
  copy: { flex: 1, gap: 4 },
  name: { ...sf.bold, fontSize: 15, color: D.name },
  verb: { color: VERB.challenge.color },
  body: { ...sf.regular, fontSize: 16, lineHeight: 22, color: D.text },
  marked: { backgroundColor: "rgba(255,255,255,0.18)" },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: D.line },
  rule: {
    ...sf.regular,
    fontSize: 17,
    lineHeight: 24,
    textAlign: "center",
    color: "#C7C7C7",
  },
});
