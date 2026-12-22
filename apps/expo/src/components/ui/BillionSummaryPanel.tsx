import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import type { BillionSummary } from "./billion-summary";
import { D } from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { BillReaderPalette as R, sf, BillReaderType as T } from "~/styles";
import { LensPanel } from "./DualLens";
import { Icon } from "./Icon";
import { ReaderDisclosureIcon } from "./ReaderMotion";
import { ReaderPressable } from "./ReaderPressable";

type Tone = "reader" | "debate";

const LOOK = {
  reader: {
    surface: R.surface,
    text: R.text,
    muted: R.muted,
    rule: R.rule,
    title: { ...T.label, ...sf.semibold },
    body: { ...T.body, fontSize: 17, lineHeight: 25 },
    note: { ...sf.regular, fontSize: 14, lineHeight: 20 },
  },
  debate: {
    surface: D.card,
    text: D.text,
    muted: D.soft,
    rule: D.line,
    title: { ...sf.semibold, fontSize: 16, lineHeight: 21 },
    body: { ...sf.regular, fontSize: 15, lineHeight: 21 },
    note: { ...sf.regular, fontSize: 13, lineHeight: 18 },
  },
} as const;

/**
 * Billion's summary of what each side says, at the top of a bill's debate.
 * It is labelled as Billion's so nobody takes it for a reader's post: it has
 * no author, votes or replies. Closed, it shows each side's first point.
 */
export function BillionSummaryPanel({
  summary,
  tone,
  initiallyOpen = false,
}: {
  summary: BillionSummary;
  tone: Tone;
  initiallyOpen?: boolean;
}) {
  const { t } = useAppTranslation();
  const [open, setOpen] = useState(initiallyOpen);
  const look = LOOK[tone];
  const kickers = [
    t("debate.compose.side.yesBill"),
    t("debate.compose.side.noBill"),
  ] as const;
  const sideColors = [D.yes, D.no] as const;
  const text = [s.body, look.body, { color: look.text }];

  const preview =
    summary.kind === "lens" ? (
      <View style={s.sides}>
        {([summary.lens.left, summary.lens.right] as const).map((side, i) => {
          const first = side.points[0];
          const words = typeof first === "string" ? first : first?.text;
          return words ? (
            <View key={i} style={s.side}>
              <Text style={[s.kicker, { color: sideColors[i] }]}>
                {kickers[i]}
              </Text>
              <Text style={text} numberOfLines={3}>
                {words}
              </Text>
            </View>
          ) : null;
        })}
      </View>
    ) : (
      <Text style={text} numberOfLines={4}>
        {summary.paragraphs[0]}
      </Text>
    );

  const full =
    summary.kind === "lens" ? (
      <LensPanel
        data={summary.lens}
        reader={tone === "reader"}
        embedded
        sides={{ kickers, colors: sideColors }}
      />
    ) : (
      <View style={s.paragraphs}>
        {summary.paragraphs.map((paragraph, i) => (
          <Text key={i} style={text}>
            {paragraph}
          </Text>
        ))}
      </View>
    );

  return (
    <View
      style={[s.panel, { backgroundColor: look.surface }]}
      testID="billion-summary"
    >
      <View style={s.head}>
        <Icon name="scale" size={18} color={look.text} />
        <Text
          style={[s.title, look.title, { color: look.text }]}
          accessibilityRole="header"
        >
          {t("debate.summary.title")}
        </Text>
      </View>
      <Text style={[look.note, { color: look.muted }]}>
        {t(
          summary.kind === "lens"
            ? "debate.summary.note"
            : "debate.summary.noteUncited",
        )}
      </Text>
      {open ? full : preview}
      <ReaderPressable
        style={[s.toggle, { borderTopColor: look.rule }]}
        onPress={() => setOpen((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        testID="billion-summary-toggle"
      >
        <Text style={[s.toggleText, { color: look.text }]}>
          {t(
            open
              ? "debate.summary.less"
              : summary.kind === "lens"
                ? "debate.summary.more"
                : "debate.summary.moreArticle",
          )}
        </Text>
        <ReaderDisclosureIcon expanded={open} />
      </ReaderPressable>
    </View>
  );
}

const s = StyleSheet.create({
  panel: { borderRadius: 16, padding: 16, gap: 12 },
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1 },
  sides: { gap: 14 },
  side: { gap: 4 },
  kicker: { ...sf.semibold, fontSize: 13, letterSpacing: 0.3 },
  body: {},
  paragraphs: { gap: 12 },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    minHeight: 44,
  },
  toggleText: { ...sf.semibold, fontSize: 15 },
});
