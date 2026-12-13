/**
 * Where a claim's evidence comes from, as one small pill: the bill itself,
 * checked word for word, or a linked page Billion has not checked.
 */
import { Linking, Pressable, StyleSheet, Text } from "react-native";

import type { DebateClaim } from "~/hooks/useDebate";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { D, Glyph } from "./parts";

export function CitationPill({
  claim,
  onOpenQuote,
}: {
  claim: DebateClaim;
  /** Shows the quoted words, which live on the claim's page. */
  onOpenQuote: () => void;
}) {
  const { t } = useAppTranslation();
  const url = claim.sourceUrl;
  // Proof sits where it would be shown, so its absence is seen there too.
  if (claim.proofAsked)
    return (
      <Pressable
        style={({ pressed }) => [s.pill, s.asked, pressed && { opacity: 0.6 }]}
        onPress={onOpenQuote}
        hitSlop={6}
        accessibilityRole="button"
        testID={`debate-proof-asked-${claim.id}`}
      >
        <Text style={s.text} numberOfLines={1}>
          {t("debate.proofAsked")}
        </Text>
      </Pressable>
    );
  if (!url && !claim.quoteChecked) return null;
  const host = url ? new URL(url).hostname.replace(/^www\./, "") : null;
  const label = host
    ? `${host} · ${t("debate.chart.unchecked")}`
    : t("debate.billText");
  // The name line is narrow; the note on checking is spoken and on the page.
  const short = host ?? label;

  return (
    <Pressable
      style={({ pressed }) => [s.pill, pressed && { opacity: 0.6 }]}
      onPress={() => (url ? void Linking.openURL(url) : onOpenQuote())}
      hitSlop={6}
      accessibilityRole={url ? "link" : "button"}
      accessibilityLabel={label}
      testID={`debate-cite-${claim.id}`}
    >
      <Glyph
        name={url ? "link" : "checked"}
        size={13}
        color={url ? D.soft : D.text}
      />
      <Text style={s.text} numberOfLines={1}>
        {short}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    gap: 4,
    height: 20,
    paddingHorizontal: 7,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
  },
  // Dashed: a place still waiting to be filled.
  asked: { borderStyle: "dashed", borderWidth: 1 },
  text: { ...sf.medium, flexShrink: 1, fontSize: 12, color: D.soft },
});
