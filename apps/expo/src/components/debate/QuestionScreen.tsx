import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { Framework, Side } from "@acme/validators";
import { FRAMEWORK_DEBATES } from "@acme/validators";

import type { RouterOutputs } from "~/utils/api";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import { ArrivalBanner } from "~/components/onboarding/ArrivalBanner";
import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useDebateVisit } from "~/hooks/useMyArguments";
import { expandTabBar, useTabBarScroll } from "~/hooks/useTabBarMinimize";
import { trpc } from "~/utils/api";
import { useWriteGate } from "./actions";
import { BillionBody, useBillionText } from "./BillionPost";
import {
  BarCircle,
  BarTabs,
  DEBATE_BAR_CLEARANCE,
  DebateBar,
} from "./DebateBar";
import { FlipMove } from "./FlipMove";
import { Glyph } from "./glyphs";
import { GuideCases } from "./GuideCases";
import { D, DebateSymbol, enterRow, haptic, Unfold } from "./kit";
import { MindsChanged } from "./MindsChanged";
import { firstScreenRows } from "./model/first-screen";
import { standing } from "./model/standing";
import { listQuoteLines } from "./model/text-size";
import { MoreButton, PostBody, RemovedBody } from "./Post";
import {
  CheckedPill,
  MoveRow,
  ProofAskedPill,
  Rail,
  ReplyMove,
  rowStyles,
  StandingNote,
  Thumbs,
} from "./Row";
import { SuspendedNotice } from "./SuspendedNotice";
import { ThreadTop, YesMeaning } from "./ThreadChrome";
import {
  AgeText,
  Chip,
  EmptyState,
  ErrorState,
  FRAMEWORK_NAME,
  LinkLine,
  OfflineBanner,
  Skeleton,
  useArrivals,
  useAuthorName,
  useCrossFade,
} from "./ui";
import {
  measureSubject,
  plainTitle,
  useMeasureRecord,
} from "./useMeasureSubject";

type Tab = "all" | Side;
type DebateView = RouterOutputs["debate"]["get"];
type Card = DebateView["arguments"][number];

/** Arguments per page; the server's default page is the same size. */
export const DEBATE_PAGE = 30;

/**
 * How many arguments a question screen asks for. "Show more" asks again for
 * a longer list, keeping the shown one on screen until it arrives.
 */
export function useDebatePage() {
  const [limit, setLimit] = useState(DEBATE_PAGE);
  return {
    limit,
    showMore: () => setLimit((n) => n + DEBATE_PAGE),
    options: { placeholderData: keepPreviousData },
  };
}

