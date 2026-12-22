import type { ImageSource } from "expo-image";
import type { ReactNode } from "react";
import { useRef, useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Markdown from "@ronradtke/react-native-markdown-display";

import type { BillBriefData, BriefQuote } from "./BillBrief";
import { LawJourney } from "~/components/viz/LawJourney";
import { OpenQuestionScene } from "~/components/viz/OpenQuestionScene";
import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useLanguage } from "~/hooks/useLanguage";
import {
  darkTheme,
  getMarkdownStyles,
  BillReaderPalette as R,
  BillReaderSpace as S,
  sf,
  BillReaderType as T,
} from "~/styles";
import { subjectFor } from "~/utils/subject-art";
import { AffectedDetail } from "./AffectedDetail";
import { AffectedGroups } from "./AffectedGroups";
import { ArticleOpening } from "./ArticleOpening";
import { getBillFactFigure } from "./bill-fact-figure";
import { getBillVisualKind } from "./bill-visual";
import { BillChangeExplanation } from "./BillChangeExplanation";
import { BillChangeExplorer } from "./BillChangeExplorer";
import { BillChangeMap } from "./BillChangeMap";
import { BillFactFigure } from "./BillFactFigure";
import { Icon } from "./Icon";
import { Swash } from "./marks";
import { readerLayout, ReaderReveal } from "./ReaderMotion";
import { ReaderPressable } from "./ReaderPressable";
import { ReaderText } from "./ReaderText";

