import type { ImageStyle } from "expo-image";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useScrollToTop } from "expo-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import type { AppLanguage } from "~/i18n/language";
import type { RouterOutputs } from "~/utils/api";
import type { StateJurisdiction } from "~/utils/jurisdiction";
import type { ChangeItem } from "~/utils/what-changed";
import { HomeDebates } from "~/components/debate/HomeDebates";
import {
  BillProgressRail,
  progressWords,
} from "~/components/digest/BillProgressRail";
import { ART_CAPITOL } from "~/components/digest/staticAssets";
import { DigestGreetingBar } from "~/components/DigestGreetingBar";
import { LocalDecisionsHomeSection } from "~/components/local-government/LocalDecisionsHomeSection";
import { Glass } from "~/components/ui/Glass";
import { StoryLink } from "~/components/ui/StoryLink";
import { CasePlate } from "~/components/viz/CaseFaceOff";
import { CaughtUp } from "~/components/viz/CaughtUp";
import { InkRule } from "~/components/viz/Ink";
import { RingExplorer } from "~/components/viz/RingExplorer";
import { PaperPrint, RoadToLaw } from "~/components/viz/RowParts";
import { StageOverview } from "~/components/viz/StageOverview";
import { StageRing } from "~/components/viz/StageRing";
import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useCardTranslationPolling } from "~/hooks/useCardTranslationPolling";
import { useContentJurisdiction } from "~/hooks/useContentJurisdiction";
import { useIdleBallotPreloading } from "~/hooks/useIdleBallotPreloading";
import { useLastVisit } from "~/hooks/useLastVisit";
import { useOnboarding } from "~/hooks/useOnboarding";
import { useReadContent } from "~/hooks/useReadContent";
import { useSavedContent } from "~/hooks/useSavedContent";
import { expandTabBar, useTabBarScroll } from "~/hooks/useTabBarMinimize";
import { useUserAddress } from "~/hooks/useUserAddress";
import { DigestPalette as P, sf, TAB_BAR_CLEARANCE } from "~/styles";
import { queryClient, trpc } from "~/utils/api";
import { translateCardMetadata } from "~/utils/card-metadata";
import { PUBLIC_CONTENT_STALE_TIME } from "~/utils/card-translation";
import { cardWords, sharedWords } from "~/utils/card-words";
import { contentImageSource } from "~/utils/editorial-visuals";
import {
  isStateJurisdiction,
  jurisdictionFromAddress,
  JURISDICTIONS,
  jurisdictionText,
} from "~/utils/jurisdiction";
import { lawJourney } from "~/utils/law-journey";
import { visibleArticles } from "~/utils/read-content";
import { subjectFor } from "~/utils/subject-art";
import { topicName } from "~/utils/topic-name";
import { BRIEF_MAX, changeConnection } from "~/utils/what-changed";
import { CardTranslationNotice } from "./CardTranslationNotice";

const MUTED = P.quiet;
const RULE = "rgba(255,255,255,0.16)";
const GRID_INSET = 20;
/** Four rings span the screen so their outer edges line up with the titles. */
const RING_EDGE = 14;
const RINGS_ACROSS = 4;
/** The share of the next ring left showing, to say the row moves. */
const PEEK = 0.35;
const RINGS_MOST = 10;
/** Space between one ring and the next, split either side of it. */
const RING_AIR = 12;
const GRID_GAP = 12;
const STACK_FONT_SCALE = 1.35;
const ALSO_PAGE_SIZE = 12;

type FeaturedBill = RouterOutputs["content"]["getFeaturedBills"][number];
type FeedItem = RouterOutputs["content"]["getByType"]["items"][number];
type DigestCard = FeaturedBill | FeedItem;

function jurisdictionLabel(item: DigestCard, language: AppLanguage): string {
  if (item.jurisdiction && item.jurisdiction in JURISDICTIONS) {
    return jurisdictionText(item.jurisdiction, language).name;
  }
  return jurisdictionText("federal", language).name;
}

function cardKicker(item: DigestCard, language: AppLanguage): string {
  const place = jurisdictionLabel(item, language);
  if (item.billNumber) return `${place} · ${item.billNumber}`;
  return place;
}

