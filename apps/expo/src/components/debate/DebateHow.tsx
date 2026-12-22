/**
 * How a debate's signals work, each with a small drawing of what it looks
 * like on a post: Agree and Disagree (private), the contradiction check they
 * feed, Reply, and Changed my mind (public, ranks nothing). Shown before a
 * reader's first Agree or Disagree, and again from the Debates tab.
 */
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { Glyph } from "./glyphs";
import { D, DebateSymbol, PressScale, SplitMark, SYMBOL, VERB } from "./kit";
import { Mascot } from "./Mascot";
import { VERB_PAST } from "./Post";
import { Chip } from "./ui";

const noop = () => undefined;

export function DebateHow({
  firstTap,
  onDone,
}: {
  /** Opened by the reader's first Agree or Disagree, which waits on it. */
  firstTap: boolean;
  onDone: () => void;
}) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.screen, { paddingTop: insets.top }]} testID="debate-how">
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.brand}>
          <SplitMark />
        </View>
        <Text style={s.kicker} maxFontSizeMultiplier={1.6}>
          {t(firstTap ? "debate.how.kicker" : "debate.how.kickerAgain")}
        </Text>
        <Text
          style={s.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.3}
        >
          {t("debate.how.title")}
        </Text>
        <Text style={s.lede} maxFontSizeMultiplier={1.6}>
          {t("debate.how.lede")}
        </Text>

        <Part
          title={t("debate.how.thumbsTitle")}
          body={t("debate.how.thumbsBody")}
        >
          <View style={s.moves}>
            <View style={s.move}>
              <Glyph name="holdOn" size={18} color={D.text} />
              <Text style={s.moveText}>{t("debate.position.youAgree")}</Text>
              <Glyph name="lock" size={13} color={D.soft} />
            </View>
            <View style={s.move}>
              <Glyph name="reject" size={18} color={D.text} />
            </View>
          </View>
        </Part>

        <Part
          title={t("debate.how.checkTitle")}
          body={t("debate.how.checkBody")}
        >
          <View style={s.card}>
            <Text style={s.cardTitle}>{t("debate.clash.title")}</Text>
            {(["debate.how.checkA", "debate.how.checkB"] as const).map(
              (key) => (
                <View key={key} style={s.held}>
                  <Text style={s.heldLabel}>{t("debate.clash.agreed")}</Text>
                  <Text style={s.heldWords}>{t(key)}</Text>
                </View>
              ),
            )}
          </View>
        </Part>

        <Part
          title={t("debate.how.replyTitle")}
          body={t("debate.how.replyBody")}
        >
          <View style={s.post}>
            <Mascot name="Maya" mascot="heart" size={32} />
            <View style={s.main}>
              <View style={s.verbRow}>
                <Text style={s.name}>Maya</Text>
                <DebateSymbol
                  name={VERB.challenge.symbol}
                  size={13}
                  color={VERB.challenge.color}
                />
                <Text style={s.verb}>{t(VERB_PAST.challenge)}</Text>
              </View>
              <View style={s.quote}>
                <Text style={s.quoteText}>“{t("debate.how.replyQuote")}”</Text>
              </View>
              <Text style={s.body}>{t("debate.how.replyBodyExample")}</Text>
            </View>
          </View>
        </Part>

        <Part title={t("debate.how.mindTitle")} body={t("debate.how.mindBody")}>
          <View style={s.mindRow} pointerEvents="none">
            <Chip
              symbol={SYMBOL.mindChanged}
              label={t("debate.mind.button")}
              onPress={noop}
            />
            <Text style={s.signal}>
              {t("debate.signal.mind", { count: 3, n: "3" })} ›
            </Text>
          </View>
        </Part>
      </ScrollView>
      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, 20) }]}>
        <LinearGradient
          colors={["transparent", D.bg]}
          style={s.fade}
          pointerEvents="none"
        />
        <PressScale
          style={s.button}
          onPress={onDone}
          accessibilityRole="button"
          testID="debate-how-done"
        >
          <Text style={s.buttonText} maxFontSizeMultiplier={1.4}>
            {t("debate.how.ok")}
          </Text>
        </PressScale>
      </View>
    </View>
  );
}

/** One signal: what it is in a line or two, then how it looks. */
function Part({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <View style={s.part}>
      <Text style={s.partTitle} maxFontSizeMultiplier={1.5}>
        {title}
      </Text>
      <Text style={s.partBody} maxFontSizeMultiplier={1.6}>
        {body}
      </Text>
      <View
        style={s.example}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {children}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  content: { paddingHorizontal: 24, paddingTop: 32, paddingBottom: 40 },
  /** Trillion's mark: Yes blue and No pink, half and half. */
  brand: { width: 40, marginBottom: 14 },
  kicker: { color: D.secondary, fontSize: 15, fontWeight: "700" },
  title: {
    ...sf.heavy,
    marginTop: 10,
    color: D.text,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.6,
  },
  lede: { marginTop: 12, color: D.soft, fontSize: 17, lineHeight: 24 },
  part: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: D.line,
  },
  partTitle: {
    color: D.text,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
  },
  partBody: { marginTop: 4, color: D.soft, fontSize: 16, lineHeight: 22 },
  example: { marginTop: 12 },
  moves: { flexDirection: "row", alignItems: "center", marginLeft: -8 },
  move: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 8,
  },
  moveText: { color: D.text, fontSize: 13, fontWeight: "600" },
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
    backgroundColor: D.card,
    padding: 14,
    gap: 10,
  },
  cardTitle: { color: D.name, fontSize: 15, fontWeight: "700" },
  held: { gap: 2 },
  heldLabel: { color: D.soft, fontSize: 13, fontWeight: "500" },
  heldWords: { color: D.text, fontSize: 15, lineHeight: 21 },
  post: { flexDirection: "row", gap: 10 },
  main: { flex: 1, minWidth: 0, gap: 3 },
  verbRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  name: { color: D.name, fontSize: 15, fontWeight: "600" },
  verb: { color: VERB.challenge.color, fontSize: 13, fontWeight: "600" },
  quote: {
    borderLeftWidth: 2,
    borderLeftColor: VERB.challenge.color,
    paddingLeft: 8,
    marginVertical: 3,
  },
  quoteText: { color: D.soft, fontSize: 14, lineHeight: 20 },
  body: { color: D.text, fontSize: 16, lineHeight: 22 },
  mindRow: { gap: 10, alignItems: "flex-start" },
  signal: { color: D.soft, fontSize: 14, fontWeight: "500" },
  foot: { paddingHorizontal: 24, paddingTop: 12, backgroundColor: D.bg },
  /** Hints that the explanation goes on below the button's edge. */
  fade: { position: "absolute", left: 0, right: 0, top: -32, height: 32 },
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
