/**
 * Detail screen for one local-government decision: canonical Matter info,
 * the multi-meeting occurrence timeline, official documents, and honest
 * participation guidance. Only API-supported fields are shown.
 *
 * The headline is always the city's own English title. Billion's AI brief sits
 * behind the Explanation toggle with its label.
 */
import type { ReactNode } from "react";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { DecisionDetail } from "~/utils/local-government";
import { ExternalLink } from "~/components/ExternalLink";
import {
  DocumentsSection,
  ParticipationCard,
} from "~/components/local-government/DocumentsSection";
import { LifecycleMark } from "~/components/local-government/LifecycleMark";
import { LocalDecisionBrief } from "~/components/local-government/LocalDecisionBrief";
import { LocalDecisionFollow } from "~/components/local-government/LocalDecisionFollow";
import { OccurrenceTimeline } from "~/components/local-government/OccurrenceTimeline";
import { ArticleOpening } from "~/components/ui/ArticleOpening";
import { Icon } from "~/components/ui/Icon";
import { NavHeader, navHeaderHeight } from "~/components/ui/NavHeader";
import {
  ReadingBacking,
  ReadingProgress,
  ScrollOffset,
  useReadingScroll,
} from "~/components/ui/ReadingScroll";
import { Segmented } from "~/components/ui/Segmented";
import { InkRule } from "~/components/viz/Ink";
import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useSavedContent } from "~/hooks/useSavedContent";
import {
  DigestPalette as P,
  BillReaderPalette as R,
  BillReaderSpace as S,
  sf,
} from "~/styles";
import { trpc } from "~/utils/api";
import { getBaseUrl } from "~/utils/base-url";
import { headingTitle } from "~/utils/card-words";
import { followAccessibilityLabel } from "~/utils/follow-copy";
import {
  detailFace,
  formatMeetingDate,
  latestOccurrence,
  nextUpcomingOccurrence,
  parseDate,
} from "~/utils/local-government";

type Mode = "record" | "brief";

export default function LocalDecisionDetailScreen() {
  const { t: tx } = useAppTranslation();

  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === "string" ? params.id : undefined;

  const query = useQuery({
    ...trpc.legistar.getDecision.queryOptions({ id: id ?? "" }),
    enabled: Boolean(id),
    retry: false,
  });

  const errorCode = query.error?.data?.code;

  if (!id || errorCode === "NOT_FOUND") {
    return (
      <StateScreen onBack={() => router.back()}>
        <DetailState
          title={tx("This decision isn't available")}
          body={tx(
            "It may have been removed from the official record, or the link is out of date.",
          )}
        />
      </StateScreen>
    );
  }

  if (query.isLoading) {
    return (
      <StateScreen onBack={() => router.back()}>
        <View style={s.center}>
          <ActivityIndicator size="large" color={P.spark} />
        </View>
      </StateScreen>
    );
  }

  if (query.error || !query.data) {
    return (
      <StateScreen onBack={() => router.back()}>
        <DetailState
          title={tx("Couldn't load this decision")}
          body={tx(
            "The official records source didn't respond. Your link is still valid — try again.",
          )}
        />
      </StateScreen>
    );
  }

  // The key resets mode, history and scroll when the link opens another decision.
  return (
    <DecisionBody
      key={query.data.id}
      decision={query.data}
      onBack={() => router.back()}
    />
  );
}

function StateScreen({
  onBack,
  children,
}: {
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <View style={s.screen}>
      <NavHeader compact tone="reader" title="" onBack={onBack} />
      {children}
    </View>
  );
}