export function QuestionScreen({
  query,
  framework,
  onShowMore,
}: {
  query: UseQueryResult<DebateView, unknown>;
  framework?: Framework;
  /** Asks for the next page of arguments. */
  onShowMore?: () => void;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const gate = useWriteGate();
  const debate = query.data;
  useDebateVisit(debate?.id);
  const arrivals = useArrivals(debate?.arguments.map((a) => a.id));
  const [refreshing, setRefreshing] = useState(false);
  const [unfolded, setUnfolded] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const record = useMeasureRecord(
    debate?.measure ? String(debate.measure.number) : undefined,
  );
  const barScroll = useTabBarScroll();
  const fw = framework ?? debate?.framework ?? null;
  const entering = useCrossFade(!!debate);
  // The bar's shrink switch is shared with home, so each page leaves it whole.
  useEffect(() => {
    expandTabBar();
    return expandTabBar;
  }, []);

  const rows = debate
    ? tab === "all"
      ? firstScreenRows(debate.arguments)
      : debate.arguments
          .filter((card) => card.side === tab)
          .map((card) => ({ kind: "card" as const, card }))
    : [];
  // Billion's posts open every bill debate; until someone else posts, the
  // empty-debate note sits under them.
  const onlyBillion =
    rows.length > 0 &&
    rows.every(
      (row) => row.kind === "card" && row.card.author.kind === "billion",
    );
  const compose = () => {
    if (!debate) return;
    gate("argument", () =>
      router.push({
        pathname: "/debate/compose",
        params: { mode: "argument", debateId: debate.id },
      }),
    );
  };

  // The guide's two cases open a ballot question, as Billion's posts open a
  // bill's, unless they are already posts.
  const guideHere =
    !!record &&
    !!debate &&
    !debate.arguments.some((a) => a.author.kind === "official");
  const detail = debate?.totals.posts
    ? t("debate.posts", { count: debate.totals.posts })
    : null;

  const emptyTitle =
    tab === "all" ? t("debate.question.empty") : t("debate.question.emptySide");
  const emptyBody =
    tab === "all" && debate?.bill
      ? t("debate.bill.emptyBody")
      : t("debate.question.emptyBody");

  return (
    <View style={styles.screen}>
      <ThreadTop
        title={t("debatesTab.debate")}
        detail={detail}
        end={debate ? <DebateNavActions debateId={null} compact /> : null}
      />
      <OfflineBanner />
      {debate ? (
        <Animated.View entering={entering} style={styles.fill}>
          <FlatList
            data={rows}
            keyExtractor={(row) =>
              row.kind === "card" ? row.card.id : "official-fold"
            }
            extraData={unfolded}
            {...barScroll}
            contentContainerStyle={{
              paddingBottom: DEBATE_BAR_CLEARANCE + insets.bottom,
              flexGrow: 1,
            }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                tintColor={D.muted}
                onRefresh={() => {
                  setRefreshing(true);
                  void query.refetch().finally(() => setRefreshing(false));
                }}
              />
            }
            ListHeaderComponent={
              <>
                <ArrivalBanner screen="debate" />
                <SuspendedNotice />
                <QuestionHeader
                  debate={debate}
                  framework={fw}
                  onReply={compose}
                />
                {guideHere ? (
                  <GuideCases
                    pro={record.proArguments}
                    con={record.conArguments}
                    only={tab === "all" ? undefined : tab}
                  />
                ) : null}
              </>
            }
            ItemSeparatorComponent={() => <View style={styles.line} />}
            ListFooterComponent={
              debate.more > 0 && onShowMore ? (
                <ShowMore
                  count={debate.more}
                  loading={query.isFetching && query.isPlaceholderData}
                  onPress={onShowMore}
                />
              ) : onlyBillion ? (
                <View style={styles.emptyAfter}>
                  <EmptyState title={emptyTitle} body={emptyBody} under />
                </View>
              ) : null
            }
            ListEmptyComponent={
              guideHere ? null : (
                <EmptyState title={emptyTitle} body={emptyBody} />
              )
            }
            renderItem={({ item }) =>
              item.kind === "fold" ? (
                <FoldRow
                  cards={item.cards}
                  open={unfolded}
                  onPress={() => setUnfolded(!unfolded)}
                />
              ) : (
                <Animated.View
                  entering={arrivals.isNew(item.card.id) ? enterRow : undefined}
                >
                  <ArgumentRow card={item.card} billId={debate.bill?.id} />
                </Animated.View>
              )
            }
          />
        </Animated.View>
      ) : query.isError ? (
        <View style={styles.fill}>
          <ErrorState
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        </View>
      ) : (
        <View style={styles.fill}>
          <Skeleton shape="question" />
        </View>
      )}
      <DebateBar
        end={
          debate ? (
            <BarCircle
              glyph="compose"
              label={t("debate.addArgument.a11y")}
              onPress={compose}
              testID="debate-write"
            />
          ) : undefined
        }
      >
        {debate ? (
          <BarTabs
            tabs={[
              { id: "all", label: t("debate.tab.all"), glyph: "all" },
              { id: "yes", label: t("debate.tab.yes"), glyph: "checked" },
              { id: "no", label: t("debate.tab.no"), glyph: "crossed" },
            ]}
            current={tab}
            onChange={setTab}
          />
        ) : null}
      </DebateBar>
    </View>
  );
}

/**
 * The post the thread hangs from: who it is, the question in large type, what
 * each vote does, and the moves on the question itself.
 */
function QuestionHeader({
  debate,
  framework,
  onReply,
}: {
  debate: DebateView;
  framework: Framework | null;
  onReply: () => void;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const { measure, bill } = debate;
  const record = useMeasureRecord(measure ? String(measure.number) : undefined);
  const subject = measureSubject(record, debate.question);
  const meaning = (text: string | undefined) =>
    text?.replace(/^A (YES|NO) vote on this measure means:\s*/i, "");
  const name = measure
    ? t("debate.question.measureTitle", { number: measure.number })
    : bill
      ? bill.number
      : framework
        ? t(FRAMEWORK_NAME[framework])
        : null;
  return (
    <View style={styles.head}>
      <View style={styles.headRow}>
        {measure ? (
          <SubjectArt subject={subject} seed={debate.id} style={styles.tile} />
        ) : (
          <View style={styles.tile} accessibilityElementsHidden>
            <DebateSymbol
              name={bill ? "doc.text" : "scalemass"}
              size={18}
              color={D.text}
            />
          </View>
        )}
        <Text style={styles.name} maxFontSizeMultiplier={1.5}>
          {name}
        </Text>
        {measure ? (
          <Text style={styles.origin} maxFontSizeMultiplier={1.5}>
            {t("debatesTab.ballot")}
          </Text>
        ) : null}
      </View>
      {bill ? (
        <Text style={styles.context} numberOfLines={2}>
          {bill.title}
        </Text>
      ) : null}
      <Text
        style={styles.question}
        accessibilityRole="header"
        maxFontSizeMultiplier={1.6}
      >
        {bill
          ? t("debate.bill.question")
          : measure
            ? plainTitle(measure.displayTitle ?? measure.title)
            : debate.question}
      </Text>
      {bill ? (
        <Text style={styles.sides} maxFontSizeMultiplier={1.6}>
          <Text style={{ color: D.yes }}>{t("debate.tab.yes")}</Text>
          {t("debate.bill.yesMeans")}
          <Text style={{ color: D.no }}>{t("debate.tab.no")}</Text>
          {t("debate.question.noMeans")}
        </Text>
      ) : null}
      {framework ? <FrameworkNote framework={framework} /> : null}
      {measure && record ? (
        <YesMeaning text={meaning(record.voteMeaningYes)} />
      ) : null}
      <View style={styles.tools}>
        <Pressable
          onPress={onReply}
          style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("debate.posts", { count: debate.totals.posts })}
        >
          <Glyph name="reply" size={22} color={D.text} />
          {debate.totals.posts ? (
            <Text style={styles.toolCount} maxFontSizeMultiplier={1.4}>
              {debate.totals.posts}
            </Text>
          ) : null}
        </Pressable>
        {bill || measure ? (
          <Pressable
            onPress={() =>
              router.push(
                bill
                  ? { pathname: "/article-detail", params: { id: bill.id } }
                  : {
                      pathname: "/proposition-detail",
                      params: { number: String(measure?.number) },
                    },
              )
            }
            style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
            hitSlop={8}
            accessibilityRole="link"
            accessibilityLabel={t("debatesTab.read")}
            testID="debate-reader"
          >
            <Glyph name="read" size={22} color={D.text} />
          </Pressable>
        ) : null}
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/debate/map",
              params: { debateId: debate.id },
            })
          }
          style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("debate.map.open")}
          testID="debate-map"
        >
          <Glyph name="map" size={22} color={D.text} />
        </Pressable>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/debate/share",
              params: { debateId: debate.id },
            })
          }
          style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("debate.share")}
        >
          <Glyph name="share" size={22} color={D.text} />
        </Pressable>
      </View>
      {debate.totals.posts ? (
        <View style={styles.activity}>
          <Text style={styles.activityTitle} maxFontSizeMultiplier={1.4}>
            {t("debatesTab.replies")}
          </Text>
          <MindsChanged count={debate.totals.mindChanges} />
        </View>
      ) : null}
    </View>
  );
}

