import type { ReactNode } from "react";
import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import type { CourtTimelineEntry } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  BillReaderPalette as R,
  BillReaderSpace as S,
  sf,
  BillReaderType as T,
} from "~/styles";
import { courtTimelineView, showsRawType } from "./court-timeline";
import { Icon } from "./Icon";
import { ReaderDisclosureIcon } from "./ReaderMotion";
import { ReaderTimelineRow } from "./ReaderTimelineRow";

/**
 * A court case with no brief: the steps the court has posted, newest first.
 * Nothing here is written by a model. Each line is a fixed plain sentence for
 * the kind of filing, with the court's own name for it kept beneath.
 */
export function CourtTimeline({
  courtName,
  caseNumber,
  docketUrl,
  steps,
  onOpenLink,
}: {
  courtName: string;
  caseNumber: string;
  docketUrl: string;
  steps: readonly CourtTimelineEntry[];
  onOpenLink: (url: string) => void;
}) {
  const { t, formatDate } = useAppTranslation();
  const [minorShown, setMinorShown] = useState(false);
  const { visible, minorCount, canToggle } = courtTimelineView(
    steps,
    minorShown,
  );
  return (
    <View testID="court-timeline" style={s.root}>
      <Text style={s.intro} accessibilityRole="header">
        {t("courtTimeline.intro")}
      </Text>
      <Text style={s.meta}>
        {courtName} · {caseNumber}
      </Text>

      {visible.length === 0 ? (
        <Text style={s.empty}>{t("courtTimeline.empty")}</Text>
      ) : (
        <View style={s.steps}>
          {visible.map((step, index) => {
            const major = step.significance === "major";
            const documentUrl = step.documentUrl;
            return (
              <StepRow
                key={`${step.date}-${step.rawType}-${index}`}
                hasNext={index < visible.length - 1}
                major={major}
              >
                <Text style={s.date}>
                  {formatDate(step.date, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </Text>
                <Text style={major ? s.plainMajor : s.plainMinor}>
                  {step.plain}
                </Text>
                {showsRawType(step) ? (
                  <Text style={s.raw}>
                    {t("courtTimeline.courtsName", { name: step.rawType })}
                  </Text>
                ) : null}
                {documentUrl ? (
                  <TouchableOpacity
                    style={s.link}
                    onPress={() => onOpenLink(documentUrl)}
                    accessibilityRole="link"
                  >
                    <Text style={s.linkText}>
                      {t("courtTimeline.openFiling")}
                    </Text>
                    <Icon name="external" size={15} color={R.secondary} />
                  </TouchableOpacity>
                ) : null}
              </StepRow>
            );
          })}
        </View>
      )}

      {canToggle ? (
        <TouchableOpacity
          style={s.toggle}
          onPress={() => setMinorShown((value) => !value)}
          accessibilityRole="button"
          accessibilityState={{ expanded: minorShown }}
          testID="court-timeline-minor"
        >
          <Text style={s.toggleText}>
            {minorShown
              ? t("courtTimeline.hideSmaller")
              : t("courtTimeline.showSmaller", { count: minorCount })}
          </Text>
          <ReaderDisclosureIcon expanded={minorShown} />
        </TouchableOpacity>
      ) : null}

      <Text style={s.note}>{t("courtTimeline.note")}</Text>
      <TouchableOpacity
        style={s.link}
        onPress={() => onOpenLink(docketUrl)}
        accessibilityRole="link"
        testID="court-timeline-docket"
      >
        <Text style={s.linkText}>{t("courtTimeline.openDocket")}</Text>
        <Icon name="external" size={16} color={R.secondary} />
      </TouchableOpacity>
    </View>
  );
}

/** Shown when a court document has no brief yet: say so, and offer the original. */
export function CourtSummaryPending({ onRead }: { onRead: () => void }) {
  const { t } = useAppTranslation();
  return (
    <View testID="court-summary-pending" style={s.root}>
      <Text style={s.intro} accessibilityRole="header">
        {t("courtPending.title")}
      </Text>
      <Text style={s.body}>{t("courtPending.body")}</Text>
      <TouchableOpacity
        style={s.link}
        onPress={onRead}
        accessibilityRole="button"
        testID="court-pending-read"
      >
        <Text style={s.linkText}>{t("courtPending.read")}</Text>
        <Icon name="arrowRight" size={16} color={R.secondary} />
      </TouchableOpacity>
    </View>
  );
}

/** A row on the rail. Major steps get a filled marker; minor ones a hollow one. */
function StepRow({
  children,
  hasNext,
  major,
}: {
  children: ReactNode;
  hasNext: boolean;
  major: boolean;
}) {
  return (
    <ReaderTimelineRow
      firstLineHeight={T.label.lineHeight}
      hasNext={hasNext}
      hollow={!major}
    >
      {children}
    </ReaderTimelineRow>
  );
}

const s = StyleSheet.create({
  root: { gap: S.group, marginTop: S.group },
  intro: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 31,
    letterSpacing: -0.5,
    color: R.text,
  },
  meta: { ...T.label, color: R.muted },
  steps: { marginTop: S.inline },
  date: { ...sf.bold, fontSize: 14, letterSpacing: 0.6, color: R.secondary },
  plainMajor: { ...T.body, ...sf.medium, color: R.text },
  plainMinor: { ...sf.regular, fontSize: 16, lineHeight: 23, color: R.reading },
  raw: { ...sf.regular, fontSize: 14, lineHeight: 20, color: R.muted },
  empty: { ...T.body, color: R.reading },
  body: { ...T.body, color: R.reading },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: S.inline,
    minHeight: 44,
  },
  toggleText: { ...sf.bold, fontSize: 17, color: R.secondary },
  note: { ...sf.regular, fontSize: 14, lineHeight: 20, color: R.muted },
  link: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: S.inline,
    minHeight: 44,
  },
  linkText: { ...sf.bold, fontSize: 17, color: R.secondary },
});