export function BillOverview({
  data,
  officialTitle,
  billNumber,
  status,
  jurisdiction,
  imageSource,
  imageCredit,
  onRead,
  onDetails,
  onOriginal,
  onViewSource,
  onJump,
  topSpace,
  debate,
}: {
  data: BillBriefData;
  officialTitle: string;
  billNumber?: string | null;
  /** The projected status label; drives the path-to-law graphic. */
  status?: string | null;
  jurisdiction?: string | null;
  imageSource?: ImageSource;
  /** Shown on the picture only when Billion generated it. */
  imageCredit?: string;
  onRead: () => void;
  onDetails: () => void;
  onOriginal: () => void;
  onViewSource: (quote: BriefQuote) => void;
  onJump?: (y: number, animated: boolean) => void;
  topSpace?: number;
  /** Where the bill's debate begins, before the links onward. */
  debate?: ReactNode;
}) {
  const { t } = useLanguage();
  const { t: appText } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const rootY = useRef(0);
  const figureY = useRef(0);
  const sectionY = useRef<
    Partial<Record<"changes" | "people" | "questions", number>>
  >({});
  const hasDeck = !!data.summary?.trim();
  const [person, setPerson] = useState<number | null>(null);
  const [questionsOpen, setQuestionsOpen] = useState(false);
  const [storyVisible, setStoryVisible] = useState(false);
  const [contentsOpen, setContentsOpen] = useState(false);
  const activePerson = person === null ? null : data.affected[person];
  const lead = data.changes[0];
  const firstUnknown = data.unknowns[0];
  const story = data.deepDive;
  const figure = getBillFactFigure(data.facts);
  const showChangeMap = getBillVisualKind(data.facts) === "changes";
  // A provision label can depend on context the opening has not supplied yet.
  // Older briefs keep their source title until a standalone headline is authored.
  const headline = data.headline ?? officialTitle;
  const subject = subjectFor({
    visual: data.visual,
    title: officialTitle,
    description: data.summary,
  });
  const state = t(
    data.legalStatus === "enacted" ? "readerUi.law" : "readerUi.proposedNotLaw",
  );
  const markdownStyles = getMarkdownStyles({
    ...darkTheme,
    foreground: R.text,
    accent: R.link,
    muted: R.surface,
  });

  return (
    <Animated.View
      key={fontScale}
      layout={readerLayout}
      style={s.root}
      testID="bill-overview"
      onLayout={(event) => {
        rootY.current = event.nativeEvent.layout.y;
      }}
    >
      <ArticleOpening
        topSpace={topSpace}
        title={headline}
        titleTestID="overview-headline"
        imageSource={imageSource}
        imageCredit={imageCredit}
        art={
          subject ? (
            <SubjectArt subject={subject} style={StyleSheet.absoluteFill} />
          ) : undefined
        }
        metadata={
          <>
            {billNumber ? <Text style={s.billNumber}>{billNumber}</Text> : null}
            <Text style={s.legalState}>{state}</Text>
          </>
        }
      />
      {hasDeck && data.summary ? (
        <ReaderText
          text={data.summary}
          terms={data.terms}
          style={s.deck}
          emphasize={false}
        />
      ) : null}
      {data.writtenBeforeLaw ? (
        <Text style={s.beforeLaw} testID="overview-written-before-law">
          {t("readerUi.writtenBeforeLaw")}
        </Text>
      ) : null}
      <View style={s.readerTools}>
        <Text style={[s.attribution, { marginTop: 0 }]}>
          {t("readerUi.billionAi")}
        </Text>
        {onJump ? (
          <ReaderPressable
            style={s.contentsToggle}
            onPress={() => setContentsOpen(true)}
            accessibilityRole="button"
            accessibilityState={{ expanded: contentsOpen }}
            testID="overview-contents"
          >
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Icon name="book" size={16} color={R.muted} />
            </View>
            <Text style={s.jumpText}>{t("readerUi.onThisPage")}</Text>
          </ReaderPressable>
        ) : null}
      </View>
      {lead ? (
        <Animated.View
          style={s.changes}
          layout={readerLayout}
          onLayout={(event) => {
            sectionY.current.changes = event.nativeEvent.layout.y;
          }}
        >
          <View style={s.lead}>
            {showChangeMap || data.changes.length <= 1 ? (
              <View style={s.leadHeading}>
                <Text
                  style={s.display}
                  accessibilityRole="header"
                  testID="overview-main-change"
                >
                  {t(
                    data.legalStatus === "enacted"
                      ? "readerUi.underLaw"
                      : "readerUi.ifPasses",
                  )}
                </Text>
                <Swash />
              </View>
            ) : null}
            {!showChangeMap && data.changes.length > 1 ? (
              <BillChangeExplorer data={data} onViewSource={onViewSource} />
            ) : (
              <BillChangeExplanation
                change={lead}
                presentation="story"
                showScenario={false}
                index={0}
                legalStatus={data.legalStatus}
                terms={data.terms}
                onViewSource={onViewSource}
              />
            )}
          </View>
          {showChangeMap ? (
            <BillChangeMap data={data} onViewSource={onViewSource} />
          ) : null}
          {figure ? (
            <View
              style={s.figureCard}
              onLayout={(event) => {
                figureY.current = event.nativeEvent.layout.y;
              }}
            >
              <BillFactFigure
                figure={figure}
                onViewSource={onViewSource}
                changes={data.changes}
                legalStatus={data.legalStatus}
                onInspect={
                  onJump
                    ? (y) =>
                        onJump(
                          Math.max(
                            0,
                            rootY.current +
                              (sectionY.current.changes ?? 0) +
                              figureY.current +
                              y -
                              S.group,
                          ),
                          !reduceMotion,
                        )
                    : undefined
                }
              />
            </View>
          ) : null}
        </Animated.View>
      ) : null}

      {status ? (
        <View style={s.path} testID="overview-path">
          <Text style={s.display} accessibilityRole="header">
            {appText("homeVisual.rings")}
          </Text>
          <LawJourney status={status} jurisdiction={jurisdiction} />
        </View>
      ) : null}

      {data.affected.length ? (
        <Animated.View
          layout={readerLayout}
          style={s.section}
          testID="overview-people"
          onLayout={(event) => {
            sectionY.current.people = event.nativeEvent.layout.y;
          }}
        >
          <Text style={s.display} accessibilityRole="header">
            {t("readerUi.whoCouldBeAffected")}
          </Text>
          <AffectedGroups
            affected={data.affected}
            selected={person}
            onSelect={setPerson}
          />
        </Animated.View>
      ) : null}

      {firstUnknown ? (
        <Animated.View
          layout={readerLayout}
          style={s.uncertainty}
          testID="overview-uncertainty"
          onLayout={(event) => {
            sectionY.current.questions = event.nativeEvent.layout.y;
          }}
        >
          <Text style={s.display} accessibilityRole="header">
            {t("readerUi.whatRemainsUnclear")}
          </Text>
          <OpenQuestionScene count={data.unknowns.length} />
          <View style={s.openQuestion}>
            <Text style={s.openNumber}>1</Text>
            <View style={s.openCopy}>
              <ReaderText text={firstUnknown} terms={data.terms} />
            </View>
          </View>
          {questionsOpen ? (
            <ReaderReveal style={s.questions}>
              {data.unknowns.slice(1).map((text, index) => (
                <View key={index} style={s.openQuestion}>
                  <Text style={s.openNumber}>{index + 2}</Text>
                  <View style={s.openCopy}>
                    <ReaderText text={text} terms={data.terms} />
                  </View>
                </View>
              ))}
            </ReaderReveal>
          ) : null}
          {data.unknowns.length > 1 ? (
            <ReaderPressable
              style={s.textAction}
              onPress={() => setQuestionsOpen((value) => !value)}
              accessibilityRole="button"
              accessibilityState={{ expanded: questionsOpen }}
              testID="overview-more-questions"
            >
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <Icon
                  name={questionsOpen ? "minus" : "help"}
                  size={16}
                  color={R.secondary}
                />
              </View>
              <Text style={s.quietAction}>
                {t(
                  questionsOpen
                    ? "readerUi.fewerQuestions"
                    : "readerUi.moreQuestions",
                )}
              </Text>
            </ReaderPressable>
          ) : null}
        </Animated.View>
      ) : null}

      {debate ? (
        <Animated.View layout={readerLayout} style={s.debate}>
          {debate}
        </Animated.View>
      ) : null}

      <Animated.View layout={readerLayout} style={s.ending}>
        <View style={s.readingLinks}>
          {story ? (
            <ReaderPressable
              style={s.indexRow}
              onPress={() => setStoryVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={t("readerUi.readStory")}
              testID="overview-read"
            >
              <Text style={s.supportingLink}>{t("readerUi.readStory")}</Text>
              <Icon name="arrowRight" size={18} color={R.secondary} />
            </ReaderPressable>
          ) : null}
          <ReaderPressable
            style={s.indexRow}
            onPress={onRead}
            accessibilityRole="button"
            accessibilityLabel={t("readerUi.fullBrief")}
            testID="overview-full-brief"
          >
            <Text style={s.supportingLink}>{t("readerUi.fullBrief")}</Text>
            <Icon name="arrowRight" size={18} color={R.secondary} />
          </ReaderPressable>
          <ReaderPressable
            style={s.indexRow}
            onPress={onDetails}
            accessibilityRole="button"
            accessibilityLabel={t("readerUi.billDetails")}
            testID="overview-bill-details"
          >
            <Text style={s.supportingLink}>{t("readerUi.billDetails")}</Text>
            <Icon name="arrowRight" size={18} color={R.secondary} />
          </ReaderPressable>
        </View>
        <ReaderPressable
          style={s.original}
          onPress={onOriginal}
          accessibilityRole="button"
          testID="overview-original"
        >
          <View style={s.originalCopy}>
            <Text style={s.actionText}>
              {t("readerUi.originalLegislation")}
            </Text>
            <Text style={s.sourceIdentity}>
              {billNumber} · {officialTitle}
            </Text>
          </View>
          <Icon name="external" size={22} color={R.secondary} />
        </ReaderPressable>
      </Animated.View>

      <Modal
        visible={!!activePerson}
        animationType={reduceMotion ? "none" : "slide"}
        presentationStyle="pageSheet"
        allowSwipeDismissal
        onRequestClose={() => setPerson(null)}
      >
        <View
          style={[
            s.sheet,
            { paddingTop: Platform.OS === "ios" ? 12 : insets.top + 12 },
          ]}
          accessibilityViewIsModal
        >
          <View style={s.sheetToolbar}>
            <Text style={s.contentsTitle} accessibilityRole="header">
              {activePerson?.group}
            </Text>
            <ReaderPressable
              style={s.utilityAction}
              onPress={() => setPerson(null)}
              accessibilityRole="button"
              accessibilityLabel={t("readerUi.close")}
              testID="overview-person-close"
            >
              <Icon name="close" size={20} color={R.text} />
            </ReaderPressable>
          </View>
          <ScrollView
            contentContainerStyle={[
              s.sheetContent,
              { paddingBottom: insets.bottom + S.block },
            ]}
          >
            {activePerson ? (
              <AffectedDetail group={activePerson} terms={data.terms} />
            ) : null}
            <Text style={s.sourceIdentity}>{t("readerUi.billionAi")}</Text>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={contentsOpen}
        animationType={reduceMotion ? "none" : "slide"}
        presentationStyle="pageSheet"
        allowSwipeDismissal
        onRequestClose={() => setContentsOpen(false)}
      >
        <View
          style={[
            s.sheet,
            { paddingTop: Platform.OS === "ios" ? 12 : insets.top + 12 },
          ]}
          accessibilityViewIsModal
        >
          <View style={s.sheetToolbar}>
            <Text style={s.contentsTitle} accessibilityRole="header">
              {t("readerUi.onThisPage")}
            </Text>
            <ReaderPressable
              style={s.utilityAction}
              onPress={() => setContentsOpen(false)}
              accessibilityRole="button"
              accessibilityLabel={t("readerUi.close")}
              testID="overview-contents-close"
            >
              <Icon name="close" size={20} color={R.text} />
            </ReaderPressable>
          </View>
          <ScrollView
            contentContainerStyle={[
              s.contentsList,
              { paddingBottom: insets.bottom + S.block },
            ]}
          >
            {(
              [
                {
                  key: "changes",
                  icon: "sliders",
                  label: "readerUi.changeQuestion",
                  visible: !!lead,
                },
                {
                  key: "people",
                  icon: "users",
                  label: "readerUi.peopleQuestion",
                  visible: data.affected.length > 0,
                },
                {
                  key: "questions",
                  icon: "help",
                  label: "readerUi.unknownQuestion",
                  visible: data.unknowns.length > 0,
                },
              ] as const
            )
              .filter((item) => item.visible)
              .map((item) => (
                <ReaderPressable
                  key={item.key}
                  style={s.contentsLink}
                  accessibilityRole="button"
                  testID={`overview-jump-${item.key}`}
                  onPress={() => {
                    setContentsOpen(false);
                    const y = sectionY.current[item.key];
                    if (y !== undefined)
                      onJump?.(
                        Math.max(0, rootY.current + y - S.group),
                        !reduceMotion,
                      );
                  }}
                >
                  <View
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  >
                    <Icon name={item.icon} size={17} color={R.muted} />
                  </View>
                  <Text style={s.contentsLinkText}>{t(item.label)}</Text>
                </ReaderPressable>
              ))}
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={storyVisible}
        animationType={reduceMotion ? "none" : "slide"}
        presentationStyle="pageSheet"
        allowSwipeDismissal
        onRequestClose={() => setStoryVisible(false)}
      >
        <View
          style={[
            s.sheet,
            { paddingTop: Platform.OS === "ios" ? 12 : insets.top + 12 },
          ]}
          accessibilityViewIsModal
        >
          <View style={s.sheetToolbar}>
            <Text style={[s.attribution, { flex: 1, marginTop: 0 }]}>
              {t("readerUi.billionAi")} · {billNumber}
            </Text>
            <ReaderPressable
              style={s.utilityAction}
              onPress={() => setStoryVisible(false)}
              accessibilityRole="button"
              accessibilityLabel={t("readerUi.close")}
              testID="overview-close"
            >
              <Icon name="close" size={20} color={R.text} />
            </ReaderPressable>
          </View>
          <ScrollView
            contentContainerStyle={[
              s.sheetContent,
              { paddingBottom: insets.bottom + 28 },
            ]}
          >
            <Text style={s.legalState}>{state}</Text>
            <Text style={s.headline}>{story?.title}</Text>
            <Markdown
              style={{
                ...markdownStyles,
                body: { ...markdownStyles.body, ...T.body },
                heading1: {
                  ...markdownStyles.heading1,
                  ...T.title,
                  ...sf.semibold,
                  color: R.text,
                },
                heading2: {
                  ...markdownStyles.heading2,
                  ...T.title,
                  ...sf.semibold,
                  color: R.text,
                },
              }}
            >
              {story?.body ?? ""}
            </Markdown>
            {data.unknowns.length ? (
              <View style={s.uncertainty}>
                <Text style={s.sectionHeading}>
                  {t("readerUi.whatRemainsUnclear")}
                </Text>
                {data.unknowns.map((text, index) => (
                  <ReaderText key={index} text={text} terms={data.terms} />
                ))}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </Modal>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  root: { paddingTop: 0 },
  readerTools: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: S.group,
    marginTop: S.inline,
  },
  contentsToggle: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: S.inline,
  },
  contentsTitle: { ...T.title, color: R.text, flex: 1 },
  contentsList: { paddingHorizontal: S.page, paddingTop: S.group },
  contentsLink: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: S.group,
    paddingVertical: S.group,
  },
  contentsLinkText: { ...T.body, color: R.text, flex: 1 },
  jumpText: { ...T.label, color: R.muted },
  billNumber: {
    ...T.label,
    ...sf.heavy,
    fontSize: 13,
    color: "#000000",
    backgroundColor: R.secondary,
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  legalState: {
    ...T.label,
    ...sf.bold,
    fontSize: 13,
    color: R.text,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  headline: { ...T.display, color: R.text },
  deck: {
    ...T.body,
    color: R.reading,
    marginTop: 0,
  },
  beforeLaw: { ...T.label, color: R.link, marginTop: 12 },
  attribution: { ...T.label, color: R.muted, marginTop: 8 },
  utilityAction: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  changes: {
    marginTop: 20,
  },
  questions: { gap: 20, marginTop: 20 },
  openQuestion: { flexDirection: "row", gap: 16 },
  openNumber: {
    ...sf.heavy,
    minWidth: 28,
    fontSize: 40,
    lineHeight: 42,
    color: R.secondary,
    fontVariant: ["tabular-nums"],
  },
  openCopy: { flex: 1 },
  display: {
    ...sf.heavy,
    fontSize: 26,
    lineHeight: 31,
    letterSpacing: -0.7,
    color: R.text,
  },
  leadHeading: { gap: 2, alignItems: "flex-start", marginBottom: 6 },
  lead: {
    gap: 8,
  },
  figureCard: {
    marginTop: 40,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: R.rule,
  },
  section: {
    marginTop: 40,
    paddingTop: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: R.rule,
  },
  path: {
    marginTop: 16,
    paddingTop: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: R.rule,
  },
  sectionHeading: {
    ...T.label,
    color: R.secondary,
    marginBottom: S.inline,
  },
  supportingHeading: {
    ...T.label,
    color: R.muted,
    marginTop: 20,
    marginBottom: 8,
  },
  provision: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: R.rule,
  },
  disclosureHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    minHeight: 60,
    paddingVertical: 16,
  },
  provisionTitle: {
    ...T.body,
    ...sf.medium,
    flex: 1,
    color: R.text,
  },
  uncertainty: {
    marginTop: 40,
    paddingTop: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: R.rule,
  },
  indexRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 68,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: R.rule,
  },
  textAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    marginTop: 8,
  },
  actionText: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.6,
    color: R.text,
  },
  debate: { marginTop: 40 },
  ending: {
    marginTop: 40,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: R.rule,
  },
  readingLinks: {
    paddingVertical: 0,
  },
  supportingLink: {
    ...T.body,
    ...sf.semibold,
    fontSize: 19,
    letterSpacing: -0.3,
    color: R.text,
    flex: 1,
  },
  quietAction: {
    ...T.label,
    ...sf.semibold,
    color: R.secondary,
    flexShrink: 1,
  },
  original: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 28,
  },
  originalCopy: { flex: 1, gap: 6 },
  sourceIdentity: { ...T.label, color: R.muted },
  sheet: { flex: 1, backgroundColor: R.canvas },
  sheetToolbar: {
    paddingLeft: S.page,
    paddingRight: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sheetContent: { paddingHorizontal: S.page, paddingTop: 24, gap: 24 },
});