/** Share and Your turn, with what you owe as a badge. */
export function DebateNavActions({
  debateId,
  compact,
}: {
  debateId: string | null;
  /** Icons only, for a title bar. */
  compact?: boolean;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const requireSignIn = useRequireSignIn();
  const viewer = useQuery(trpc.debate.viewer.queryOptions());
  const owed = viewer.data?.owedCount ?? 0;
  return (
    <View style={styles.actions}>
      {debateId ? (
        <Pressable
          onPress={() =>
            router.push({ pathname: "/debate/share", params: { debateId } })
          }
          style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("debate.share")}
        >
          <Glyph name="share" size={20} color={D.text} />
        </Pressable>
      ) : null}
      {viewer.data?.moderator ? (
        <Pressable
          onPress={() => router.push("/debate/reports")}
          style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("debate.reports.title")}
          testID="debate-reports"
        >
          <Glyph name="flag" size={20} color={D.text} />
        </Pressable>
      ) : null}
      <Pressable
        onPress={() =>
          requireSignIn(t("debate.signIn.inbox"), () =>
            router.push("/debate/inbox"),
          )
        }
        style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={
          owed
            ? t("debate.inboxCount", { count: owed })
            : t("debate.inbox.title")
        }
        testID="debate-inbox"
      >
        <Glyph name="inbox" size={20} color={D.text} />
        {compact ? null : (
          <Text style={styles.toolLabel} maxFontSizeMultiplier={1.4}>
            {t("debate.inbox.title")}
          </Text>
        )}
        {owed ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText} maxFontSizeMultiplier={1.2}>
              {owed > 99 ? "99+" : owed}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

function FrameworkNote({ framework }: { framework: Framework }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const rival = FRAMEWORK_DEBATES[framework].rival;
  return (
    <View style={{ marginTop: 8, gap: 6 }}>
      <LinkLine
        onPress={() =>
          router.push({
            pathname: "/debate/framework/[framework]",
            params: { framework: rival },
          })
        }
        accessibilityLabel={t("debate.framework.rival", {
          name: t(FRAMEWORK_NAME[rival]),
        })}
      >
        <Text style={styles.note}>
          {t("debate.framework.rival", { name: t(FRAMEWORK_NAME[rival]) })}
        </Text>
      </LinkLine>
      <Text style={styles.note}>{t("debate.framework.note")}</Text>
    </View>
  );
}

export function SideWord({ side }: { side: Side }) {
  const { t } = useAppTranslation();
  return (
    <Text
      style={[rowStyles.side, { color: side === "yes" ? D.yes : D.no }]}
      maxFontSizeMultiplier={1.8}
    >
      {t(side === "yes" ? "debate.tab.yes" : "debate.tab.no")}
    </Text>
  );
}

function ArgumentRow({
  card,
  billId,
}: {
  card: Card;
  /** The bill a bill debate argues about, whose summary Billion's posts read. */
  billId?: string;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const { fontScale } = useWindowDimensions();
  const authorName = useAuthorName();
  const name = authorName(card.author);
  const official = card.author.kind === "official";
  const byBillion = card.author.kind === "billion";
  const mine = card.author.kind === "person" && card.author.isYou;
  const open = () =>
    router.push({
      pathname: "/debate/post/[postId]",
      params: { postId: card.id },
    });
  const note = standing({
    waitingOnYou: card.waitingOnYou,
    openChallenges: card.openChallenges,
    closed: card.closed,
    official,
  });
  const live = !card.removed && !card.closed;
  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [rowStyles.post, pressed && styles.rowPressed]}
      accessibilityRole="button"
      accessibilityLabel={t("debate.a11y.openArgument", { name })}
      testID={`debate-argument-${card.id}`}
    >
      <Rail author={card.author} repliers={card.repliers} dim={card.closed} />
      <View style={rowStyles.body}>
        <View style={[rowStyles.head, card.closed && styles.dim]}>
          <View style={rowStyles.who}>
            <Text style={rowStyles.name} maxFontSizeMultiplier={1.8}>
              {name}
            </Text>
            {card.side && byBillion ? (
              <BillionCase side={card.side} />
            ) : card.side ? (
              <SideWord side={card.side} />
            ) : null}
            {card.author.kind === "official" ? (
              <Text style={rowStyles.origin} maxFontSizeMultiplier={1.8}>
                {card.author.via}
              </Text>
            ) : null}
            {card.proofAsked ? <ProofAskedPill /> : null}
            {!card.proofAsked ? <CheckedPill source={card.source} /> : null}
          </View>
          <View style={rowStyles.right}>
            <Text style={rowStyles.age}>
              <AgeText when={card.createdAt} />
            </Text>
            {!official && !card.removed ? (
              <MoreButton postId={card.id} author={card.author} name={name} />
            ) : null}
          </View>
        </View>
        <View style={card.closed && styles.dim}>
          {card.removed ? (
            <RemovedBody author={card.author} style={styles.removed} />
          ) : byBillion ? (
            <BillionRowBody card={card} billId={billId} />
          ) : (
            <PostBody
              text={card.body}
              lines={listQuoteLines(fontScale)}
              quoted={official}
            />
          )}
        </View>
        {card.closed && card.conceded ? (
          <Text style={styles.foot} maxFontSizeMultiplier={1.8}>
            {t("debate.conceded.short", {
              name: authorName(card.conceded.author),
              kind: t(`debate.noun.${card.conceded.kind}`),
            })}
          </Text>
        ) : null}
        <StandingNote standing={note} />
        <MoveRow>
          {live && !mine ? (
            <Thumbs postId={card.id} position={card.viewer.position} compact />
          ) : null}
          {live && !mine && !byBillion ? (
            <FlipMove postId={card.id} count={card.mindChanges ?? 0} />
          ) : null}
          <ReplyMove
            count={card.responseCount}
            onPress={open}
            postId={card.id}
          />
        </MoveRow>
      </View>
    </Pressable>
  );
}

