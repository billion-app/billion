import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import type { BriefQuote } from "./BillBrief";
import type { CourtBriefData } from "./CourtBrief";
import type { CaseShape } from "~/components/viz/CaseFrame";
import { CaseFaceOff } from "~/components/viz/CaseFaceOff";
import { CASE_COLORS, CaseFrame } from "~/components/viz/CaseFrame";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useLanguage } from "~/hooks/useLanguage";
import { BillReaderPalette as R, sf, BillReaderType as T } from "~/styles";
import { courtSourceQuote } from "~/utils/source-passage";
import { SourcePills, useProceeding } from "./CourtBrief";
import { Icon, IconBadge } from "./Icon";
import { ReaderText } from "./ReaderText";

type Point = CourtBriefData["action"];

/** Lines shown before a long passage asks to be opened. */
const CLAMP = 160;

const KINDS = [
  { id: "emergency_order", icon: "clock", label: "readerUi.emergencyOrder" },
  { id: "order", icon: "doc", label: "readerUi.courtOrder" },
  { id: "merits_opinion", icon: "scale", label: "readerUi.fullDecision" },
] as const;
const PENDING_KIND = {
  id: "pending_review",
  icon: "calendar",
  label: "readerUi.agreedToHearShort",
} as const;

/** One part of the case: a plain heading and the words, inside its drawing. */
function Beat({
  scene,
  title,
  text,
  data,
  point,
  note,
  sure,
  onViewSource,
}: {
  scene: CaseShape;
  title: string;
  text: string;
  data: CourtBriefData;
  point?: Point;
  note?: string;
  /** A court has ordered the effect; it is not only possible. */
  sure?: boolean;
  onViewSource?: (quote: BriefQuote) => void;
}) {
  const { t } = useAppTranslation();
  const { t: reader } = useLanguage();
  const [open, setOpen] = useState(false);
  const long = text.length > CLAMP;
  const quote = point?.quote;
  return (
    <View style={s.beat}>
      <CaseFrame shape={scene} sure={sure}>
        <Text
          style={[s.beatTitle, scene === "asked" && s.besideMark]}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {note ? (
          <Text style={[s.note, { color: CASE_COLORS[scene] }]}>{note}</Text>
        ) : null}
        {long && !open ? (
          <Text style={s.words} numberOfLines={4}>
            {text}
          </Text>
        ) : (
          <ReaderText text={text} terms={data.terms} style={s.words} />
        )}
        {long ? (
          <TouchableOpacity
            style={s.link}
            onPress={() => setOpen((value) => !value)}
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
          >
            <Text style={s.linkText}>
              {t(open ? "courtGlance.less" : "courtGlance.more")}
            </Text>
            <Icon
              name={open ? "minus" : "plus"}
              size={16}
              color={R.secondary}
            />
          </TouchableOpacity>
        ) : null}
        {/* Provenance travels with every claim, one tap from the passage. */}
        {open || !long ? (
          <>
            {point && quote && onViewSource ? (
              <TouchableOpacity
                style={s.link}
                onPress={() => onViewSource(courtSourceQuote(quote))}
                accessibilityRole="button"
              >
                <Text style={s.linkText}>{reader("readerUi.viewSource")}</Text>
                <Icon name="arrowRight" size={16} color={R.secondary} />
              </TouchableOpacity>
            ) : null}
            {point ? <SourcePills data={data} point={point} /> : null}
          </>
        ) : null}
      </CaseFrame>
    </View>
  );
}

/**
 * A case at a glance: its parties, the one-line outcome set large, then what
 * was asked, what happened, who feels it and what is still open.
 */
