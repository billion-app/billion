import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import type { BillBriefData, BriefQuote } from "./BillBrief";
import { useLanguage } from "~/hooks/useLanguage";
import { BillReaderPalette as R, sf, BillReaderType as T } from "~/styles";
import { Icon } from "./Icon";
import { readerLayout, ReaderReveal } from "./ReaderMotion";
import { ReaderPopup } from "./ReaderPopup";
import { ReaderPressable } from "./ReaderPressable";
import { ReaderText } from "./ReaderText";
import { ReaderTimelineRow } from "./ReaderTimelineRow";

type Panel = "answer" | "compare";

/** Short answers float above the story; comparisons and the bill's own words stay in context. */
export function BillChangeExplanation({
  change,
  index,
  legalStatus,
  terms,
  onViewSource,
  testIDPrefix = "overview",
  presentation = "comparison",
  showScenario = true,
}: {
  change: BillBriefData["changes"][number];
  index: number;
  legalStatus: BillBriefData["legalStatus"];
  terms: BillBriefData["terms"];
  onViewSource?: (quote: BriefQuote) => void;
  testIDPrefix?: string;
  presentation?: "story" | "comparison";
  showScenario?: boolean;
}) {
  const { t } = useLanguage();
  const [panel, setPanel] = useState<Panel | null>(
    presentation === "comparison" ? "compare" : null,
  );
  const intro = presentation === "story" ? change.reader : undefined;
  const enacted = legalStatus === "enacted";
  const id = (name: string) =>
    `${testIDPrefix}-${name}${index ? `-${index}` : ""}`;
  const compareButton = (
    <ReaderPressable
      style={s.action}
      onPress={() => setPanel("compare")}
      accessibilityRole="button"
      accessibilityState={{ selected: panel === "compare" }}
      testID={id("compare")}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Icon name="clock" size={16} color={R.secondary} />
      </View>
      <Text style={s.actionLabel}>{t("readerUi.compareTab")}</Text>
    </ReaderPressable>
  );

  const details = (
    <>
      {panel === "answer" && intro ? (
        <ReaderText text={intro.answer} terms={terms} />
      ) : null}
      {panel === "compare" ? (
        <View style={s.comparisonFlow}>
          {([true, false] as const).map((previous) => (
            <ReaderTimelineRow
              key={String(previous)}
              firstLineHeight={T.label.lineHeight}
              hasNext={previous}
              hollow={previous}
            >
              <Text
                style={[s.stageLabel, !previous && s.changeLabel]}
                accessibilityRole="header"
                testID={id(previous ? "now" : "proposal")}
              >
                {t(
                  previous
                    ? enacted
                      ? "readerUi.beforeLaw"
                      : "readerUi.currentSituation"
                    : enacted
                      ? "readerUi.underLaw"
                      : "readerUi.ifPasses",
                )}
              </Text>
              {!previous ? (
                <Text style={s.stageNote}>
                  {t(
                    enacted
                      ? "readerUi.enactedChange"
                      : "readerUi.proposedChange",
                  )}
                </Text>
              ) : null}
              <ReaderText
                text={previous ? change.before : change.after}
                terms={terms}
              />
            </ReaderTimelineRow>
          ))}
        </View>
      ) : null}
    </>
  );

  const quote = change.quote ? (
    <View style={s.quote} testID={id("quote")}>
      <Text style={s.quoteText}>
        “{change.quote.text.replace(/\s+/g, " ").trim()}”
      </Text>
      <View style={s.quoteMeta}>
        <Text style={s.quoteLocator}>
          {change.quote.locator
            ? `${t("readerUi.inText")} · ${change.quote.locator}`
            : t("readerUi.inText")}
        </Text>
        {onViewSource ? (
          <ReaderPressable
            style={s.sourceAction}
            onPress={() => {
              if (change.quote) onViewSource(change.quote);
            }}
            accessibilityRole="button"
            testID={id("source-passage")}
          >
            <Text style={s.sourceLink}>{t("readerUi.viewSource")}</Text>
          </ReaderPressable>
        ) : null}
      </View>
    </View>
  ) : null;

  return (
    <Animated.View layout={readerLayout} style={s.explanation}>
      {showScenario && (intro || panel !== "compare") ? (
        <Text style={s.scenario}>
          {t(enacted ? "readerUi.underLaw" : "readerUi.ifPasses")}
        </Text>
      ) : null}
      {intro ? (
        <>
          <ReaderText text={intro.summary} terms={terms} />
          {quote}
          <ReaderPressable
            style={s.readerQuestion}
            onPress={() => setPanel("answer")}
            accessibilityRole="button"
            accessibilityState={{ expanded: panel !== null }}
            testID={id("reader-question")}
          >
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Icon name="help" size={17} color={R.muted} />
            </View>
            <Text style={s.readerQuestionText}>{intro.question}</Text>
          </ReaderPressable>
        </>
      ) : panel !== "compare" ? (
        <ReaderText text={change.after} terms={terms} />
      ) : null}
      {!intro ? compareButton : null}
      {panel === "compare" ? (
        <ReaderReveal style={s.panel}>
          <View style={s.panelToolbar}>
            <Text style={s.panelTitle}>{t("readerUi.compareTab")}</Text>
            <ReaderPressable
              style={s.close}
              onPress={() => setPanel(null)}
              accessibilityRole="button"
              accessibilityLabel={t("readerUi.close")}
              testID={id("detail-close")}
            >
              <Icon name="close" size={18} color={R.muted} />
            </ReaderPressable>
          </View>
          {details}
        </ReaderReveal>
      ) : null}
      {!intro ? quote : null}
      {panel === "answer" && intro ? (
        <ReaderPopup
          title={intro.question}
          onClose={() => setPanel(null)}
          testID={id("popup")}
        >
          {details}
        </ReaderPopup>
      ) : null}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  explanation: { gap: 8, paddingBottom: 16 },
  scenario: { ...T.label, color: R.secondary },
  readerQuestion: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 10,
    minHeight: 44,
    paddingVertical: 8,
    marginTop: 8,
    maxWidth: "100%",
  },
  readerQuestionText: {
    ...T.body,
    ...sf.medium,
    color: R.reading,
    flexShrink: 1,
  },
  action: {
    maxWidth: "100%",
    alignSelf: "flex-start",
    paddingVertical: 10,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  actionLabel: {
    ...T.label,
    ...sf.semibold,
    color: R.secondary,
    flexShrink: 1,
  },
  panel: {
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: R.rule,
    paddingTop: 8,
    paddingBottom: 8,
  },
  panelToolbar: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  panelTitle: { ...T.label, color: R.muted, flex: 1, paddingTop: 10 },
  close: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  comparisonFlow: {
    paddingVertical: 4,
  },
  stageNote: { ...T.label, color: R.muted },
  stageLabel: {
    ...T.label,
    ...sf.bold,
    color: R.muted,
  },
  changeLabel: {
    color: R.secondary,
  },
  quote: {
    gap: 4,
    marginTop: 6,
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: R.accent,
  },
  quoteText: {
    ...sf.italic,
    fontSize: 15,
    lineHeight: 22,
    color: R.reading,
  },
  quoteMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 14,
  },
  quoteLocator: { ...T.label, color: R.muted, flexShrink: 1 },
  sourceAction: { minHeight: 44, justifyContent: "center" },
  sourceLink: { ...T.label, ...sf.semibold, color: R.link },
});