/** "Case for" or "Case against": what Billion's post argues. */
function BillionCase({ side }: { side: Side }) {
  const { t } = useAppTranslation();
  return (
    <Text
      style={[rowStyles.side, { color: side === "yes" ? D.yes : D.no }]}
      maxFontSizeMultiplier={1.8}
    >
      {t(
        side === "yes"
          ? "debate.billion.caseFor"
          : "debate.billion.caseAgainst",
      )}
    </Text>
  );
}

function BillionRowBody({
  card,
  billId,
}: {
  card: Card;
  billId: string | undefined;
}) {
  return <BillionBody text={useBillionText(billId, card.side, card.body)} />;
}

/**
 * The neutral fold over the official guide's extra arguments: they open in
 * place above a chip that unfolds them and, once open, folds them away again.
 */
function FoldRow({
  cards,
  open,
  onPress,
}: {
  cards: Card[];
  open: boolean;
  onPress: () => void;
}) {
  const { t } = useAppTranslation();
  const count = cards.length;
  return (
    <View>
      <Unfold open={open}>
        {cards.map((card) => (
          <View key={card.id}>
            <ArgumentRow card={card} />
            <View style={styles.line} />
          </View>
        ))}
      </Unfold>
      <View style={styles.moreRow}>
        <Chip
          label={
            open
              ? t("debate.question.showLess")
              : t("debate.question.showMore", { count })
          }
          trailingSymbol={open ? "chevron.up" : "chevron.down"}
          onPress={() => {
            haptic.tap();
            onPress();
          }}
        />
      </View>
    </View>
  );
}