/** An editor's takeaway, else the generated headline, else the description. */
function leadWords(item: DigestCard) {
  const takeaway =
    "featureTakeaway" in item && typeof item.featureTakeaway === "string"
      ? item.featureTakeaway.trim()
      : "";
  return cardWords({
    title: item.title,
    headline: takeaway || item.headline,
    description: item.description,
    enacted:
      "billStatus" in item &&
      lawJourney(item.billStatus, item.jurisdiction).outcome === "enacted",
  });
}

/** "CA SB 492 (2025-2026)" reads as "SB 492" where space is tight. */
function shortBillNumber(billNumber: string): string {
  return billNumber
    .replace(/\s*\([^)]*\)\s*$/u, "")
    .replace(/^[A-Z]{2} (?=[A-Z])/u, "");
}

function asChangeItem(item: DigestCard): ChangeItem {
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    billNumber: item.billNumber,
    billStatus: "billStatus" in item ? item.billStatus : undefined,
    activityAt: "activityAt" in item ? item.activityAt : undefined,
    jurisdiction: item.jurisdiction,
    featureTakeaway:
      "featureTakeaway" in item && typeof item.featureTakeaway === "string"
        ? item.featureTakeaway
        : undefined,
  };
}

export function DigestHome() {
  const { t: tx, language } = useAppTranslation();
  const tabBarScroll = useTabBarScroll();

  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { address } = useUserAddress();
  const { jurisdiction: browseJurisdiction } = useContentJurisdiction();
  const onboarding = useOnboarding();
  const { savedIds } = useSavedContent();
  const { readHistory, isLoading: readHistoryLoading } = useReadContent();
  const lastVisitAt = useLastVisit();
  const savedIdSet = useMemo(() => new Set(savedIds), [savedIds]);

  // Local rail follows saved address → Browse state preference → CA fallback.
  // Also Today stays federal. Read articles remain for 24 hours.
  const localJurisdiction = useMemo((): StateJurisdiction => {
    const fromAddress = jurisdictionFromAddress(address ?? null);
    if (fromAddress) return fromAddress;
    if (isStateJurisdiction(browseJurisdiction)) return browseJurisdiction;
    return "ca";
  }, [address, browseJurisdiction]);
  const localPlace = jurisdictionText(localJurisdiction, language).name;

  // Prefer featured state bills. Massachusetts uses the mixed recent feed so
  // its court dockets remain visible alongside legislative measures.
  // Home has no digest.getToday — this is the featured/local set, not a
  // fabricated daily ranking.
  const featuredLocal = useQuery({
    ...trpc.content.getFeaturedBills.queryOptions({
      jurisdiction: localJurisdiction,
      language,
    }),
    enabled: localJurisdiction !== "ma",
    staleTime: PUBLIC_CONTENT_STALE_TIME,
  });
  const featuredEmpty =
    !featuredLocal.isLoading && (featuredLocal.data?.length ?? 0) === 0;
  const localFeed = useQuery({
    ...trpc.content.getByType.queryOptions({
      type: localJurisdiction === "ma" ? "all" : "bill",
      limit: BRIEF_MAX,
      jurisdiction: localJurisdiction,
      language,
    }),
    enabled: featuredEmpty || !!featuredLocal.error,
    staleTime: PUBLIC_CONTENT_STALE_TIME,
  });

  const featuredFederal = useQuery(
    trpc.content.getFeaturedBills.queryOptions(
      { jurisdiction: "federal", language },
      { staleTime: PUBLIC_CONTENT_STALE_TIME },
    ),
  );
  const {
    data: federalFeed,
    refetch: refetchFederalFeed,
    error: federalFeedError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading: federalFeedLoading,
  } = useInfiniteQuery(
    trpc.content.getByType.infiniteQueryOptions(
      {
        type: "bill",
        limit: ALSO_PAGE_SIZE,
        jurisdiction: "federal",
        language,
      },
      {
        initialCursor: 0,
        staleTime: PUBLIC_CONTENT_STALE_TIME,
        getNextPageParam: (lastPage) => lastPage.nextCursor,
      },
    ),
  );

  const localTranslations = useCardTranslationPolling({
    data: featuredLocal.data,
    language,
    refetch: featuredLocal.refetch,
    enabled: localJurisdiction !== "ma",
  });
  const localFeedTranslations = useCardTranslationPolling({
    data: localFeed.data,
    language,
    refetch: localFeed.refetch,
    enabled: featuredEmpty || !!featuredLocal.error,
  });
  const federalTranslations = useCardTranslationPolling({
    data: featuredFederal.data,
    language,
    refetch: featuredFederal.refetch,
  });
  const federalFeedTranslations = useCardTranslationPolling({
    data: federalFeed,
    language,
    refetch: refetchFederalFeed,
  });

  const localCards = useMemo((): DigestCard[] => {
    const featured = featuredLocal.data;
    const all =
      featured && featured.length > 0
        ? featured
        : (localFeed.data?.items ?? []);
    return all.slice(0, BRIEF_MAX);
  }, [featuredLocal.data, localFeed.data]);

  const alsoCards = useMemo((): DigestCard[] => {
    const featured = featuredFederal.data ?? [];
    const articles = federalFeed?.pages.flatMap((page) => page.items) ?? [];
    return visibleArticles<DigestCard>([...featured, ...articles], readHistory);
  }, [featuredFederal.data, federalFeed?.pages, readHistory]);

  const changeContext = useMemo(
    () => ({
      savedIds: savedIdSet,
      vectors: onboarding.vectors,
      place: localPlace,
      lastVisitAt,
    }),
    [lastVisitAt, localPlace, onboarding.vectors, savedIdSet],
  );

  const localLoading =
    featuredLocal.isLoading || (featuredEmpty && localFeed.isLoading);
  const localError =
    !localLoading &&
    localCards.length === 0 &&
    !!localFeed.error &&
    (featuredEmpty || !!featuredLocal.error);
  const coverLoading =
    readHistoryLoading || featuredFederal.isLoading || federalFeedLoading;
  const preloading = useIdleBallotPreloading({
    enabled: !localLoading && !coverLoading,
  });
  const coverError =
    !coverLoading &&
    alsoCards.length === 0 &&
    !!federalFeedError &&
    !!featuredFederal.error;

  const loadMoreArticles = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  // If a fetched page is entirely past the 24-hour read window, keep paging
  // until there is something to render or the federal feed is exhausted.
  useEffect(() => {
    if (!coverLoading && alsoCards.length === 0) loadMoreArticles();
  }, [alsoCards.length, coverLoading, loadMoreArticles]);

  const {
    width: windowWidth,
    height: windowHeight,
    fontScale,
  } = useWindowDimensions();
  // Two columns stop being readable once text is much larger than standard.
  const stacked = fontScale > STACK_FONT_SCALE;
  const columns = stacked ? 1 : 2;
  // Large text takes two across so the status words stay readable.
  const ringsAcross = fontScale > STACK_FONT_SCALE ? 2 : RINGS_ACROSS;
  // When there are more rings than fit, part of the next one stays in sight.
  const ringSlot = (count: number) =>
    Math.floor(
      count > ringsAcross
        ? (windowWidth - RING_EDGE) / (ringsAcross + PEEK)
        : (windowWidth - RING_EDGE * 2) / ringsAcross,
    );
  // The lead story must clear the tab bar on the first screen.
  const leadArtHeight = Math.max(150, Math.min(windowHeight - 650, 300));
  const tileWidth = Math.floor(
    (windowWidth - GRID_INSET * 2 - GRID_GAP * (columns - 1)) / columns,
  );

  const page = useRef<ScrollView>(null);
  // Tapping the Home tab again returns to the top.
  useScrollToTop(page);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        featuredLocal.refetch(),
        featuredFederal.refetch(),
        refetchFederalFeed(),
        queryClient.refetchQueries({
          queryKey: trpc.debate.highlights.queryKey(),
        }),
        queryClient.refetchQueries({
          queryKey: trpc.debate.yourTurn.queryKey(),
        }),
        ...(featuredEmpty ? [localFeed.refetch()] : []),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  /** The ring pulled up for a closer look, by record id. */
  const [ringBill, setRingBill] = useState<string | null>(null);

  const openArticle = (id: string) => {
    router.push(`/article-detail?id=${id}`);
  };

  const bills = useMemo(() => {
    const seen = new Set<string>();
    return [...localCards, ...alsoCards].flatMap((card) => {
      const status = "billStatus" in card ? card.billStatus : undefined;
      if (!status || seen.has(card.id)) return [];
      seen.add(card.id);
      return [{ card, status, jurisdiction: card.jurisdiction }];
    });
  }, [alsoCards, localCards]);

  const twins = sharedWords(
    alsoCards.map((card) => ({
      id: card.id,
      headline: leadWords(card).headline,
    })),
  );
  const [hero, ...more] = localCards;
  const heroWords = hero ? leadWords(hero) : undefined;
  const explored = bills.find((bill) => bill.card.id === ringBill);
  const ringWidth = ringSlot(Math.min(bills.length, RINGS_MOST));

  /** A record's own picture, or a photograph of the place it comes from. */
  const artSource = (card: DigestCard) =>
    contentImageSource(card.imageUri ?? card.thumbnailUrl);
  const subjectOf = (card: DigestCard) =>
    subjectFor({
      visual: "visual" in card ? card.visual : null,
      title: card.title,
      description: card.description,
      type: card.type,
    });
  /** A picture, else a drawing of the subject, else the case's two parties. */
  const renderArt = (card: DigestCard, style: ImageStyle, mark = 52) => {
    const own = artSource(card);
    if (own)
      return (
        <Image
          source={own}
          style={style}
          contentFit="cover"
          transition={180}
          accessibilityLabel=""
        />
      );
    const subject = subjectOf(card);
    if (subject)
      return (
        <SubjectArt subject={subject} seed={card.id} style={style as object} />
      );
    if (card.type === "court_case")
      return (
        <CasePlate title={card.title} size={mark} style={style as object} />
      );
    return (
      <View style={[style as object, s.artFallback]}>
        <Image
          source={ART_CAPITOL}
          style={s.artDrawing}
          contentFit="contain"
          accessibilityLabel=""
        />
      </View>
    );
  };

  const statusOf = (card: DigestCard) =>
    "billStatus" in card && card.billStatus
      ? progressWords(card.billStatus, card.jurisdiction, tx)
      : undefined;
  const nameOf = (card: DigestCard) =>
    card.billNumber
      ? shortBillNumber(card.billNumber)
      : jurisdictionLabel(card, language);
  const previewKicker = (card: DigestCard) =>
    [nameOf(card), statusOf(card)].filter(Boolean).join(" · ");

  return (
    <View
      style={s.screen}
      onTouchStart={preloading.onTouchStart}
      onTouchEnd={preloading.onTouchEnd}
      onTouchCancel={preloading.onTouchCancel}
    >
      <DigestGreetingBar stageReady={!localLoading} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        ref={page}
        onScroll={tabBarScroll}
        onScrollBeginDrag={preloading.onScrollBegin}
        onScrollEndDrag={preloading.onScrollEndDrag}
        onMomentumScrollBegin={preloading.onScrollBegin}
        onMomentumScrollEnd={preloading.onMomentumScrollEnd}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingBottom: TAB_BAR_CLEARANCE + insets.bottom,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={P.spark}
          />
        }
      >
        <View style={s.notice}>
          <CardTranslationNotice
            isError={
              !!featuredLocal.error ||
              !!localFeed.error ||
              !!featuredFederal.error ||
              !!federalFeedError ||
              localTranslations.isError ||
              localFeedTranslations.isError ||
              federalTranslations.isError ||
              federalFeedTranslations.isError
            }
            items={[...localCards, ...alsoCards]}
            onRetry={() => {
              localTranslations.retry();
              localFeedTranslations.retry();
              federalTranslations.retry();
              federalFeedTranslations.retry();
            }}
          />
        </View>

        {bills.length > 0 ? (
          <View style={s.ringsCard}>
            <View style={s.ringsHead}>
              <Text
                maxFontSizeMultiplier={1.4}
                style={s.ringsTitle}
                accessibilityRole="header"
              >
                {tx("homeVisual.rings")}
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={ringWidth}
              contentContainerStyle={s.rings}
            >
              {bills
                .slice(0, RINGS_MOST)
                .map(({ card, status, jurisdiction }) => (
                  <Pressable
                    key={card.id}
                    style={({ pressed }) => [
                      s.ring,
                      { width: ringWidth },
                      pressed && s.pressed,
                    ]}
                    onPress={() => setRingBill(card.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`${topicName(card.title)}. ${translateCardMetadata(status, language, jurisdiction)}`}
                    accessibilityHint={tx("ring.open")}
                  >
                    <StageRing
                      stops={lawJourney(status, jurisdiction).stops}
                      size={Math.min(ringWidth - RING_AIR, 92)}
                    >
                      {renderArt(card, s.ringArt, 32)}
                    </StageRing>
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={s.ringName}
                      numberOfLines={3}
                    >
                      {topicName(card.title)}
                    </Text>
                  </Pressable>
                ))}
            </ScrollView>
          </View>
        ) : null}

        <Text
          maxFontSizeMultiplier={1.35}
          style={s.sectionTitle}
          accessibilityRole="header"
        >
          {tx("homeVisual.local")}
        </Text>

        {localLoading ? (
          <ActivityIndicator
            color={MUTED}
            style={s.loader}
            accessibilityLabel={tx("Loading local records")}
          />
        ) : localError ? (
          <View style={s.emptyWrap}>
            <Text style={s.emptyTitle}>{tx("Local records didn’t load")}</Text>
            <Text style={s.emptySub}>{tx("Try again in a moment.")}</Text>
          </View>
        ) : !hero ? (
          <View style={s.emptyWrap}>
            <Text style={s.emptyTitle}>
              {localJurisdiction === "ma"
                ? tx("No Massachusetts records yet")
                : tx("No featured local bills yet")}
            </Text>
            <Text style={s.emptySub}>
              {tx("Check Browse for the full {value1} record.", {
                value1: localPlace,
              })}
            </Text>
          </View>
        ) : (
          <>
            <StoryLink
              id={hero.id}
              type={hero.type}
              title={hero.title}
              kicker={previewKicker(hero)}
              art={renderArt(hero, s.previewArt)}
              frame={s.heroFrame}
              style={s.hero}
              accessibilityLabel={[
                cardKicker(hero, language),
                heroWords?.headline,
                heroWords?.official,
              ]
                .filter(Boolean)
                .join(". ")}
            >
              {renderArt(hero, s.heroArt)}
              <View style={{ height: leadArtHeight }} />
              <Glass panel style={s.heroPanel}>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={s.kicker}
                  numberOfLines={1}
                >
                  {nameOf(hero)}
                </Text>
                <Text
                  maxFontSizeMultiplier={1.4}
                  style={s.heroTitle}
                  numberOfLines={3}
                >
                  {heroWords?.headline}
                </Text>
                <BillProgressRail
                  status={"billStatus" in hero ? hero.billStatus : undefined}
                  jurisdiction={hero.jurisdiction}
                />
              </Glass>
            </StoryLink>

            <View style={s.grid}>
              {more.map((card, index) => {
                // An odd cover out takes the full row instead of leaving a hole.
                const wide =
                  columns === 2 && more.length % 2 === 1 && index === 0;
                const width = wide ? windowWidth - GRID_INSET * 2 : tileWidth;
                const words = leadWords(card);
                return (
                  <StoryLink
                    key={card.id}
                    id={card.id}
                    type={card.type}
                    title={card.title}
                    kicker={previewKicker(card)}
                    art={renderArt(card, s.previewArt)}
                    frame={{ width }}
                    style={s.tile}
                    accessibilityLabel={[
                      cardKicker(card, language),
                      words.headline,
                      words.official,
                      statusOf(card),
                    ]
                      .filter(Boolean)
                      .join(". ")}
                  >
                    {/* A second sheet behind, as in a stack of magazines. */}
                    <View style={s.sheet} />
                    <View
                      style={[
                        s.coverCard,
                        { minHeight: wide ? 300 : tileWidth * 1.5 },
                      ]}
                    >
                      {renderArt(card, s.coverImage)}
                      <LinearGradient
                        colors={[
                          "transparent",
                          "rgba(0,0,0,0.55)",
                          "rgba(0,0,0,0.94)",
                        ]}
                        locations={[0.28, 0.6, 1]}
                        style={StyleSheet.absoluteFill}
                        pointerEvents="none"
                      />
                      <View style={s.coverText}>
                        <Text
                          maxFontSizeMultiplier={1.3}
                          style={s.tileKicker}
                          numberOfLines={1}
                        >
                          {nameOf(card)}
                        </Text>
                        <Text
                          maxFontSizeMultiplier={1.4}
                          style={[s.tileTitle, wide && s.tileTitleWide]}
                          numberOfLines={4}
                        >
                          {words.headline}
                        </Text>
                        <BillProgressRail
                          status={
                            "billStatus" in card ? card.billStatus : undefined
                          }
                          jurisdiction={card.jurisdiction}
                        />
                      </View>
                    </View>
                  </StoryLink>
                );
              })}
            </View>
          </>
        )}

        <HomeDebates />

        <StageOverview bills={bills} />

        <LocalDecisionsHomeSection address={address} />

        <Text
          maxFontSizeMultiplier={1.35}
          style={s.sectionTitle}
          accessibilityRole="header"
        >
          {tx("Also today")}
        </Text>

        <View style={s.alsoWrap}>
          {coverLoading ? (
            <ActivityIndicator
              color={MUTED}
              style={s.loader}
              accessibilityLabel={tx("Loading unread articles")}
            />
          ) : coverError ? (
            <View style={s.emptyWrap}>
              <Text style={s.emptyTitle}>{tx("Articles didn’t load")}</Text>
              <Text style={s.emptySub}>{tx("Try again in a moment.")}</Text>
            </View>
          ) : alsoCards.length === 0 ? (
            <View style={s.emptyWrap}>
              <Text style={s.emptyTitle}>{tx("No new articles today")}</Text>
              <Text style={s.emptySub}>
                {tx("Check Browse for the full federal feed.")}
              </Text>
            </View>
          ) : (
            alsoCards.map((item) => {
              // Only what differs from row to row is worth saying.
              const connection = savedIdSet.has(item.id)
                ? changeConnection(asChangeItem(item), changeContext, language)
                : undefined;
              const words = leadWords(item);
              const status = "billStatus" in item ? item.billStatus : undefined;
              // The section is national news, so only another place is named.
              const place =
                item.jurisdiction && item.jurisdiction !== "federal"
                  ? jurisdictionLabel(item, language)
                  : undefined;
              const official = twins.has(item.id) ? words.official : undefined;
              return (
                <Fragment key={item.id}>
                  <InkRule seed={item.id} flush />
                  <StoryLink
                    id={item.id}
                    type={item.type}
                    title={item.title}
                    kicker={previewKicker(item)}
                    art={renderArt(item, s.previewArt)}
                    style={[s.row, stacked && s.rowStacked]}
                    accessibilityLabel={[
                      cardKicker(item, language),
                      words.headline,
                      words.official,
                      statusOf(item),
                      connection,
                    ]
                      .filter(Boolean)
                      .join(". ")}
                  >
                    {artSource(item) || subjectOf(item) ? (
                      <PaperPrint
                        seed={item.id}
                        style={stacked ? s.rowPrintStacked : undefined}
                      >
                        {renderArt(item, s.rowPicture)}
                      </PaperPrint>
                    ) : item.type === "court_case" ? (
                      renderArt(item, s.rowParties)
                    ) : null}
                    <View style={s.rowCopy}>
                      {place ? (
                        <Text maxFontSizeMultiplier={1.5} style={s.tileKicker}>
                          {place}
                        </Text>
                      ) : null}
                      <Text
                        maxFontSizeMultiplier={1.6}
                        style={s.rowTitle}
                        numberOfLines={5}
                      >
                        {words.headline}
                      </Text>
                      {official ? (
                        <Text style={s.rowOfficial} numberOfLines={2}>
                          {[item.billNumber && nameOf(item), official]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                      ) : null}
                      {connection ? (
                        <Text style={s.connection}>{connection}</Text>
                      ) : null}
                      {status ? (
                        <View style={s.rowRoad}>
                          <RoadToLaw
                            status={status}
                            jurisdiction={item.jurisdiction}
                            seed={item.id}
                          />
                        </View>
                      ) : null}
                    </View>
                  </StoryLink>
                </Fragment>
              );
            })
          )}
        </View>
        {coverLoading || coverError ? null : (
          <CaughtUp
            onOlder={hasNextPage ? loadMoreArticles : undefined}
            loading={isFetchingNextPage}
            onTop={() => {
              page.current?.scrollTo({ y: 0 });
              expandTabBar();
            }}
          />
        )}
      </ScrollView>
      {explored ? (
        <RingExplorer
          title={explored.card.title}
          name={nameOf(explored.card)}
          status={explored.status}
          jurisdiction={explored.jurisdiction}
          art={renderArt(explored.card, s.ringArt, 72)}
          onClose={() => setRingBill(null)}
          onRead={() => {
            setRingBill(null);
            openArticle(explored.card.id);
          }}
        />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.canvas, overflow: "hidden" },
  pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] },
  previewArt: { width: "100%", height: "100%" },
  sectionTitle: {
    ...sf.heavy,
    marginTop: 26,
    marginBottom: 12,
    paddingHorizontal: 20,
    fontSize: 26,
    letterSpacing: -0.6,
    color: P.inkOnNight,
  },
  loader: { marginVertical: 28 },
  notice: { paddingHorizontal: 20 },
  ringsCard: { paddingTop: 18 },
  ringsHead: { paddingHorizontal: 20, marginBottom: 14 },
  ringsTitle: {
    ...sf.heavy,
    fontSize: 22,
    letterSpacing: -0.5,
    color: P.inkOnNight,
  },
  rings: { paddingHorizontal: RING_EDGE },
  ring: {
    alignItems: "center",
    gap: 4,
  },
  ringArt: { width: "100%", height: "100%" },
  ringName: {
    ...sf.bold,
    marginTop: 4,
    paddingHorizontal: 1,
    fontSize: 12,
    letterSpacing: -0.2,
    lineHeight: 16,
    textAlign: "center",
    color: P.inkOnNight,
  },
  artFallback: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  artDrawing: { width: "78%", height: "78%" },
  heroFrame: { marginHorizontal: GRID_INSET },
  hero: {
    borderRadius: 32,
    overflow: "hidden",
    justifyContent: "flex-end",
    backgroundColor: P.card,
  },
  heroArt: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  heroPanel: {
    margin: 10,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 24,
    overflow: "hidden",
  },
  kicker: { ...sf.heavy, fontSize: 14, color: P.spark },
  heroTitle: {
    ...sf.heavy,
    marginTop: 4,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.7,
    color: P.inkOnNight,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: GRID_GAP,
    rowGap: 26,
    marginTop: 30,
    paddingHorizontal: GRID_INSET,
  },
  tile: { paddingTop: 8 },
  sheet: {
    position: "absolute",
    top: 0,
    left: 12,
    right: 12,
    height: 40,
    borderRadius: 18,
    backgroundColor: "#3A3A3C",
  },
  coverCard: {
    justifyContent: "flex-end",
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: P.card,
  },
  coverImage: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  coverText: { padding: 14, paddingTop: 80, gap: 5 },
  tileKicker: { ...sf.heavy, fontSize: 13, color: P.spark },
  tileTitle: {
    ...sf.heavy,
    fontSize: 19,
    lineHeight: 22,
    letterSpacing: -0.5,
    color: P.inkOnNight,
  },
  tileTitleWide: { fontSize: 26, lineHeight: 30, letterSpacing: -0.8 },
  alsoWrap: {
    paddingHorizontal: 20,
  },
  row: {
    flexDirection: "row",
    gap: 18,
    paddingVertical: 20,
  },
  rowStacked: { flexDirection: "column" },
  rowPrintStacked: {
    alignSelf: "stretch",
    width: "auto",
    height: 166,
  },
  rowPicture: { flex: 1 },
  rowParties: { alignSelf: "flex-start", width: 90, height: 100 },
  rowCopy: { flexGrow: 1, flexShrink: 1, gap: 4 },
  rowTitle: {
    ...sf.bold,
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.35,
    color: P.inkOnNight,
  },
  rowOfficial: {
    ...sf.regular,
    fontSize: 14,
    lineHeight: 19,
    color: P.quiet,
  },
  rowRoad: { marginTop: 6 },
  connection: { ...sf.semibold, fontSize: 13, color: P.spark },
  emptyWrap: {
    marginHorizontal: 20,
    paddingVertical: 22,
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: RULE,
  },
  emptyTitle: { ...sf.bold, fontSize: 18, color: P.inkOnNight },
  emptySub: { ...sf.regular, fontSize: 15, lineHeight: 21, color: P.quiet },
});