function DecisionBody({
  decision,
  onBack,
}: {
  decision: DecisionDetail;
  onBack: () => void;
}) {
  const { t: tx, language } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const reading = useReadingScroll();
  const { isSaved, toggleSave } = useSavedContent();

  const [historyOpen, setHistoryOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("record");

  const face = detailFace(decision, language);
  const saved = isSaved(decision.id);
  const latest = latestOccurrence(decision.occurrences);
  const upcoming = nextUpcomingOccurrence(decision.occurrences);
  const title = headingTitle(decision.title);
  const headerHeight = navHeaderHeight(insets.top);

  const share = () => {
    const url = `${getBaseUrl()}/local/${encodeURIComponent(decision.jurisdictionKey)}/${encodeURIComponent(decision.id)}`;
    void Share.share({
      message: `${decision.title}\n${url}`,
      url,
    }).catch(() => Alert.alert(tx("localDetail.shareFailed")));
  };

  return (
    <View style={s.screen}>
      <ScrollOffset.Provider value={reading.offset}>
        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
          onScroll={reading.onScroll}
          scrollEventThrottle={16}
        >
          <ArticleOpening
            topSpace={headerHeight}
            title={title}
            titleLanguage="en"
            titleTestID="decision-title"
            art={
              <SubjectArt
                subject={face.subject}
                seed={decision.id}
                style={s.art}
              />
            }
            metadata={
              <>
                {face.topic ? <Text style={s.topic}>{face.topic}</Text> : null}
                <Text style={s.original}>{tx("localDetail.original")}</Text>
              </>
            }
          />

          <View style={s.standing}>
            <Heading>{tx("localDetail.standing")}</Heading>
            <Text style={s.subline}>{tx("localDetail.standingNote")}</Text>
            <LifecycleMark mark={face.mark} seed={decision.id} size="lg" />
            <Text style={s.jurisdiction}>{decision.jurisdiction}</Text>
            {decision.sourceUrl ? (
              <ExternalLink href={decision.sourceUrl} asChild>
                <TouchableOpacity style={s.link} accessibilityRole="link">
                  <Text style={s.linkText}>{tx("localDetail.evidence")}</Text>
                  <Icon name="external" size={12} color={P.spark} />
                </TouchableOpacity>
              </ExternalLink>
            ) : null}
          </View>

          <LocalDecisionFollow id={decision.id} title={decision.title} />

          {decision.brief ? (
            <View style={s.modes}>
              <Segmented<Mode>
                options={[
                  { id: "record", label: tx("localDetail.record") },
                  { id: "brief", label: tx("localDetail.explanation") },
                ]}
                value={mode}
                onChange={setMode}
              />
            </View>
          ) : null}

          {mode === "brief" && decision.brief ? (
            <LocalDecisionBrief
              brief={decision.brief}
              documents={decision.documents}
            />
          ) : (
            <>
              <Rule seed={`${decision.id}-record`} />
              <Heading>{tx("localDetail.recordHeading")}</Heading>
              <View style={s.facts}>
                {decision.status?.trim() ? (
                  <FactRow
                    label={tx("Status")}
                    value={decision.status.trim()}
                  />
                ) : null}
                {upcoming ? (
                  <FactRow
                    label={tx("Next public meeting")}
                    value={`${formatMeetingDate(upcoming.startsAt, language)} · ${upcoming.body}`}
                  />
                ) : decision.occurrences[0] ? (
                  <FactRow
                    label={tx("Most recent meeting")}
                    value={`${formatMeetingDate(latest?.startsAt, language)} · ${latest?.body}`}
                  />
                ) : (
                  <FactRow
                    label={tx("Meetings")}
                    value={tx("No meeting appearances published yet")}
                  />
                )}
                {decision.fileNumber ? (
                  <FactRow
                    label={tx("File number")}
                    value={decision.fileNumber}
                  />
                ) : null}
                {decision.type ? (
                  <FactRow label={tx("Type")} value={decision.type} />
                ) : null}
                {parseDate(decision.introDate) ? (
                  <FactRow
                    label={tx("Introduced")}
                    value={formatMeetingDate(decision.introDate, language)}
                  />
                ) : null}
                {decision.enactmentNumber &&
                parseDate(decision.enactmentDate) ? (
                  <FactRow
                    label={tx("Enacted ({value1})", {
                      value1: decision.enactmentNumber,
                    })}
                    value={formatMeetingDate(decision.enactmentDate, language)}
                  />
                ) : null}
              </View>

              <Rule seed={`${decision.id}-meetings`} />
              {decision.occurrences.length > 0 ? (
                <>
                  <Heading>
                    {decision.occurrences.length > 1
                      ? tx("Considered at {value1} meetings", {
                          value1: decision.occurrences.length,
                        })
                      : tx("Meeting appearance")}
                  </Heading>
                  <OccurrenceTimeline
                    occurrences={decision.occurrences}
                    votes={decision.votes}
                  />
                </>
              ) : (
                <Text style={s.partialNote}>
                  {tx(
                    "This file exists in the official record, but no meeting agenda has published it yet.",
                  )}
                </Text>
              )}

              {decision.history.length > 0 ? (
                <>
                  <TouchableOpacity
                    onPress={() => setHistoryOpen((open) => !open)}
                    style={s.historyToggle}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: historyOpen }}
                  >
                    <Text style={s.historyToggleText}>
                      {tx("{value1} published action history ( {value2})", {
                        value1: historyOpen ? tx("Hide") : tx("Show"),
                        value2: decision.history.length,
                      })}
                    </Text>
                    <Icon
                      name={historyOpen ? "chevD" : "chevR"}
                      size={14}
                      color={P.quiet}
                    />
                  </TouchableOpacity>
                  {historyOpen ? (
                    <View style={s.historyList}>
                      {decision.history.map((entry) => (
                        <View key={entry.id} style={s.historyRow}>
                          <Text style={s.historyDate}>
                            {entry.actionDate
                              ? formatMeetingDate(entry.actionDate, language)
                              : tx("Undated")}
                          </Text>
                          <Text style={s.historyAction}>
                            {[entry.body, entry.action]
                              .filter(Boolean)
                              .join(" · ")}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </>
              ) : null}

              <Rule seed={`${decision.id}-documents`} />
              <DocumentsSection
                documents={decision.documents}
                publicComments={decision.publicComments}
              />

              <ParticipationCard participation={decision.participation} />

              <Text style={s.provenance}>
                {tx("localDetail.provenance", {
                  date: formatMeetingDate(decision.sourceUpdatedAt, language),
                })}
              </Text>
            </>
          )}
        </ScrollView>
      </ScrollOffset.Provider>
      <ReadingBacking offset={reading.offset} height={headerHeight} />
      <NavHeader
        compact
        floating
        tone="reader"
        title=""
        onBack={onBack}
        action={
          <>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={tx("localDetail.share")}
              style={s.headerAction}
              onPress={share}
            >
              <Icon name="share" size={23} color={R.text} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={followAccessibilityLabel(
                "local_decision",
                saved,
                decision.title,
                language,
              )}
              accessibilityState={{ selected: saved }}
              style={s.headerAction}
              onPress={() =>
                toggleSave({
                  id: decision.id,
                  type: "local_decision",
                  title: decision.title,
                })
              }
            >
              <Icon
                name={saved ? "bookmarkFill" : "bookmark"}
                size={23}
                color={R.text}
              />
            </TouchableOpacity>
          </>
        }
      />
      <ReadingProgress
        progress={reading.progress}
        shown={reading.shown}
        top={headerHeight - 1}
      />
    </View>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Text style={s.heading} accessibilityRole="header">
      {children}
    </Text>
  );
}

function Rule({ seed }: { seed: string }) {
  return (
    <View style={s.rule}>
      <InkRule seed={seed} pad={S.page} flush />
    </View>
  );
}

function FactRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.factRow}>
      <Text style={s.factLabel}>{label}</Text>
      <Text style={s.factValue}>{value}</Text>
    </View>
  );
}

function DetailState({ title, body }: { title: string; body: string }) {
  return (
    <View style={s.center}>
      <Text style={s.stateTitle}>{title}</Text>
      <Text style={s.stateBody}>{body}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: R.canvas },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: S.page, paddingBottom: 48, gap: 16 },
  art: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 32,
  },
  headerAction: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  topic: { ...sf.bold, fontSize: 13, color: P.spark },
  original: { ...sf.regular, fontSize: 13, color: R.muted },
  standing: { gap: 8 },
  subline: { ...sf.regular, fontSize: 13, color: R.muted, marginTop: -4 },
  jurisdiction: { ...sf.regular, fontSize: 14, lineHeight: 20, color: R.muted },
  link: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    minHeight: 44,
  },
  linkText: { ...sf.semibold, fontSize: 14, color: P.spark },
  modes: { marginTop: 4 },
  rule: { marginTop: 8 },
  heading: {
    ...sf.heavy,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
    color: R.text,
  },
  facts: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: R.rule },
  factRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: R.rule,
  },
  factLabel: { ...sf.medium, fontSize: 14, flexShrink: 0, color: R.muted },
  factValue: {
    ...sf.medium,
    fontSize: 14,
    textAlign: "right",
    flexShrink: 1,
    color: R.text,
  },
  partialNote: { ...sf.regular, fontSize: 14, lineHeight: 20, color: R.muted },
  historyToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: R.rule,
  },
  historyToggleText: { ...sf.semibold, fontSize: 14, color: R.text },
  historyList: { gap: 12 },
  historyRow: { gap: 2 },
  historyDate: { ...sf.semibold, fontSize: 13, color: R.text },
  historyAction: {
    ...sf.regular,
    fontSize: 13,
    lineHeight: 18,
    color: R.muted,
  },
  provenance: { ...sf.regular, fontSize: 12, lineHeight: 17, color: R.muted },
  stateTitle: {
    ...sf.heavy,
    fontSize: 18,
    textAlign: "center",
    color: R.text,
  },
  stateBody: {
    ...sf.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    color: R.muted,
  },
});