function ShowMore({
  count,
  loading,
  onPress,
}: {
  count: number;
  loading: boolean;
  onPress: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    <View style={styles.more}>
      {loading ? (
        <ActivityIndicator color={D.muted} />
      ) : (
        <Chip
          label={t("debate.question.showMore", { count })}
          trailingSymbol="chevron.down"
          onPress={() => {
            haptic.tap();
            onPress();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  origin: { color: D.muted, fontSize: 15, marginLeft: -4 },
  name: { color: D.name, fontSize: 15, fontWeight: "600" },
  screen: { flex: 1, backgroundColor: D.bg },
  fill: { flex: 1 },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: D.line },
  emptyAfter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.line,
  },
  head: { paddingHorizontal: 16, paddingTop: 14 },
  headRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  tile: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#222222",
  },
  context: { color: D.soft, fontSize: 15, lineHeight: 20, fontWeight: "500" },
  question: { color: D.text, fontSize: 16, lineHeight: 22, marginTop: 10 },
  note: { color: D.soft, fontSize: 14, lineHeight: 20 },
  sides: {
    color: D.soft,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "500",
    marginTop: 6,
  },
  tools: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
    marginHorizontal: -16,
    paddingHorizontal: 16,
  },
  activity: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
    marginHorizontal: -16,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  activityTitle: { color: D.name, fontSize: 15, fontWeight: "600" },
  tool: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minWidth: 36,
    height: 36,
    paddingHorizontal: 8,
    justifyContent: "center",
  },
  toolCount: { color: D.soft, fontSize: 15, fontWeight: "500" },
  actions: { flexDirection: "row", alignItems: "center" },
  pressed: { opacity: 0.5 },
  toolLabel: { color: D.text, fontSize: 15, fontWeight: "600" },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#000000", fontSize: 11, fontWeight: "700" },
  rowPressed: { backgroundColor: D.card },
  dim: { opacity: 0.5 },
  removed: { color: D.faint, fontSize: 15, fontStyle: "italic", marginTop: 2 },
  foot: { color: D.soft, fontSize: 13, lineHeight: 18, marginTop: 8 },
  moreRow: { paddingHorizontal: 16, paddingVertical: 14 },
  more: {
    alignItems: "flex-start",
    justifyContent: "center",
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.line,
  },
});
