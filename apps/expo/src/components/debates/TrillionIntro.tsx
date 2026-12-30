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

        <View style={s.box}>
          <View style={s.author}>
            <Mascot name="Devon" mascot="drop" size={AVATAR} />
            <Text style={s.name} maxFontSizeMultiplier={1.5}>
              Devon
            </Text>
          </View>
          <Text style={s.body} maxFontSizeMultiplier={1.5}>
            {before}
            <Text style={s.mark}>{quoted}</Text>
            {after}
          </Text>
        </View>

        <Animated.View entering={rise(6)}>
          <View style={s.join} />
          <View style={[s.box, s.reply]}>
            <View style={s.author}>
              <Mascot name="Maya" mascot="heart" size={AVATAR} />
              <Text style={s.name} maxFontSizeMultiplier={1.5}>
                Maya
              </Text>
              <View style={s.move}>
                <DebateSymbol
                  name={VERB.challenge.symbol}
                  size={14}
                  color={VERB.challenge.color}
                />
                <Text style={s.verb} maxFontSizeMultiplier={1.5}>
                  {t(VERB_PAST.challenge)}
                </Text>
              </View>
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

const AVATAR = 32;
const PAD = 16;

const s = StyleSheet.create({
  label: { color: D.muted, fontSize: 14, fontWeight: "600" },
  question: {
    marginTop: 4,
    marginBottom: 20,
    color: D.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
  },
  box: {
    padding: PAD,
    gap: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: D.edge,
    backgroundColor: D.card,
  },
  reply: { borderColor: VERB.challenge.color },
  /** Ties the challenge to the claim, under the middle of the two faces. */
  join: {
    width: 2,
    height: 18,
    marginLeft: PAD + AVATAR / 2,
    backgroundColor: VERB.challenge.color,
  },
  author: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { color: D.text, fontSize: 16, fontWeight: "600" },
  body: { color: D.text, fontSize: 18, lineHeight: 25 },
  mark: { color: VERB.challenge.color, fontWeight: "800" },
  move: { flexDirection: "row", alignItems: "center", gap: 5 },
  verb: { color: VERB.challenge.color, fontSize: 14, fontWeight: "600" },
  quote: {
    borderLeftWidth: 2,
    borderLeftColor: VERB.challenge.color,
    paddingLeft: 10,
  },
  quoteText: { color: D.soft, fontSize: 15, lineHeight: 21 },
});
