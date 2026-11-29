/**
 * LegacyBillSections — the "no wall of text" fallback for bills that have no
 * structured brief yet. The lead section is shown; every other section is a
 * collapsed row with a one-paragraph preview, matching BillBrief's flat rows.
 * Real briefs still win: this only renders when `brief` is missing.
 */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import type { LegacyBillLayout } from "./legacy-bill-sections";
import { useLanguage } from "~/hooks/useLanguage";
import { BillReaderPalette as R, sf, BillReaderType as T } from "~/styles";
import { ReaderDisclosureIcon, ReaderReveal } from "./ReaderMotion";
import { ReaderPressable } from "./ReaderPressable";
import { ReaderText } from "./ReaderText";

export function LegacyBillSections({ layout }: { layout: LegacyBillLayout }) {
  const { t: tr } = useLanguage();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  return (
    <View testID="legacy-bill-sections">
      {layout.lead ? (
        <View style={s.lead}>
          {layout.lead.title ? (
            <Text style={s.kicker}>{layout.lead.title}</Text>
          ) : null}
          {layout.lead.paragraphs.map((paragraph, i) => (
            <ReaderText key={i} text={paragraph} />
          ))}
        </View>
      ) : null}
      {layout.rest.map((section, index) => {
        const open = openIndex === index;
        const [preview, ...more] = section.paragraphs;
        return (
          <View key={index} style={s.section}>
            <ReaderPressable
              style={s.toggle}
              onPress={() => setOpenIndex(open ? null : index)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              testID={`legacy-bill-section-${index}`}
            >
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={s.title}>
                  {section.title || tr("readerUi.keepReading")}
                </Text>
                {!open && preview ? (
                  <Text style={s.preview} numberOfLines={2}>
                    {preview}
                  </Text>
                ) : null}
              </View>
              <ReaderDisclosureIcon expanded={open} />
            </ReaderPressable>
            {open ? (
              <ReaderReveal style={{ paddingBottom: 24, gap: 12 }}>
                {preview ? <ReaderText text={preview} /> : null}
                {more.map((paragraph, i) => (
                  <ReaderText key={i} text={paragraph} />
                ))}
              </ReaderReveal>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  lead: { gap: 12, paddingBottom: 24 },
  kicker: { ...T.body, ...sf.medium, color: R.accent },
  section: { borderTopWidth: 1, borderTopColor: R.rule },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 16,
    minHeight: 60,
  },
  title: { ...T.body, ...sf.medium, color: R.text },
  preview: { ...T.body, color: R.muted },
});