export function CourtGlance({
  data,
  title,
  pictured,
  onViewSource,
}: {
  data: CourtBriefData;
  title: string;
  /** The opening already shows this case's own picture. */
  pictured: boolean;
  onViewSource?: (quote: BriefQuote) => void;
}) {
  const { t } = useAppTranslation();
  const { t: reader } = useLanguage();
  const proceeding = useProceeding(data);
  const question = data.questions[0];
  const effect = data.effects[0];
  const unknown = data.unknowns[0];
  // Some stored records carry a field name where the group should be.
  const group =
    effect && !effect.group.includes("_") ? effect.group : undefined;

  const beats = [
    {
      key: "asked",
      scene: "asked" as const,
      title: t("courtGlance.asked"),
      text: question?.text ?? data.posture,
      point: question,
      note: undefined,
      sure: false,
    },
    {
      key: "did",
      scene: "did" as const,
      title: data.criminalCaseStatus
        ? reader("readerUi.docketRecords")
        : t("courtGlance.did"),
      text: data.action.text,
      point: data.action,
      note: undefined,
      sure: false,
    },
    ...(effect
      ? [
          {
            key: "who",
            scene: "who" as const,
            title: group ?? t("courtGlance.who"),
            text: effect.text,
            point: effect,
            note: reader(
              effect.certainty === "court_order"
                ? "readerUi.ordered"
                : "readerUi.possible",
            ),
            sure: effect.certainty === "court_order",
          },
        ]
      : []),
    ...(unknown
      ? [
          {
            key: "open",
            scene: "open" as const,
            title: t("courtGlance.open"),
            text: unknown,
            point: undefined,
            note: undefined,
            sure: false,
          },
        ]
      : []),
  ];

  return (
    <View testID="court-glance">
      {pictured ? null : (
        <View style={s.faceOff}>
          <CaseFaceOff title={title} />
        </View>
      )}
      <View style={s.stamp}>
        <View style={s.stampInner}>
          <Text style={s.stampText} maxFontSizeMultiplier={1.2}>
            {proceeding.badge.toLocaleUpperCase()}
          </Text>
        </View>
      </View>

      <View testID="court-brief-summary" style={s.verdict}>
        <ReaderText
          text={data.takeaway.text}
          terms={data.terms}
          style={s.verdictText}
          emphasize={false}
        />
        <SourcePills data={data} point={data.takeaway} />
      </View>

      <View style={s.story}>
        {beats.map(({ key, ...beat }) => (
          <Beat key={key} {...beat} data={data} onViewSource={onViewSource} />
        ))}
      </View>

      {data.criminalCaseStatus ? null : (
        <View style={s.kinds}>
          <Text style={s.beatTitle} accessibilityRole="header">
            {t("courtGlance.kind")}
          </Text>
          <View style={s.kindRow}>
            {(data.pendingReview ? [PENDING_KIND, ...KINDS] : KINDS).map(
              (kind) => {
                const on =
                  (data.pendingReview ? "pending_review" : data.proceeding) ===
                  kind.id;
                return (
                  <View
                    key={kind.id}
                    style={[s.kind, on ? null : s.kindOff]}
                    accessible
                    accessibilityLabel={reader(kind.label)}
                    accessibilityState={{ selected: on }}
                  >
                    <IconBadge name={kind.icon} size={56} />
                    <Text style={[s.kindLabel, on && s.kindLabelOn]}>
                      {reader(kind.label)}
                    </Text>
                    <View style={[s.kindMark, on && s.kindMarkOn]} />
                  </View>
                );
              },
            )}
          </View>
          <Text style={s.words}>{proceeding.detail}</Text>
        </View>
      )}
      <Text style={s.meta}>
        {data.court} · {data.docket}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  faceOff: { marginTop: 8, marginBottom: 28 },
  stamp: {
    alignSelf: "flex-start",
    marginTop: 4,
    marginBottom: 24,
    marginLeft: 4,
    padding: 3,
    borderWidth: 2.5,
    borderRadius: 8,
    borderColor: R.secondary,
    transform: [{ rotate: "-5deg" }],
  },
  stampInner: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderRadius: 4,
    borderColor: R.secondary,
  },
  stampText: {
    ...sf.heavy,
    fontSize: 17,
    letterSpacing: 2,
    color: R.secondary,
  },
  verdict: { gap: 6 },
  verdictText: {
    ...sf.heavy,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.7,
    color: R.text,
  },
  story: { marginTop: 36 },
  beat: { marginBottom: 36 },
  beatTitle: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.5,
    color: R.text,
  },
  /** Leaves room for the question mark that sits on the bubble. */
  besideMark: { paddingRight: 52 },
  note: { ...sf.bold, fontSize: 13, letterSpacing: 0.8 },
  words: { ...T.body, color: R.reading },
  link: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    minHeight: 44,
  },
  linkText: { ...sf.bold, fontSize: 17, color: R.secondary },
  kinds: {
    gap: 18,
    paddingTop: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: R.rule,
  },
  kindRow: { flexDirection: "row", gap: 8 },
  kind: { flex: 1, alignItems: "center", gap: 10 },
  kindOff: { opacity: 0.32 },
  kindLabel: {
    ...sf.semibold,
    fontSize: 15,
    lineHeight: 19,
    textAlign: "center",
    color: R.text,
  },
  kindLabelOn: { ...sf.heavy },
  kindMark: { width: 28, height: 4, borderRadius: 2, marginTop: "auto" },
  kindMarkOn: { backgroundColor: R.secondary },
  meta: { ...T.label, color: R.muted, marginTop: 20 },
});
