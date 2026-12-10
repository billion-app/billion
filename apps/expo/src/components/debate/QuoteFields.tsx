/**
 * Where a claim's words come from: a sentence picked from the bill, or a linked
 * page with the words quoted from it. Used when writing a claim and when adding
 * proof to one later.
 */
import { StyleSheet, Text, View } from "react-native";

import { DEBATE_QUOTE_MAX } from "@acme/validators/debate";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { BillPassages } from "./BillPassages";
import { Choice, D, Field } from "./parts";

export interface Citation {
  quote: string;
  fromBill: boolean;
  sourceUrl: string;
}

export const emptyCitation = (hasText: boolean): Citation => ({
  quote: "",
  fromBill: hasText,
  sourceUrl: "",
});

/** What to send: a link only counts when the words are not from the bill. */
export function citationInput(citation: Citation, hasText: boolean) {
  const quote = citation.quote.trim() ? citation.quote : undefined;
  const link = citation.sourceUrl.trim();
  const outside = !citation.fromBill || !hasText;
  return { quote, sourceUrl: outside && link ? link : undefined };
}

export function QuoteFields({
  billId,
  hasText,
  value,
  onChange,
}: {
  billId: string;
  hasText: boolean;
  value: Citation;
  onChange: (value: Citation) => void;
}) {
  const { t } = useAppTranslation();
  const fromBill = value.fromBill && hasText;
  const set = (change: Partial<Citation>) => onChange({ ...value, ...change });

  return (
    <View style={s.block}>
      <Text style={s.label}>{t("debate.addQuote")}</Text>
      {hasText ? (
        <View style={s.choices}>
          <Choice
            small
            label={t("debate.quoteBill")}
            selected={value.fromBill}
            onPress={() => set({ fromBill: true })}
          />
          <Choice
            small
            label={t("debate.quoteElsewhere")}
            selected={!value.fromBill}
            onPress={() => set({ fromBill: false })}
          />
        </View>
      ) : null}
      {fromBill ? (
        <BillPassages
          billId={billId}
          picked={value.quote}
          onPick={(quote) => set({ quote })}
        />
      ) : null}
      <Field
        multiline
        value={value.quote}
        onChangeText={(quote) => set({ quote })}
        maxLength={DEBATE_QUOTE_MAX + 50}
        placeholder={t("debate.quotePlaceholder")}
        style={s.field}
        accessibilityLabel={t("debate.quotePlaceholder")}
        testID="debate-quote"
      />
      {fromBill ? (
        <Text style={s.label}>{t("debate.quoteBillNote")}</Text>
      ) : (
        <Field
          value={value.sourceUrl}
          onChangeText={(sourceUrl) => set({ sourceUrl })}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder={t("debate.sourcePlaceholder")}
          style={s.field}
          accessibilityLabel={t("debate.sourcePlaceholder")}
          testID="debate-source"
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  block: { paddingTop: 16, gap: 10 },
  label: { ...sf.medium, fontSize: 13, color: D.soft },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  field: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 20,
    color: D.text,
    borderWidth: 1,
    borderColor: D.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 46,
  },
});
