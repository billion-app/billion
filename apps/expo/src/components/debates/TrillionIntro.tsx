import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { D, DebateSymbol, PressScale, SplitMark, VERB } from "../debate/kit";
import { Mascot } from "../debate/Mascot";
import { VERB_PAST } from "../debate/Post";

export function TrillionIntro({ onContinue }: { onContinue: () => void }) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const claim = t("trillionWelcome.claim");
  const quoted = t("trillionWelcome.quoted");
  const [before, after] = claim.split(quoted);

  return (
    <View style={s.screen} accessibilityViewIsModal testID="trillion-intro">
      <ScrollView
        contentContainerStyle={[s.content, { paddingTop: insets.top + 28 }]}
        bounces={false}
      >
        <View style={s.brand}>
          <SplitMark />
        </View>
        <Text style={s.kicker} maxFontSizeMultiplier={1.6}>
          {t("trillionWelcome.kicker")}
        </Text>
        <Text
          style={s.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.3}
        >
          {t("trillionWelcome.title")}
        </Text>
        <Text style={s.lede} maxFontSizeMultiplier={1.6}>
          {t("trillionWelcome.lede")}
        </Text>

        <View style={s.example}>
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

          <View style={[s.post, s.reply]}>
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
          </View>
        </View>

        <Text style={s.rule} maxFontSizeMultiplier={1.6}>
          {t("trillionWelcome.rule")}
        </Text>
      </ScrollView>
      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, 20) }]}>
        <PressScale
          style={s.button}
          onPress={onContinue}
          accessibilityRole="button"
          testID="trillion-intro-continue"
        >
          <Text style={s.buttonText} maxFontSizeMultiplier={1.4}>
            {t("trillionWelcome.continue")}
          </Text>
        </PressScale>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  content: { paddingHorizontal: 24, paddingBottom: 24 },
  /** Trillion's mark: Yes blue and No pink, half and half. */
  brand: { width: 40, marginBottom: 14 },
  kicker: { color: D.secondary, fontSize: 15, fontWeight: "700" },
  title: {
    ...sf.heavy,
    marginTop: 10,
    color: D.text,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.8,
  },
  lede: { marginTop: 14, color: D.soft, fontSize: 17, lineHeight: 24 },
  example: {
    marginTop: 24,
    paddingVertical: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: D.line,
  },
  label: { color: D.muted, fontSize: 13, fontWeight: "600" },
  question: {
    marginTop: 4,
    color: D.text,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
  },
  post: { flexDirection: "row", gap: 10, marginTop: 16 },
  reply: { marginLeft: 46 },
  main: { flex: 1, minWidth: 0, gap: 3 },
  name: { color: D.name, fontSize: 15, fontWeight: "600" },
  body: { color: D.text, fontSize: 16, lineHeight: 22 },
  mark: {
    textDecorationLine: "underline",
    textDecorationColor: VERB.challenge.color,
  },
  move: { flexDirection: "row", alignItems: "center", gap: 5 },
  verb: { color: VERB.challenge.color, fontSize: 13, fontWeight: "600" },
  quote: {
    borderLeftWidth: 2,
    borderLeftColor: VERB.challenge.color,
    paddingLeft: 8,
    marginVertical: 3,
  },
  quoteText: { color: D.soft, fontSize: 14, lineHeight: 20 },
  rule: { marginTop: 18, color: D.soft, fontSize: 16, lineHeight: 22 },
  foot: { paddingHorizontal: 24, paddingTop: 12 },
  button: {
    minHeight: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    backgroundColor: D.text,
  },
  buttonText: { color: "#000000", fontSize: 17, fontWeight: "700" },
});
