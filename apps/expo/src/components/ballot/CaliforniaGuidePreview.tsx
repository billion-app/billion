import type { ViewToken } from "react-native";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  LayoutAnimation,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused, useRouter, useScrollToTop } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { plainTrillionText, trillionEmphasis } from "@acme/validators";

import type { GuideVote } from "./GuideVoteResult";
import type { SymbolIconName } from "~/components/ui/Icon";
import type { RouterOutputs } from "~/utils/api";
import { SourceLink } from "~/components/ballot-evidence/BallotEvidence";
import { ProfileMarkButton } from "~/components/DigestProfileMark";
import { JurisdictionPicker } from "~/components/JurisdictionPicker";
import { LanguageButton } from "~/components/LanguageButton";
import { Text } from "~/components/Themed";
import { Icon, Pill, Pills, PrimaryButton } from "~/components/ui";
import { IconBadge } from "~/components/ui/Icon";
import { Masthead } from "~/components/ui/Masthead";
import { InkRule } from "~/components/viz/Ink";
import { posthog } from "~/config/posthog";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useIdleBallotPreloading } from "~/hooks/useIdleBallotPreloading";
import { useLanguage } from "~/hooks/useLanguage";
import { useMeasureTranslation } from "~/hooks/useMeasureTranslation";
import { usePollVisibility } from "~/hooks/usePollVisibility";
import { useTabBarScroll } from "~/hooks/useTabBarMinimize";
import { useUserAddress } from "~/hooks/useUserAddress";
import { translateAppLabel } from "~/i18n/app-strings";
import {
  DigestSpace,
  DigestPalette as P,
  sf,
  TAB_BAR_CLEARANCE,
} from "~/styles";
import { trpc } from "~/utils/api";
import {
  ballotScore,
  leadingSide,
  questionSubject,
  sharePercent,
} from "~/utils/ballot-score";
import { guideCandidateRoute } from "~/utils/candidate-explainer";
import { candidatePhoto, partyName } from "~/utils/candidate-photos";
import { daysUntil } from "~/utils/dates";
import { jurisdictionText } from "~/utils/jurisdiction";
import {
  propositionDetailRoute,
  splitOfficialTitle,
} from "~/utils/proposition-explainers";
import { regionalMeasureRoute } from "~/utils/regional-measures";
import { CountStroke } from "./CountStroke";
import { guideListStamp, resultsReported } from "./guide-list-stamp";
import { FaceOff, QuestionPrint, VoteTide } from "./GuideDrawings";
import { GuidePollResult } from "./GuidePollResult";
import { GuideListStampLine, useGuideVoteLabel } from "./GuideVoteResult";

type Guide = NonNullable<RouterOutputs["civic"]["getCaliforniaGuide"]>;
type Candidate = Guide["candidates"][number];
type Measure = Guide["measures"][number];
type Standing =
  RouterOutputs["civic"]["getCaliforniaGuideStandings"]["measures"][string];
function officialMeasure(standing: Standing | undefined) {
  return standing?.kind === "official" ? standing.result : undefined;
}
function officialCandidate(
  standing:
    | RouterOutputs["civic"]["getCaliforniaGuideStandings"]["candidates"][string]
    | undefined,
) {
  return standing?.kind === "official" ? standing.result : undefined;
}
type GuideTab = "measures" | "offices";

const MEASURE_VIEWABILITY = { itemVisiblePercentThreshold: 1 };

const COUNTY_OFFICES_URL =
  "https://www.sos.ca.gov/elections/voting-resources/county-elections-offices";

function officeGroups(candidates: readonly Candidate[]) {
  const groups = new Map<
    string,
    { slug: string; name?: string; candidates: Candidate[] }
  >();
  for (const candidate of candidates) {
    const group = groups.get(candidate.officeSlug);
    if (group) group.candidates.push(candidate);
    else
      groups.set(candidate.officeSlug, {
        slug: candidate.officeSlug,
        name: candidate.officeName,
        candidates: [candidate],
      });
  }
  return [...groups.values()];
}

