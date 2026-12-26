import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D, DebateSymbol, VERB } from "../debate/kit";
import { Mascot } from "../debate/Mascot";
import { VERB_PAST } from "../debate/Post";
import { rise, StepFrame } from "./StepFrame";

export function TrillionIntro({ onContinue }: { onContinue: () => void }) {
  const { t } = useAppTranslation();
  const claim = t("trillionWelcome.claim");
  const quoted = t("trillionWelcome.quoted");
  const [before, after] = claim.split(quoted);

  return (
    <StepFrame
      title={t("trillionWelcome.exampleTitle")}
      action={t("trillionWelcome.continue")}
      onAction={onContinue}
      accent={VERB.challenge.color}
      testID="trillion-intro"
    >
      <View>
        <Text style={s.label} maxFontSizeMultiplier={1.5}>
          {t("trillionWelcome.example")}
        </Text>
        <Text style={s.question} maxFontSizeMultiplier={1.5}>
          {t("trillionWelcome.question")}
        </Text>

        <View style={s.post}>
          <Mascot name="Devon" mascot="drop" size={36} />
          <View style={s.main}>
            <Text style={s.name} maxFontSizeMultiplier={1.5}>
              Devon
            </Text>
            <Text style={s.body} maxFontSizeMultiplier={1.5}>
              {before}
              <Text style={s.mark}>{quoted}</Text>
              {after}
            </Text>
          </View>
        </View>

        <Animated.View entering={rise(6)} style={[s.post, s.reply]}>
          <Mascot name="Maya" mascot="heart" size={32} />
          <View style={s.main}>
            <View style={s.move}>
              <Text style={s.name} maxFontSizeMultiplier={1.5}>
                Maya
              </Text>
              <DebateSymbol
                name={VERB.challenge.symbol}
                size={13}
                color={VERB.challenge.color}
              />
              <Text style={s.verb} maxFontSizeMultiplier={1.5}>
                {t(VERB_PAST.challenge)}
              </Text>
            </View>
            <View style={s.quote}>
              <Text style={s.quoteText} maxFontSizeMultiplier={1.5}>
                “{quoted}”
              </Text>
            </View>
            <Text style={s.body} maxFontSizeMultiplier={1.5}>
              {t("trillionWelcome.reply")}
            </Text>
          </View>
        </Animated.View>
      </View>
    </StepFrame>
  );
}

const s = StyleSheet.create({
  label: { color: D.muted, fontSize: 13, fontWeight: "600" },
  question: {
    marginTop: 4,
    color: D.text,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
  },
  post: { flexDirection: "row", gap: 10, marginTop: 16 },
  reply: {
    marginTop: 18,
    paddingTop: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: D.line,
  },
  main: { flex: 1, minWidth: 0, gap: 3 },
  name: { color: D.text, fontSize: 15, fontWeight: "600" },
  body: { color: D.text, fontSize: 16, lineHeight: 22 },
  mark: { color: VERB.challenge.color, fontWeight: "800" },
  move: { flexDirection: "row", alignItems: "center", gap: 5 },
  verb: { color: VERB.challenge.color, fontSize: 13, fontWeight: "600" },
  quote: {
    borderLeftWidth: 2,
    borderLeftColor: VERB.challenge.color,
    paddingLeft: 8,
    marginVertical: 3,
  },
  quoteText: { color: D.soft, fontSize: 14, lineHeight: 20 },
});
