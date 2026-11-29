import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import type { BillBriefData, BriefQuote } from "./BillBrief";
import { useLanguage } from "~/hooks/useLanguage";
import {
  BillReaderPalette as R,
  BillReaderSpace as S,
  sf,
  BillReaderType as T,
} from "~/styles";
import { BillChangeExplanation } from "./BillChangeExplanation";
import { CHANGE_KINDS } from "./change-kinds";
import { ChangeMark } from "./marks";
import {
  ReaderDisclosureIcon,
  readerLayout,
  ReaderReveal,
} from "./ReaderMotion";
import { ReaderPressable } from "./ReaderPressable";

/** Parallel branches describe provisions, not a sequence, vote count or impact
 * score. Their supplied titles and source-backed explanations carry meaning. */
export function BillChangeMap({
  data,
  onViewSource,
  initialOpenIndex = null,
  testIDPrefix = "overview",
  presentation = "story",
}: {
  data: BillBriefData;
  onViewSource?: (quote: BriefQuote) => void;
  initialOpenIndex?: number | null;
  testIDPrefix?: string;
  presentation?: "story" | "comparison";
}) {
  const { t } = useLanguage();
  const [openIndex, setOpenIndex] = useState(initialOpenIndex);
  if (!data.changes.length) return null;
  return (
    <Animated.View layout={readerLayout} style={s.map} testID="bill-change-map">
      <Text style={s.caption} accessibilityRole="header">
        {t(
          data.legalStatus === "enacted"
            ? "readerUi.enactedChangeMap"
            : "readerUi.proposedChangeMap",
        )}
      </Text>
      {data.changes.map((change, index) => {
        const expanded = openIndex === index;
        const kind = CHANGE_KINDS[change.kind];
        const label = t(kind.label).toLocaleLowerCase();
        const kindLabel = label.charAt(0).toLocaleUpperCase() + label.slice(1);
        return (
          <Animated.View key={index} layout={readerLayout} style={s.branch}>
            <ReaderPressable
              style={s.toggle}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={`${kindLabel}. ${change.title.replaceAll("**", "")}`}
              onPress={() => setOpenIndex(expanded ? null : index)}
              testID={`${testIDPrefix}-change-${index}`}
            >
              <View style={s.gutter}>
                <ChangeMark kind={change.kind} size={36} />
              </View>
              <View style={s.copy}>
                <Text style={s.kind}>{kindLabel}</Text>
                <Text style={s.title}>{change.title.replaceAll("**", "")}</Text>
              </View>
              <ReaderDisclosureIcon expanded={expanded} />
            </ReaderPressable>
            {expanded ? (
              <ReaderReveal style={s.detail}>
                <BillChangeExplanation
                  change={change}
                  index={index}
                  presentation={presentation}
                  legalStatus={data.legalStatus}
                  terms={data.terms}
                  onViewSource={onViewSource}
                  testIDPrefix={`${testIDPrefix}-map`}
                />
              </ReaderReveal>
            ) : null}
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  map: {
    paddingTop: 40,
    paddingBottom: S.inline,
  },
  caption: {
    ...sf.heavy,
    fontSize: 26,
    lineHeight: 31,
    letterSpacing: -0.7,
    color: R.text,
    marginBottom: 12,
  },
  branch: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: R.rule,
  },
  toggle: {
    flexDirection: "row",
    gap: 16,
    minHeight: 84,
    paddingVertical: 20,
    alignItems: "flex-start",
  },
  gutter: { width: 40, alignItems: "flex-start" },
  copy: { flex: 1, gap: 2 },
  kind: {
    ...T.label,
    ...sf.semibold,
    color: R.muted,
  },
  title: {
    ...T.body,
    ...sf.semibold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.3,
    color: R.text,
  },
  detail: {
    paddingLeft: 56,
    paddingBottom: 12,
  },
});