function MeasureRow({
  measure: originalMeasure,
  showPolls,
  standing,
  result,
}: {
  measure: Measure;
  showPolls: boolean;
  standing?: Standing;
  result?: GuideVote;
}) {
  const resultLabel = useGuideVoteLabel(result, "reported", "spoken");
  const { t: tx } = useAppTranslation();

  const { t } = useLanguage();
  const translation = useMeasureTranslation(
    originalMeasure.number,
    undefined,
    "title",
  );
  const measure = translation.translation
    ? { ...originalMeasure, ...translation.translation.measure }
    : originalMeasure;
  const router = useRouter();
  const official = splitOfficialTitle(measure.title);
  const count = result && "yes" in result ? result : undefined;
  const side = leadingSide(standing);
  return (
    <View>
      <InkRule seed={`measure-${measure.number}`} flush />
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={[
          tx("Proposition {value1}", { value1: measure.number }),
          standing?.kind === "poll" && showPolls
            ? `${tx("Poll")}. ${standing.poll.observation.choices.map((choice) => `${choice.kind === "yes" ? tx("Yes") : choice.kind === "no" ? tx("No") : choice.kind === "undecided" ? tx("Undecided") : choice.label} ${choice.share}%`).join(", ")}`
            : result && resultLabel,
          measure.displayTitle
            ? plainTrillionText(measure.displayTitle)
            : measure.title,
        ]
          .filter(Boolean)
          .join(". ")}
        accessibilityHint={tx("Opens the proposition detail")}
        activeOpacity={0.8}
        onPress={() => router.push(propositionDetailRoute(measure.number))}
        style={s.row}
      >
        <QuestionPrint
          number={measure.number}
          subject={questionSubject(originalMeasure.title)}
        />
        <View style={s.rowCopy}>
          {measure.displayTitle ? (
            <Text style={s.question}>
              {trillionEmphasis(measure.displayTitle).map((part, index) => (
                <Text key={index} style={part.bold ? s.bold : undefined}>
                  {part.text}
                </Text>
              ))}
            </Text>
          ) : (
            <Text style={s.question}>{official.subject}</Text>
          )}
          {translation.state === "pending" && (
            <Text style={s.note}>{t("article.translationPending")}</Text>
          )}
          {translation.state === "unavailable" && (
            <Text style={s.note}>{t("article.translationUnavailable")}</Text>
          )}
          {count && side ? (
            <View style={s.count}>
              <CountStroke yes={count.yes.share} seed={measure.number} />
              <Text
                style={[s.verdict, side === "yes" && s.verdictYes]}
                maxFontSizeMultiplier={1.4}
              >
                {side === "tied"
                  ? tx("Tied")
                  : side === "yes"
                    ? `${tx("Yes ahead")} · ${sharePercent(count.yes.share)}`
                    : `${tx("No ahead")} · ${sharePercent(count.no.share)}`}
              </Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
      {showPolls && standing?.kind === "poll" && (
        <GuidePollResult poll={standing.poll} compact />
      )}
    </View>
  );
}

/** Everyone whose photo appears above, with the licence holder named. */
function PhotoCredits({ candidates }: { candidates: Candidate[] }) {
  const { t } = useAppTranslation();
  const lent = candidates.flatMap((candidate) => {
    const photo = candidate.photoUrl ? undefined : candidatePhoto(candidate);
    return photo ? [`${candidate.name}: ${photo.credit}`] : [];
  });
  return (
    <Text style={s.credits}>
      {t("Photos: California voter guide. {others}", {
        others: lent.join(" · "),
      })}
    </Text>
  );
}

function GuideLinkRow({
  icon,
  title,
  note,
  onPress,
}: {
  icon: SymbolIconName;
  title: string;
  note: string;
  onPress: () => void;
}) {
  return (
    <View>
      <InkRule seed={title} flush />
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${note}`}
        activeOpacity={0.8}
        onPress={onPress}
        style={s.linkRow}
      >
        <IconBadge name={icon} />
        <View style={s.rowCopy}>
          <Text style={s.name}>{title}</Text>
          <Text style={s.note}>{note}</Text>
        </View>
        <Icon name="arrowRight" size={18} color={P.spark} />
      </TouchableOpacity>
    </View>
  );
}

export function CaliforniaGuidePreview({
  onOpenBallot,
}: {
  /** Present only while the address ballot lookup is live. */
  onOpenBallot?: () => void;
}) {
  const { t: tx, formatDate } = useAppTranslation();

  const { language, t } = useLanguage();
  const router = useRouter();

  const [tab, setTab] = useState<GuideTab>("measures");
  const [regionalScopeOpen, setRegionalScopeOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const { showPolls, setShowPolls } = usePollVisibility();
  const focused = useIsFocused();
  const query = useQuery(
    trpc.civic.getCaliforniaGuide.queryOptions(undefined, { enabled: focused }),
  );
  const guide = query.isError ? undefined : query.data;
  const regionalQuery = useQuery(
    trpc.civic.getCaliforniaRegionalMeasures.queryOptions(undefined, {
      enabled: focused,
    }),
  );
  const regional = regionalQuery.isError ? undefined : regionalQuery.data;
  const resultsQuery = useQuery(
    trpc.civic.getCaliforniaGuideStandings.queryOptions(undefined, {
      enabled: focused && !!guide,
      staleTime: 60_000,
      refetchInterval: focused ? 60_000 : false,
    }),
  );
  const results =
    !resultsQuery.isError &&
    resultsQuery.data?.electionDate === guide?.electionDate
      ? resultsQuery.data
      : undefined;
  const electionReported = resultsReported(results);
  const pollsShown = showPolls && !electionReported;
  const resultsStatus = resultsQuery.isPending
    ? "loading"
    : resultsQuery.isError
      ? "unavailable"
      : "reported";
  const [visibleNumbers, setVisibleNumbers] = useState<string[]>([]);
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<Measure>[] }) => {
      const numbers = viewableItems.map(({ item }) => item.number);
      setVisibleNumbers((previous) =>
        previous.length === numbers.length &&
        previous.every((number, index) => number === numbers[index])
          ? previous
          : numbers,
      );
    },
    [],
  );
  const tabBarScroll = useTabBarScroll();
  const insets = useSafeAreaInsets();
  const [placeOpen, setPlaceOpen] = useState(false);
  const { address, setAddress, clearAddress } = useUserAddress();
  const list = useRef<FlatList<Measure>>(null);
  useScrollToTop(list);
  const preloading = useIdleBallotPreloading({
    numbers: visibleNumbers,
    enabled: tab === "measures",
  });
  const hasBoldedTitles = !!guide?.measures.some((m) => m.displayTitle);
  const stamp =
    guide &&
    guideListStamp(
      tab === "measures"
        ? guide.measures.map((measure) => results?.measures[measure.number])
        : [
            ...(results?.governor.kind === "poll" ? [results.governor] : []),
            ...guide.candidates.map(
              (candidate) =>
                results?.candidates[
                  `${candidate.officeSlug}:${candidate.name}`
                ],
            ),
          ],
      resultsStatus,
      pollsShown,
    );
  const offices = guide ? officeGroups(guide.candidates) : [];
  const electionDate = guide?.electionDate ?? regional?.electionDate;
  const daysAway = electionDate ? daysUntil(electionDate) : 0;
  const electionDay = electionDate
    ? formatDate(electionDate, {
        weekday: "long",
        month: "long",
        day: "numeric",
      })
    : "";
  const questions = (guide?.measures ?? []).map((measure) => {
    const standing = results?.measures[measure.number];
    return {
      number: measure.number,
      title: measure.displayTitle
        ? plainTrillionText(measure.displayTitle)
        : splitOfficialTitle(measure.title).subject,
      side: leadingSide(standing),
      yes: officialMeasure(standing)?.yes.share,
    };
  });
  const score = ballotScore(questions.map((question) => question.side));
  const peopleCounted = offices.some((group) =>
    group.candidates.some(
      (candidate) =>
        officialCandidate(
          results?.candidates[`${candidate.officeSlug}:${candidate.name}`],
        )?.totalVotes,
    ),
  );
  const contender = (candidate: Candidate) => {
    const result = officialCandidate(
      results?.candidates[`${candidate.officeSlug}:${candidate.name}`],
    );
    const count =
      result && !("yes" in result) && result.totalVotes > 0
        ? result
        : undefined;
    const party = candidate.party
      ? partyName(translateAppLabel(language, candidate.party))
      : undefined;
    const leading = count?.standing === "leading";
    return {
      name: candidate.name,
      party,
      photoUrl: candidatePhoto(candidate)?.url,
      share: count?.share,
      leading,
      label: [
        candidate.name,
        party,
        count && `${sharePercent(count.share)}`,
        leading && tx("Leading"),
      ]
        .filter(Boolean)
        .join(", "),
      onOpen: () =>
        router.push(guideCandidateRoute(candidate.name, candidate.officeSlug)),
    };
  };
  const openHowToVote = () => {
    posthog.capture("how_to_vote_opened", {
      entry_point: "elections_tab",
      days_until_election: electionDate ? daysAway : null,
    });
    router.push("/how-to-vote-guide");
  };

  /** What matters most today: the count, the countdown, or the wait. */
  const opening = !electionDate ? (
    <Text style={s.lead}>
      {query.isPending
        ? tx("Checking the statewide preview…")
        : query.isError
          ? tx("The preview couldn’t load.")
          : tx("The preview isn’t available in Billion.")}
    </Text>
  ) : tab === "offices" && peopleCounted ? (
    <View style={s.opening}>
      <Text style={s.headline} accessibilityRole="header">
        {tx("Who’s ahead")}
      </Text>
      {stamp && <GuideListStampLine stamp={stamp} />}
    </View>
  ) : score.counted > 0 ? (
    <View style={s.opening}>
      <View accessible accessibilityRole="header">
        <Text style={[s.headline, s.headlineYes]}>
          {tx("Yes ahead on {count}", { count: score.yes })}
        </Text>
        <Text style={s.headline}>
          {tx("No ahead on {count}", { count: score.no })}
        </Text>
      </View>
      {stamp && <GuideListStampLine stamp={stamp} />}
      <VoteTide
        questions={questions}
        onOpen={(number) => router.push(propositionDetailRoute(number))}
      />
    </View>
  ) : daysAway > 0 ? (
    <View style={s.opening}>
      <Text style={s.countdown}>{daysAway}</Text>
      <Text style={s.headline} accessibilityRole="header">
        {tx("days to Election Day")}
      </Text>
      <Text style={s.lead}>{electionDay}</Text>
      <PrimaryButton label={tx("How to vote")} onPress={openHowToVote} />
    </View>
  ) : (
    <View style={s.opening}>
      <Text style={s.headline} accessibilityRole="header">
        {daysAway === 0
          ? tx("Today is Election Day")
          : tx("Election Day was {date}", { date: electionDay })}
      </Text>
      {stamp && <GuideListStampLine stamp={stamp} />}
      {daysAway === 0 ? (
        <PrimaryButton label={tx("How to vote")} onPress={openHowToVote} />
      ) : null}
    </View>
  );

  return (
    <View
      style={{ flex: 1, backgroundColor: P.canvas }}
      onTouchStart={preloading.onTouchStart}
      onTouchEnd={preloading.onTouchEnd}
      onTouchCancel={preloading.onTouchCancel}
    >
      <Masthead
        title={tx("elections.tabTitle")}
        subtitle={jurisdictionText("ca", language).name}
        onSubtitlePress={() => setPlaceOpen(true)}
        subtitleLabel={tx("jurisdictionPicker.scopeA11y", {
          body: jurisdictionText("ca", language).name,
        })}
        subtitleTestID="elections-place"
        actions={
          <>
            <LanguageButton compact />
            <ProfileMarkButton menuTop={insets.top + 52} />
          </>
        }
      />
      <JurisdictionPicker
        visible={placeOpen}
        selected="ca"
        address={address}
        onClose={() => setPlaceOpen(false)}
        onSelect={() => setPlaceOpen(false)}
        onSaveAddress={(next) => void setAddress(next)}
        onClearAddress={() => void clearAddress()}
        elections={{ onOpenBallot }}
      />
      <FlatList
        ref={list}
        key={tab}
        data={tab === "measures" ? guide?.measures : []}
        keyExtractor={(measure) => measure.number}
        renderItem={({ item }) => (
          <MeasureRow
            measure={item}
            showPolls={pollsShown}
            standing={results?.measures[item.number]}
            result={officialMeasure(results?.measures[item.number])}
          />
        )}
        viewabilityConfig={MEASURE_VIEWABILITY}
        onViewableItemsChanged={onViewableItemsChanged}
        onScroll={(event) => {
          tabBarScroll(event);
          preloading.onScroll?.();
        }}
        scrollEventThrottle={16}
        onScrollBeginDrag={preloading.onScrollBegin}
        onScrollEndDrag={preloading.onScrollEndDrag}
        onMomentumScrollBegin={preloading.onScrollBegin}
        onMomentumScrollEnd={preloading.onMomentumScrollEnd}
        contentContainerStyle={[
          s.screen,
          { paddingBottom: TAB_BAR_CLEARANCE + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={s.header}>
            {(guide ?? regional) && (
              <View style={s.tabs}>
                <Pills layout="wrap">
                  {(
                    [
                      ["measures", tx("Questions")],
                      ["offices", tx("People")],
                    ] as const
                  ).map(([id, label]) => (
                    <Pill
                      key={id}
                      label={label}
                      active={tab === id}
                      onPress={() => {
                        if (id === tab) return;
                        setVisibleNumbers([]);
                        setTab(id);
                      }}
                    />
                  ))}
                </Pills>
              </View>
            )}
            {opening}
            {query.isPending && <ActivityIndicator color={P.inkOnNight} />}
            {query.isError && (
              <View style={s.opening}>
                <Text style={s.lead}>
                  {tx("The official guide could not load.")}
                </Text>
                <PrimaryButton
                  label={tx("Try again")}
                  onPress={() => void query.refetch()}
                />
              </View>
            )}
            {!query.isPending && !query.isError && !guide && (
              <Text style={s.lead}>
                {tx(
                  "Guide data is unavailable to Billion. Check the official guide or your election office.",
                )}
              </Text>
            )}
            {!query.isPending && (query.isError || !guide) && (
              <View style={s.opening}>
                <SourceLink
                  label={tx("California official voter guide")}
                  prominence="primary"
                  url="https://voterguide.sos.ca.gov/"
                />
                <SourceLink
                  label={tx("Find your county elections office")}
                  url={COUNTY_OFFICES_URL}
                />
              </View>
            )}

            {guide && !electionReported && (
              <View style={s.pollToggle}>
                <Text style={s.toggleText}>{tx("Polls")}</Text>
                <Switch
                  accessibilityLabel={tx("Show polls")}
                  value={showPolls}
                  onValueChange={setShowPolls}
                  hitSlop={8}
                />
              </View>
            )}
            {guide && tab === "offices" && (
              <View style={s.list}>
                {pollsShown && results?.governor.kind === "poll" && (
                  <GuidePollResult
                    title={tx("Governor poll")}
                    poll={results.governor.poll}
                  />
                )}
                {offices.map((group) => (
                  <View key={group.slug}>
                    <InkRule seed={group.slug} flush />
                    <FaceOff
                      office={translateAppLabel(
                        language,
                        group.name ?? tx("Statewide office"),
                      )}
                      people={group.candidates
                        .map(contender)
                        .sort((a, b) => (b.share ?? 0) - (a.share ?? 0))}
                    />
                  </View>
                ))}
                <PhotoCredits candidates={guide.candidates} />
                <GuideLinkRow
                  icon="users"
                  title={tx("All races and candidates")}
                  note={tx("District, judicial and local contests")}
                  onPress={() => router.push("/candidate-research")}
                />
              </View>
            )}
          </View>
        }
        ListFooterComponent={
          <View style={s.footer}>
            {tab === "measures" && regionalQuery.isError && (
              <View style={s.opening}>
                <Text style={s.note}>
                  {tx("Regional measure information could not load.")}
                </Text>
                <SourceLink
                  label={tx("Bay Area regional measure")}
                  url="https://mtc.ca.gov/about-mtc/authorities/public-transit-revenue-measure-district"
                />
              </View>
            )}
            {tab === "measures" && regional && (
              <View>
                <InkRule seed="regional" flush />
                <View style={s.regionalHead}>
                  <Text accessibilityRole="header" style={s.office}>
                    {tx("Bay Area only")}
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={tx("About this regional measure")}
                    accessibilityState={{ expanded: regionalScopeOpen }}
                    hitSlop={8}
                    onPress={() => {
                      if (!reduceMotion)
                        LayoutAnimation.configureNext(
                          LayoutAnimation.Presets.easeInEaseOut,
                        );
                      setRegionalScopeOpen((open) => !open);
                    }}
                    style={s.infoButton}
                  >
                    <Icon
                      name="info"
                      size={20}
                      color={regionalScopeOpen ? P.inkOnNight : P.quiet}
                    />
                  </TouchableOpacity>
                </View>
                {regionalScopeOpen && (
                  <Text style={s.note}>
                    {tx(
                      "Alameda, Contra Costa, San Francisco, San Mateo and Santa Clara counties. Check your county ballot.",
                    )}
                  </Text>
                )}
                {regional.measures.map((measure) => (
                  <TouchableOpacity
                    key={measure.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${tx("Measure")} ${measure.designation}. ${measure.title}. ${tx("Bay Area regional measure")}`}
                    onPress={() =>
                      router.push(
                        regionalMeasureRoute(measure, regional.electionDate),
                      )
                    }
                    style={s.row}
                    activeOpacity={0.8}
                  >
                    <QuestionPrint
                      number={measure.designation}
                      subject={questionSubject(measure.title)}
                    />
                    <View style={s.rowCopy}>
                      <Text style={s.question}>{measure.title}</Text>
                      <Text style={s.note}>
                        {tx("Measure")} {measure.designation}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
                {language !== "en" && (
                  <Text style={s.note}>
                    {tx("Official measure text is shown as published.")}
                  </Text>
                )}
              </View>
            )}
            {electionDate && daysAway !== 0 && !(daysAway > 0) ? (
              <GuideLinkRow
                icon="vote"
                title={tx("How voting works")}
                note={tx("Mail, drop box, early, or Election Day")}
                onPress={openHowToVote}
              />
            ) : null}
            {guide && onOpenBallot ? (
              <View style={s.opening}>
                <PrimaryButton
                  label={tx("Find my full ballot")}
                  onPress={onOpenBallot}
                />
                <Text style={s.note}>
                  {tx("Local races and measures depend on your address.")}
                </Text>
              </View>
            ) : null}
            {guide &&
              tab === "measures" &&
              (hasBoldedTitles || language !== "en") && (
                <Text style={s.note}>
                  {language === "en"
                    ? tx("Official titles · bold added by Billion")
                    : t("reader.translatedTitles")}
                </Text>
              )}
          </View>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { paddingHorizontal: DigestSpace.screenPadX, paddingTop: 8 },
  header: { gap: 20, paddingBottom: 6 },
  opening: { gap: 14 },
  headlineYes: { color: P.spark },
  tabs: { marginHorizontal: -DigestSpace.screenPadX },
  headline: {
    ...sf.heavy,
    fontSize: 32,
    lineHeight: 37,
    letterSpacing: -1,
    color: P.inkOnNight,
  },
  countdown: {
    ...sf.heavy,
    fontSize: 96,
    lineHeight: 100,
    letterSpacing: -4,
    color: P.spark,
    fontVariant: ["tabular-nums"],
  },
  lead: { ...sf.regular, fontSize: 18, lineHeight: 26, color: "#E5E5E5" },
  note: { ...sf.regular, fontSize: 15, lineHeight: 21, color: P.quiet },
  list: { gap: 14 },
  row: { flexDirection: "row", gap: 18, paddingVertical: 20 },
  rowCopy: { flex: 1, minWidth: 0, gap: 6 },
  question: {
    ...sf.regular,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.3,
    color: P.inkOnNight,
  },
  bold: { ...sf.heavy },
  count: { gap: 4, marginTop: 4 },
  verdict: { ...sf.bold, fontSize: 16, color: P.inkOnNight },
  verdictYes: { color: P.spark },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 76,
    paddingVertical: 16,
  },
  office: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: P.inkOnNight,
    marginTop: 18,
    marginBottom: 4,
  },
  name: {
    ...sf.bold,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: P.inkOnNight,
  },
  credits: { ...sf.regular, fontSize: 13, lineHeight: 18, color: P.quiet },
  pollToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    minHeight: 44,
  },
  toggleText: { ...sf.semibold, fontSize: 15, color: P.inkOnNight },
  regionalHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  infoButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  footer: { gap: 20, paddingTop: 4 },
});
